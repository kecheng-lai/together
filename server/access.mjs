import { isIP } from 'node:net';
import { HttpError } from './http.mjs';

export const DEFAULT_HOST = '127.0.0.1';
const MAX_CLIENTS = 10_000;

// 仅在显式信任本机代理时使用由代理覆盖的 X-Real-IP。
export function clientAddress(req, trusted) {
  const ip = req.socket.remoteAddress;
  const forwarded = req.headers['x-real-ip'];
  if (trusted && ip === DEFAULT_HOST && isIP(forwarded)) return forwarded;
  return ip;
}

// 按来源使用滑动窗口，超限响应给出距离最早记录过期的秒数。
export function perMinute(limit) {
  const windowMs = 60_000;
  const clients = new Map();
  return (address, now) => {
    const recent = (clients.get(address) || []).filter(t => now - t < windowMs);
    if (recent.length >= limit) {
      const wait = Math.ceil((recent[0] + windowMs - now) / 1000);
      throw new HttpError(429, 'slow_down', { 'Retry-After': String(wait) });
    }
    clients.delete(address);
    if (clients.size >= MAX_CLIENTS) clients.delete(clients.keys().next().value);
    recent.push(now);
    clients.set(address, recent);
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
export function isSameOrigin(req, expectedOrigin) {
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
