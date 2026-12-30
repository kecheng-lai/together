import { openLights } from '../tools/lights.mjs';
import { clientAddress, isSameOrigin, perMinute } from './access.mjs';
import { HttpError, readJsonFields } from './http.mjs';
import { createLetters } from './letters.mjs';

/** 2027-01-01 00:00:00（北京时间）。 */
export const TARGET_MS = Date.parse('2026-12-31T16:00:00Z');

export function createApi({ privateDir, getNow, rehearsal, expectedOrigin, trustProxy }) {
  if (expectedOrigin && (!expectedOrigin.startsWith('https://') ||
      new URL(expectedOrigin).origin !== expectedOrigin)) {
    throw new Error('PUBLIC_ORIGIN 必须为 HTTPS 源，不带路径或尾斜杠');
  }
  const letters = createLetters({ privateDir, getNow, target: TARGET_MS });
  const lampAttempts = perMinute(8);
  const lampReads = perMinute(180);
  let lamps;

  function lights(req, limit) {
    // 彩排时可回拨演出时钟，点灯限流始终使用真实时间。
    limit(clientAddress(req, trustProxy), Date.now());
    lamps ??= openLights(rehearsal ? null : privateDir);
    return lamps;
  }

  const routes = new Map([
    ['/api/time', {
      GET() {
        return { now: getNow(), target: TARGET_MS, ...(rehearsal ? { rehearsal: true } : {}) };
      },
    }],
    ['/api/lights', {
      GET(req) {
        return lights(req, lampReads).feed();
      },
      async POST(req) {
        const store = lights(req, lampAttempts);
        const body = await readJsonFields(req, ['city', 'key', 'wish', 'activity'], { activity: '' });
        const result = store.add(body, getNow());
        if (!result) throw new HttpError(400, 'bad_request');
        return result;
      },
    }],
    ['/api/identify', {
      async POST(req) {
        const { name } = await readJsonFields(req, ['name']);
        return letters.identify(name, clientAddress(req, trustProxy));
      },
    }],
    ['/api/letter', {
      async POST(req) {
        const { session } = await readJsonFields(req, ['session']);
        return letters.open(session);
      },
    }],
  ]);

  function handle(req, pathname) {
    if (!isSameOrigin(req, expectedOrigin)) throw new HttpError(403, 'forbidden');
    const methods = routes.get(pathname);
    if (!methods) throw new HttpError(404, 'not_found');
    if (!Object.hasOwn(methods, req.method)) {
      throw new HttpError(405, 'method_not_allowed', { Allow: Object.keys(methods).join(', ') });
    }
    return methods[req.method](req);
  }

  function close() {
    lamps?.close();
    lamps = undefined;
  }

  return { handle, close };
}
