const MAX_JSON_BYTES = 4096;

export class HttpError extends Error {
  constructor(status, code, headers = {}) {
    super(code);
    this.status = status;
    this.code = code;
    this.headers = headers;
  }
}

export function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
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

async function readBody(req) {
  if (!isJsonContentType(req.headers['content-type'])) {
    req.resume();
    throw new HttpError(415, 'unsupported_media_type');
  }
  if (Number(req.headers['content-length']) > MAX_JSON_BYTES) {
    req.resume();
    throw new HttpError(413, 'payload_too_large');
  }

  const chunks = [];
  let size = 0;
  // 超限时仍需保留连接以发送 413，并排空剩余请求体。
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > MAX_JSON_BYTES) {
      req.resume();
      throw new HttpError(413, 'payload_too_large');
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}

export async function readJsonObject(req) {
  let input;
  try {
    const bytes = await readBody(req);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    input = JSON.parse(text);
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, 'bad_request');
  }
  if (!isPlainObject(input)) throw new HttpError(400, 'bad_request');
  return input;
}

export async function readJsonFields(req, fields, defaults = {}) {
  const input = await readJsonObject(req);
  const body = { ...defaults, ...input };
  if (Object.keys(body).length !== fields.length ||
      fields.some(key => typeof body[key] !== 'string')) {
    throw new HttpError(400, 'bad_request');
  }
  return body;
}

function send(res, status, text, headers) {
  const body = Buffer.from(text, 'utf8');
  res.writeHead(status, {
    'Content-Length': body.length,
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    ...headers,
  });
  res.end(body);
}

export function sendApiJson(res, status, payload, headers = {}) {
  send(res, status, JSON.stringify(payload), {
    'Content-Type': 'application/json; charset=utf-8',
    'Pragma': 'no-cache',
    ...headers,
  });
}

export function sendPlain(res, status, message, headers = {}) {
  send(res, status, message, { 'Content-Type': 'text/plain; charset=utf-8', ...headers });
}
