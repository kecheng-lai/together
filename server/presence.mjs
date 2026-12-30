import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { presenceChange, summary, purge } from '../tools/presence.mjs';
import { HttpError } from './http.mjs';

export async function loadShard(index) {
  return new Blob([await readFile(new URL(`../public/places/${index}.bin`, import.meta.url))]).stream();
}

export function openPresence(dir, now) {
  if (dir) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dir ? join(dir, 'presence.sqlite') : ':memory:');
  db.exec(readFileSync(new URL('../cloudflare/migrations/0003_presence.sql', import.meta.url), 'utf8'));
  const remove = db.prepare(purge);
  const query = db.prepare(summary);
  const clean = () => remove.run(now());
  clean();
  const timer = setInterval(() => {
    try { clean(); } catch { /* Retry on the next cleanup. Reads always filter expiry. */ }
  }, 60000).unref();

  return {
    read() {
      const time = now();
      return { places: query.all(time, time) };
    },
    async post(body) {
      const change = await presenceChange(body, now(), loadShard);
      if (!change) throw new HttpError(400, 'bad_request');
      db.prepare(change.sql).run(...change.args);
      return { ok: true };
    },
    close() {
      clearInterval(timer);
      db.close();
    },
  };
}
