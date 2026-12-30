import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { loadIndex, normalizeName } from '../tools/contacts.mjs';
import { perMinute } from './access.mjs';
import { HttpError } from './http.mjs';

export const PUBLIC_LETTER_FILE = 'public.txt';
const SESSION_LIFETIME_MS = 4 * 86_400_000;
const MAX_SESSIONS = 20_000;

export function createLetters({ privateDir, getNow, target }) {
  const publicLetterFile = path.join(privateDir, PUBLIC_LETTER_FILE);
  const sessions = new Map();
  const namedAttempts = perMinute(10);
  const allAttempts = perMinute(120);

  async function identify(input, address) {
    let alias;
    try {
      alias = normalizeName(input);
    } catch {
      throw new HttpError(400, 'bad_request');
    }
    const now = getNow();
    allAttempts(address, now);
    if (alias) namedAttempts(address, now);

    const contacts = await loadIndex(privateDir);
    const session = randomBytes(32).toString('base64url');
    for (const [key, entry] of sessions) {
      if (entry.until > now && sessions.size < MAX_SESSIONS) break;
      sessions.delete(key);
    }
    // 只保留命中的别名，陌生访客的原始输入不进入会话。
    sessions.set(session, {
      alias: contacts.has(alias) ? alias : null,
      until: now + SESSION_LIFETIME_MS,
    });
    return { session };
  }

  async function open(session) {
    const now = getNow();
    if (now < target) throw new HttpError(423, 'locked');
    const entry = sessions.get(session);
    if (!entry || entry.until <= now) {
      sessions.delete(session);
      throw new HttpError(401, 'expired');
    }
    // 名单可被全量替换，拆信时重新核对别名。
    const record = entry.alias ? (await loadIndex(privateDir)).get(entry.alias) : null;
    const body = record?.body ?? await readFile(publicLetterFile, 'utf8');
    return { body, met: record?.met ?? null };
  }

  return { identify, open };
}
