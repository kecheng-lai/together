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
import {openLights} from './tools/lights.mjs'
import { isIP } from 'node:net';
import { normalizeName, loadIndex } from './tools/contacts.mjs';
import http from 'node:http';
import { randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** 2027-01-01 00:00:00（北京时间），即 2026-12-31T16:00:00Z。 */
export const TARGET_MS = Date.parse('2026-12-31T16:00:00Z');
export const DEFAULT_HOST = '127.0.0.1';
export const DEFAULT_PORT = 8791;

export const PUBLIC_LETTER_FILE = 'public.txt';

/** 仅开放静态资源白名单；不包含 json、map、md、环境文件等。 */
export const STATIC_MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml; charset=utf-8',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.bin': 'application/octet-stream',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.txt': 'text/plain; charset=utf-8',
});

const MAX_JSON_BYTES = 4096;

class HttpError extends Error {
  constructor(status, code) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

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

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Sliding window per source. Never trust addresses supplied by browsers.
// A local reverse proxy must overwrite X-Real-IP when explicitly enabled.
function clientAddress(req, trusted) {
  const ip = req.socket.remoteAddress;
  const forwarded = req.headers['x-real-ip'];
  if (trusted && ip === DEFAULT_HOST && isIP(forwarded)) return forwarded;
  return ip;
}

function windowLimiter(limit, windowMs) {
  const clients = new Map();
  return (address, now) => {
    const recent = (clients.get(address) || []).filter(t => now - t < windowMs);
    if (recent.length >= limit) return Math.ceil((recent[0] + windowMs - now) / 1000);
    clients.delete(address);
    if (clients.size >= 10000) clients.delete(clients.keys().next().value);
    recent.push(now);
    clients.set(address, recent);
    return 0;
  };
}

function canonicalHost(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 255) return null;
  if (/[\s/@?#\\]/.test(value)) return null;
  try {
    const parsed = new URL(`http://${value}`);
    if (
      parsed.username !== '' ||
      parsed.password !== '' ||
      parsed.pathname !== '/' ||
      parsed.search !== '' ||
      parsed.hash !== ''
    ) {
      return null;
    }
    return parsed.host;
  } catch {
    return null;
  }
}

function canonicalOriginHost(origin) {
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' || parsed.origin !== origin) return null;
  return parsed.host;
}

/**
 * API 同源限制：
 * - 有 Origin 时必须与 Host 同源；"null"、带路径、不同端口/主机一律拒绝。
 * - 没有 Origin 时参考 Fetch Metadata；跨站/同站不同源拒绝。
 * - 两者都没有时仅可能是非浏览器客户端（curl、测试），允许访问。
 * 响应从不设置 CORS 允许头。
 */
function isSameOrigin(req, expectedOrigin) {
  const origin = req.headers.origin;
  if (origin !== undefined) {
    if (typeof origin !== 'string') return false;
    if (expectedOrigin) return origin === expectedOrigin && req.headers.host === new URL(expectedOrigin).host;
    const originHost = canonicalOriginHost(origin);
    const host = canonicalHost(req.headers.host);
    return originHost !== null && host !== null && originHost === host;
  }
  const fetchSite = req.headers['sec-fetch-site'];
  if (fetchSite !== undefined) {
    return fetchSite === 'same-origin' || fetchSite === 'none';
  }
  return true;
}

function isJsonContentType(header) {
  if (typeof header !== 'string') return false;
  const [mediaType, ...parameters] = header.split(';');
  if (mediaType.trim().toLowerCase() !== 'application/json') return false;
  for (const parameter of parameters) {
    const index = parameter.indexOf('=');
    if (index === -1) continue;
    const key = parameter.slice(0, index).trim().toLowerCase();
    if (key !== 'charset') continue;
    const value = parameter
      .slice(index + 1)
      .trim()
      .replace(/^"|"$/g, '')
      .toLowerCase();
    if (value !== 'utf-8' && value !== 'utf8') return false;
  }
  return true;
}

function readJsonField(req, key, defaults = {}) {
  return new Promise((resolve, reject) => {
    if (!isJsonContentType(req.headers['content-type'])) {
      req.resume();
      reject(new HttpError(415, 'unsupported_media_type'));
      return;
    }

    const declared = req.headers['content-length'];
    if (typeof declared === 'string' && /^\d+$/.test(declared) && Number(declared) > MAX_JSON_BYTES) {
      req.resume();
      reject(new HttpError(413, 'payload_too_large'));
      return;
    }

    let settled = false;
    let size = 0;
    const chunks = [];

    const cleanup = () => {
      req.off('data', onData);
      req.off('end', onEnd);
      req.off('aborted', onAborted);
    };
    const fail = (error) => {
      if (settled) return;
      settled = true;
      cleanup();
      req.resume();
      reject(error);
    };
    const onData = (chunk) => {
      size += chunk.length;
      if (size > MAX_JSON_BYTES) {
        fail(new HttpError(413, 'payload_too_large'));
        return;
      }
      chunks.push(chunk);
    };
    const onEnd = () => {
      if (settled) return;
      settled = true;
      cleanup();

      let text;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks, size));
      } catch {
        reject(new HttpError(400, 'bad_request'));
        return;
      }

      let body;
      try {
        body = JSON.parse(text);
      } catch {
        reject(new HttpError(400, 'bad_request'));
        return;
      }

      const keys = Array.isArray(key) ? key : [key];
      if (isPlainObject(body)) body = {...defaults, ...body};
      if (!isPlainObject(body) || Object.keys(body).length !== keys.length ||
          keys.some(k => typeof body[k] !== 'string')) {
        reject(new HttpError(400, 'bad_request'));
        return;
      }
      resolve(Array.isArray(key) ? body : body[key]);
    };
    const onAborted = () => fail(new HttpError(400, 'bad_request'));

    req.on('data', onData);
    req.on('end', onEnd);
    req.on('aborted', onAborted);
    req.on('error', onAborted);
  });
}

function sendApiJson(res, status, payload, extraHeaders = {}) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'Pragma': 'no-cache',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  });
  res.end(body);
}

function sendPlain(res, status, message, extraHeaders = {}) {
  const body = Buffer.from(message, 'utf8');
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...extraHeaders,
  });
  res.end(body);
}

/**
 * 解析静态资源路径。只接受形如 /a/b.js 的原始路径，逐段解码并拒绝：
 * 点段（含编码后的 %2e%2e）、编码斜杠/反斜杠、NUL/控制字符、隐藏段、空段。
 * 返回 { segments } 或 { error: status }。
 */
function decodeStaticPath(rawTarget) {
  if (typeof rawTarget !== 'string' || rawTarget.length === 0 || rawTarget[0] !== '/') {
    return { error: 400 };
  }
  const queryIndex = rawTarget.indexOf('?');
  const rawPath = queryIndex === -1 ? rawTarget : rawTarget.slice(0, queryIndex);

  let segments = [];
  if (rawPath !== '/') {
    if (rawPath.endsWith('/')) return { error: 404 };
    const parts = rawPath.slice(1).split('/');
    for (const rawPart of parts) {
      if (rawPart === '') return { error: 404 };
      let part;
      try {
        part = decodeURIComponent(rawPart);
      } catch {
        return { error: 400 };
      }
      if (part === '' || part === '.' || part === '..') return { error: 400 };
      if (part.includes('/') || part.includes('\\') || part.includes('\0')) return { error: 400 };
      if (/[\u0000-\u001f\u007f]/.test(part)) return { error: 400 };
      if (part.startsWith('.')) return { error: 404 };
      segments.push(part);
    }
  } else {
    segments = ['index.html'];
  }

  const extension = path.extname(segments[segments.length - 1]).toLowerCase();
  if (!Object.hasOwn(STATIC_MIME_TYPES, extension)) return { error: 404 };
  return { segments };
}

export function createServer(options = {}) {
  if (!isPlainObject(options)) throw new TypeError('options 必须是对象');

  const now = options.now === undefined ? Date.now : options.now;
  const publicDir = options.publicDir === undefined ? path.join(ROOT_DIR, 'public') : options.publicDir;
  const privateDir =
    options.privateDir === undefined ? path.join(ROOT_DIR, 'private') : options.privateDir;

  if (typeof now !== 'function') throw new TypeError('now 必须是函数');
  if (typeof publicDir !== 'string' || publicDir.length === 0) {
    throw new TypeError('publicDir 必须是非空字符串');
  }
  if (typeof privateDir !== 'string' || privateDir.length === 0) {
    throw new TypeError('privateDir 必须是非空字符串');
  }

  const publicLetterFile = path.join(privateDir, PUBLIC_LETTER_FILE);
  let lamps;
  const lampAttempts = windowLimiter(8, 60_000);
  const lampReads = windowLimiter(180, 60_000);
  const sessions = new Map();
  const namedAttempts = windowLimiter(10, 60_000);
  const allAttempts = windowLimiter(120, 60_000);
  const sessionLifetime = 4 * 86400_000;

  // An import is an atomic replace. Rebuild for each entry to avoid stale aliases.
  // Retain only a known alias (never an unknown visitor's input) for rechecking
  // against edits at opening time. No contact identifier is accepted from the UI.
  async function enter(req, res, input) {
    let alias;
    try {
      alias = normalizeName(input);
    } catch {
      return sendApiJson(res, 400, { error: 'bad_request' });
    }
    const now = getNow();
    const ip = clientAddress(req, options.trustProxy);
    const wait = allAttempts(ip, now) || (alias && namedAttempts(ip, now));
    if (wait) {
      return sendApiJson(res, 429, { error: 'slow_down' }, { 'Retry-After': String(wait) });
    }
    const contacts = await loadIndex(privateDir);
    const session = randomBytes(32).toString('base64url');
    for (const [key, entry] of sessions) {
      if (entry.until > now && sessions.size < 20000) break;
      sessions.delete(key);
    }
    sessions.set(session, { alias: contacts.has(alias) ? alias : null, until: now + sessionLifetime });
    sendApiJson(res, 200, { session });
  }

  const expectedOrigin = options.expectedOrigin;
  if (expectedOrigin && (!expectedOrigin.startsWith('https://') || new URL(expectedOrigin).origin !== expectedOrigin)) {
    throw new Error('PUBLIC_ORIGIN 必须为 HTTPS 源，不带路径或尾斜杠');
  }
  const getNow = () => {
    const value = now();
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      throw new Error('时钟返回值无效');
    }
    return value;
  };

  async function handleApi(req, res, pathname) {
    if (!isSameOrigin(req, expectedOrigin)) {
      sendApiJson(res, 403, { error: 'forbidden' });
      return;
    }

    if (pathname === '/api/time') {
      if (req.method !== 'GET') {
        sendApiJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'GET' });
        return;
      }
      sendApiJson(res, 200, { now: getNow(), target: TARGET_MS, ...(options.rehearsal ? {rehearsal:true} : {}) });
      return;
    }

    if (pathname === '/api/lights') {
      const read = req.method === 'GET';
      if (!read && req.method !== 'POST')
        return sendApiJson(res, 405, {error:'method_not_allowed'}, {Allow:'GET, POST'});
      const wait = (read ? lampReads : lampAttempts)(clientAddress(req, options.trustProxy), Date.now());
      if (wait) return sendApiJson(res, 429, {error:'slow_down'}, {'Retry-After':String(wait)});
      lamps ??= openLights(options.rehearsal ? null : privateDir);
      if (read) return sendApiJson(res, 200, lamps.feed());
      let body;
      try {
        body = await readJsonField(req, ['city','key','wish','activity'], {activity:''});
      } catch (error) {
        if (error instanceof HttpError) return sendApiJson(res,error.status,{error:error.code});
        throw error;
      }
      const result = lamps.add(body, getNow());
      if (!result) return sendApiJson(res,400,{error:'bad_request'});
      return sendApiJson(res,200,result);
    }

    if (pathname !== '/api/identify' && pathname !== '/api/letter') {
      sendApiJson(res, 404, { error: 'not_found' });
      return;
    }

    if (req.method !== 'POST') {
      sendApiJson(res, 405, { error: 'method_not_allowed' }, { Allow: 'POST' });
      return;
    }

    const entering = pathname === '/api/identify';
    let field;
    try {
      field = await readJsonField(req, entering ? 'name' : 'session');
    } catch (error) {
      if (error instanceof HttpError) return sendApiJson(res, error.status, { error: error.code });
      throw error;
    }
    if (entering) return enter(req, res, field);

    // No information about the recipient, including dates, before Beijing midnight.
    const now = getNow();
    if (now < TARGET_MS) return sendApiJson(res, 423, { error: 'locked' });
    const entry = sessions.get(field);
    if (!entry || entry.until <= now) {
      sessions.delete(field);
      return sendApiJson(res, 401, { error: 'expired' });
    }
    const record = entry.alias ? (await loadIndex(privateDir)).get(entry.alias) : null;
    const body = record?.body ?? await fs.readFile(publicLetterFile, 'utf8');
    sendApiJson(res, 200, { body, met: record?.met ?? null });
  }

  async function handleStatic(req, res, rawTarget) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendPlain(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
      return;
    }

    const decoded = decodeStaticPath(rawTarget);
    if (decoded.error !== undefined) {
      sendPlain(res, decoded.error, decoded.error === 404 ? 'Not Found' : 'Bad Request');
      return;
    }

    let rootReal;
    try {
      rootReal = await fs.realpath(publicDir);
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR') {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      throw error;
    }

    const candidate = path.resolve(rootReal, ...decoded.segments);
    const relative = path.relative(rootReal, candidate);
    if (
      relative === '' ||
      relative === '..' ||
      relative.startsWith(`..${path.sep}`) ||
      path.isAbsolute(relative)
    ) {
      sendPlain(res, 404, 'Not Found');
      return;
    }

    let realFile;
    let stat;
    let mime;
    try {
      realFile = await fs.realpath(candidate);
      const realRelative = path.relative(rootReal, realFile);
      if (
        realRelative === '' ||
        realRelative === '..' ||
        realRelative.startsWith(`..${path.sep}`) ||
        path.isAbsolute(realRelative)
      ) {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      const realParts = realRelative.split(path.sep);
      if (realParts.some((part) => part === '' || part.startsWith('.'))) {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      const realExtension = path.extname(realFile).toLowerCase();
      mime = Object.hasOwn(STATIC_MIME_TYPES, realExtension)
        ? STATIC_MIME_TYPES[realExtension]
        : null;
      if (mime === null) {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      stat = await fs.stat(realFile);
      if (!stat.isFile()) {
        sendPlain(res, 404, 'Not Found');
        return;
      }
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'ENOTDIR' || error?.code === 'ELOOP') {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      throw error;
    }

    const headers = {
      'Content-Type': mime,
      'Cache-Control': 'no-cache',
      'Content-Length': stat.size,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    };

    if (req.method === 'HEAD') {
      res.writeHead(200, headers);
      res.end();
      return;
    }

    let data;
    try {
      data = await fs.readFile(realFile);
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'EISDIR') {
        sendPlain(res, 404, 'Not Found');
        return;
      }
      throw error;
    }
    headers['Content-Length'] = data.length;
    res.writeHead(200, headers);
    res.end(data);
  }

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
        await handleApi(req, res, pathname);
      } else {
        await handleStatic(req, res, rawTarget);
      }
    } catch {
      // 有意不把异常细节、请求内容或会话写入日志。
      if (res.headersSent) {
        res.destroy();
        return;
      }
      if (isApi) {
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

  server.on('close', () => { lamps?.close(); lamps=undefined; });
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
    const server = createServer({expectedOrigin:process.env.PUBLIC_ORIGIN, trustProxy:process.env.TRUST_LOCAL_PROXY === '1'});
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
