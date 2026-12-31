import { promises as fs } from 'node:fs';
import path from 'node:path';
import { sendPlain } from './http.mjs';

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
  '.gltf': 'model/gltf+json',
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

/**
 * 解析静态资源路径。只接受形如 /a/b.js 的原始路径，逐段解码并拒绝：
 * 点段（含编码后的 %2e%2e）、编码斜杠/反斜杠、NUL/控制字符、隐藏段、空段。
 * 返回 { segments } 或 { error: status }。
 */
function decodeStaticPath(rawPath) {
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

function insideRoot(root, file) {
  const relative = path.relative(root, file);
  return relative !== '' && relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
}

// 同时检查请求路径和符号链接的最终目标，避免绕过目录和扩展名限制。
async function resolveAsset(publicDir, segments) {
  const root = await fs.realpath(publicDir);
  const candidate = path.resolve(root, ...segments);
  if (!insideRoot(root, candidate)) return null;

  const file = await fs.realpath(candidate);
  if (!insideRoot(root, file)) return null;
  const parts = path.relative(root, file).split(path.sep);
  if (parts.some(part => !part || part.startsWith('.'))) return null;
  const extension = path.extname(file).toLowerCase();
  if (!Object.hasOwn(STATIC_MIME_TYPES, extension)) return null;
  const stat = await fs.stat(file);
  if (!stat.isFile()) return null;
  return { file, size: stat.size, mime: STATIC_MIME_TYPES[extension] };
}

export async function handleStatic(req, res, pathname, publicDir) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return sendPlain(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
  }
  const { segments, error } = decodeStaticPath(pathname);
  if (error) return sendPlain(res, error, error === 404 ? 'Not Found' : 'Bad Request');

  let asset;
  let data;
  try {
    asset = await resolveAsset(publicDir, segments);
    if (!asset) return sendPlain(res, 404, 'Not Found');
    if (req.method === 'GET') data = await fs.readFile(asset.file);
  } catch (err) {
    if (['ENOENT', 'ENOTDIR', 'ELOOP', 'EISDIR'].includes(err.code)) {
      return sendPlain(res, 404, 'Not Found');
    }
    throw err;
  }
  res.writeHead(200, {
    'Content-Type': asset.mime,
    'Cache-Control': 'no-cache',
    'Content-Length': data?.length ?? asset.size,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(data);
}
