#!/usr/bin/env node
/**
 * 《同行》跨年 MVP 服务端。
 *
 * - 零依赖，仅使用 Node.js 24 内置模块。
 * - `node server.mjs` 只监听 127.0.0.1，默认端口 8791（可用 PORT 覆盖）。
 * - 解锁时刻由服务端固定，不接受客户端时间；测试可通过 createServer({ now }) 注入时钟，
 *   命令行入口始终使用 Date.now，且不提供任何环境变量或请求层面的调时能力。
 * - 不记录请求内容、会话、姓名或信件正文。
 */
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_HOST } from './server/access.mjs';
import { createApi } from './server/api.mjs';
import { HttpError, isPlainObject, sendApiJson, sendPlain } from './server/http.mjs';
import { handleStatic } from './server/static.mjs';

export { DEFAULT_HOST };
export { TARGET_MS } from './server/api.mjs';
export { PUBLIC_LETTER_FILE } from './server/letters.mjs';
export { STATIC_MIME_TYPES } from './server/static.mjs';
export const DEFAULT_PORT = 8791;

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** 解析 PORT；空值使用默认 8791，其余必须是 0–65535 的十进制整数。 */
export function parsePort(raw) {
  if (raw === undefined || raw === '') return DEFAULT_PORT;
  if (typeof raw !== 'string' || !/^\d{1,5}$/.test(raw)) {
    throw new RangeError('PORT 必须是 0 到 65535 之间的整数');
  }
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new RangeError('PORT 必须是 0 到 65535 之间的整数');
  }
  return port;
}

export function createServer(options = {}) {
  if (!isPlainObject(options)) throw new TypeError('options 必须是对象');

  const {
    now = Date.now,
    publicDir = path.join(ROOT_DIR, 'public'),
    privateDir = path.join(ROOT_DIR, 'private'),
    rehearsal,
    expectedOrigin,
    trustProxy,
  } = options;

  if (typeof now !== 'function') throw new TypeError('now 必须是函数');
  if (typeof publicDir !== 'string' || publicDir.length === 0) {
    throw new TypeError('publicDir 必须是非空字符串');
  }
  if (typeof privateDir !== 'string' || privateDir.length === 0) {
    throw new TypeError('privateDir 必须是非空字符串');
  }

  const getNow = () => {
    const value = now();
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error('时钟返回值无效');
    }
    return value;
  };

  const api = createApi({ privateDir, getNow, rehearsal, expectedOrigin, trustProxy });

  async function handleRequest(req, res) {
    let isApi = false;
    try {
      const rawTarget = req.url;
      if (typeof rawTarget !== 'string' || rawTarget.length === 0 || rawTarget[0] !== '/') {
        sendPlain(res, 400, 'Bad Request');
        return;
      }
      const queryIndex = rawTarget.indexOf('?');
      const pathname = queryIndex === -1 ? rawTarget : rawTarget.slice(0, queryIndex);
      isApi = pathname === '/api' || pathname.startsWith('/api/');

      if (isApi) {
        sendApiJson(res, 200, await api.handle(req, pathname, res));
      } else {
        await handleStatic(req, res, pathname, publicDir);
      }
    } catch (error) {
      // 有意不把异常细节、请求内容或会话写入日志。
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (isApi && error instanceof HttpError) {
        sendApiJson(res, error.status, { error: error.code }, error.headers);
      } else if (isApi) {
        sendApiJson(res, 500, { error: 'internal_error' });
      } else {
        sendPlain(res, 500, 'Internal Server Error');
      }
    }
  }

  const server = http.createServer((req, res) => {
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'");
    handleRequest(req, res).catch(() => {
      if (!res.headersSent) {
        try {
          res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        } catch {
          // 忽略：连接可能已经关闭
        }
      }
      res.destroy();
    });
  });

  server.on('close', api.close);
  server.on('clientError', (_error, socket) => {
    if (socket.writable) {
      socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
    }
  });

  return server;
}

function isMainModule() {
  const entry = process.argv[1];
  if (typeof entry !== 'string' || entry.length === 0) return false;
  return path.resolve(entry) === fileURLToPath(import.meta.url);
}

if (isMainModule()) {
  let port;
  try {
    port = parsePort(process.env.PORT);
  } catch (error) {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  }

  if (port !== undefined) {
    const server = createServer({
      expectedOrigin: process.env.PUBLIC_ORIGIN,
      trustProxy: process.env.TRUST_LOCAL_PROXY === '1',
    });
    server.on('error', (error) => {
      const code = typeof error?.code === 'string' ? error.code : 'UNKNOWN';
      process.stderr.write(`服务启动失败：${code}\n`);
      process.exitCode = 1;
    });
    server.listen(port, DEFAULT_HOST, () => {
      const address = server.address();
      const actualPort =
        address !== null && typeof address === 'object' ? address.port : port;
      process.stdout.write(`同行服务：http://${DEFAULT_HOST}:${actualPort}/\n`);
    });
  }
}
