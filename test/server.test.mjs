import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { promises as fs } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
  createServer,
  DEFAULT_HOST,
  DEFAULT_PORT,
  TARGET_MS,
  parsePort,
} from '../server.mjs';
const PROJECT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEST_ROOT = path.join(PROJECT_ROOT, 'test');
const tempDirs = new Set();

const INDEX_HTML =
  '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><title>同行</title></head><body><h1>同行</h1></body></html>\n';
const FIXTURE_PUBLIC_LETTER = '致同行的你：\n\n新的一年，一公里也没少同行。\n\n科成\n';
const DEFAULT_PUBLIC_FILES = {
  'index.html': INDEX_HTML,
  'styles.css': 'body { color: #222; }\n',
  'app.js': 'globalThis.__tongxing = true;\n',
  'module.mjs': 'export const answer = 42;\n',
  'assets/app.css': '.nested { display: block; }\n',
  'photo.jpg': Buffer.from([
    0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9,
  ]),
  'pic.webp': Buffer.from('RIFF\x1c\x00\x00\x00WEBPVP8 \x08\x00\x00\x00\x00\x00\x00\x00', 'latin1'),
  'pic.png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]),
  'data.bin': Buffer.from([0x00, 0x01, 0x02, 0x7f, 0x80, 0xfe, 0xff]),
};

after(async () => {
  await Promise.all(
    [...tempDirs].map((dir) => fs.rm(dir, { recursive: true, force: true }).catch(() => {})),
  );
});

async function makeTempDir() {
  const dir = await fs.mkdtemp(path.join(TEST_ROOT, '.tmp-'));
  tempDirs.add(dir);
  return dir;
}

async function makeFixture(t, options = {}) {
  const {
    now = TARGET_MS,
    recipients = [],
    publicFiles = DEFAULT_PUBLIC_FILES,
    publicLetter = FIXTURE_PUBLIC_LETTER,
  } = options;

  const dir = await makeTempDir();
  const publicDir = path.join(dir, 'public');
  const privateDir = path.join(dir, 'private');
  await fs.mkdir(publicDir, { recursive: true });
  await fs.mkdir(privateDir, { recursive: true });

  for (const [relative, content] of Object.entries(publicFiles)) {
    const target = path.join(publicDir, relative);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
  if (publicLetter !== null) {
    await fs.writeFile(path.join(privateDir, 'public.txt'), publicLetter);
  }

  await fs.writeFile(path.join(privateDir, 'contacts.json'), JSON.stringify(recipients));

  const clock = { now };
  const server = createServer({ publicDir, privateDir, now: () => clock.now, trustProxy: options.trustProxy });
  await new Promise((resolve, reject) => {
    const onError = (error) => reject(error);
    server.once('error', onError);
    server.listen(0, DEFAULT_HOST, () => {
      server.off('error', onError);
      resolve();
    });
  });

  const address = server.address();
  const port = address !== null && typeof address === 'object' ? address.port : 0;
  const base = `http://${DEFAULT_HOST}:${port}`;
  let closed = false;
  const close = async () => {
    if (closed) return;
    closed = true;
    if (!server.listening) return;
    await new Promise((resolve) => {
      server.close(() => resolve());
      server.closeAllConnections?.();
    });
  };

  t.after(async () => {
    await close();
    await fs.rm(dir, { recursive: true, force: true });
    tempDirs.delete(dir);
  });

  return { dir, publicDir, privateDir, server, clock, port, base, close };
}

function rawRequest(
  port,
  { method = 'GET', path: requestPath, headers = {}, body, autoContentLength = true } = {},
) {
  return new Promise((resolve, reject) => {
    const finalHeaders = { ...headers };
    let payload;
    if (body !== undefined) {
      payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body), 'utf8');
      const hasLength = Object.keys(finalHeaders).some(
        (name) => name.toLowerCase() === 'content-length',
      );
      if (autoContentLength && !hasLength) {
        finalHeaders['content-length'] = String(payload.length);
      }
    }

    const req = http.request(
      { host: DEFAULT_HOST, port, method, path: requestPath, headers: finalHeaders },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      },
    );
    req.on('error', reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

async function postJson(base, pathname, payload, headers = {}) {
  return fetch(`${base}${pathname}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...headers },
    body: JSON.stringify(payload),
  });
}

function assertNoStore(response) {
  assert.match(response.headers.get('cache-control') ?? '', /no-store/);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
}

function assertRawNoStore(raw) {
  assert.match(raw.headers['cache-control'] ?? '', /no-store/);
  assert.equal(raw.headers['access-control-allow-origin'], undefined);
}

test('服务端目标时间固定，默认只监听 127.0.0.1:8791，PORT 可配置', () => {
  assert.equal(TARGET_MS, Date.parse('2026-12-31T16:00:00Z'));
  assert.equal(TARGET_MS, 1798732800000);
  assert.equal(DEFAULT_HOST, '127.0.0.1');
  assert.equal(DEFAULT_PORT, 8791);
  assert.equal(parsePort(undefined), 8791);
  assert.equal(parsePort(''), 8791);
  assert.equal(parsePort('8791'), 8791);
  assert.equal(parsePort('0'), 0);
  assert.equal(parsePort('65535'), 65535);
  for (const bad of ['-1', '65536', 'abc', '80.5', ' 8791', '1e3', '000000']) {
    assert.throws(() => parsePort(bad), /PORT/);
  }
});

test('彩排公共信包含邀请，正式信件与名单整体排除在版本库之外', async () => {
  const content = await fs.readFile(path.join(PROJECT_ROOT, 'examples', 'public.txt'), 'utf8');
  assert.match(content, /聊聊天/);
  assert.match(content, /科成/);
  const chars = [...content.replace(/\s/g, '')];
  assert.ok(chars.length >= 30, '公共信不应过短');
  assert.ok(chars.length <= 300, '公共信应简短');

  const ignore = await fs.readFile(path.join(PROJECT_ROOT, '.gitignore'), 'utf8');
  assert.match(ignore, /^\/private\/$/m);
  assert.doesNotMatch(ignore, /^!\/?private\//m);
});

test('本地正式公共信保留约定句子和署名', async t => {
  let content;
  try { content = await fs.readFile(path.join(PROJECT_ROOT, 'private', 'public.txt'), 'utf8'); }
  catch (err) {
    if (err.code === 'ENOENT') return t.skip('仓库不包含正式信件');
    throw err;
  }
  const sample = await fs.readFile(path.join(PROJECT_ROOT, 'examples', 'public.txt'), 'utf8');
  if (content === sample) return t.skip('本机尚在使用示例公共信');
  assert.match(content, /一公里也没少同行/);
  assert.match(content, /科成\s*$/);
  const size = [...content.replace(/\s/g, '')].length;
  assert.ok(size >= 30 && size <= 300);
});

test('GET /api/time 只读服务端时钟并返回毫秒；接口 no-store', async (t) => {
  const ctx = await makeFixture(t, { now: 1700000000123 });
  const first = await fetch(`${ctx.base}/api/time?now=0`, {
    headers: {
      'x-now': String(TARGET_MS + 100000),
      'x-client-time': String(TARGET_MS + 100000),
    },
  });
  assert.equal(first.status, 200);
  assertNoStore(first);
  assert.deepEqual(await first.json(), { now: 1700000000123, target: TARGET_MS });

  ctx.clock.now = 1700000000999;
  const second = await fetch(`${ctx.base}/api/time`);
  assert.equal(second.status, 200);
  assertNoStore(second);
  assert.deepEqual(await second.json(), { now: 1700000000999, target: TARGET_MS });

  const wrongMethod = await fetch(`${ctx.base}/api/time`, { method: 'POST' });
  assert.equal(wrongMethod.status, 405);
  assert.equal(wrongMethod.headers.get('allow'), 'GET');
  assertNoStore(wrongMethod);
});

test('静态资源：根为 index.html，白名单类型可用，HEAD 与 405 正确', async (t) => {
  const ctx = await makeFixture(t);

  const root = await fetch(`${ctx.base}/`);
  assert.equal(root.status, 200);
  assert.equal(root.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(root.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(await root.text(), INDEX_HTML);

  const withQuery = await fetch(`${ctx.base}/index.html?v=2027`);
  assert.equal(withQuery.status, 200);
  assert.equal(await withQuery.text(), INDEX_HTML);

  const css = await fetch(`${ctx.base}/styles.css`);
  assert.equal(css.status, 200);
  assert.equal(css.headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal(await css.text(), DEFAULT_PUBLIC_FILES['styles.css']);

  const js = await fetch(`${ctx.base}/app.js`);
  assert.equal(js.status, 200);
  assert.equal(js.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(await js.text(), DEFAULT_PUBLIC_FILES['app.js']);

  const esm = await fetch(`${ctx.base}/module.mjs`);
  assert.equal(esm.status, 200);
  assert.equal(esm.headers.get('content-type'), 'text/javascript; charset=utf-8');
  assert.equal(await esm.text(), DEFAULT_PUBLIC_FILES['module.mjs']);

  const nested = await fetch(`${ctx.base}/assets/app.css`);
  assert.equal(nested.status, 200);
  assert.equal(nested.headers.get('content-type'), 'text/css; charset=utf-8');
  assert.equal(await nested.text(), DEFAULT_PUBLIC_FILES['assets/app.css']);

  const binaries = [
    ['photo.jpg', 'image/jpeg'],
    ['pic.webp', 'image/webp'],
    ['pic.png', 'image/png'],
    ['data.bin', 'application/octet-stream'],
  ];
  for (const [name, mime] of binaries) {
    const response = await fetch(`${ctx.base}/${name}`);
    assert.equal(response.status, 200, name);
    assert.equal(response.headers.get('content-type'), mime, name);
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      Buffer.from(DEFAULT_PUBLIC_FILES[name]),
      name,
    );
  }

  const head = await fetch(`${ctx.base}/`, { method: 'HEAD' });
  assert.equal(head.status, 200);
  assert.equal(head.headers.get('content-type'), 'text/html; charset=utf-8');
  assert.equal(head.headers.get('content-length'), String(Buffer.byteLength(INDEX_HTML)));
  assert.equal(await head.text(), '');

  const post = await fetch(`${ctx.base}/index.html`, { method: 'POST' });
  assert.equal(post.status, 405);
  assert.equal(post.headers.get('allow'), 'GET, HEAD');
  assertNoStore(post);

  for (const missing of ['/missing.html', '/assets/', '/assets']) {
    const response = await fetch(`${ctx.base}${missing}`);
    assert.equal(response.status, 404, missing);
  }

  // 即使文件真实存在，非白名单扩展名、隐藏文件、备份文件也不能被当成静态资源。
  const marker = 'STATIC_TOP_SECRET_MARKER_7c1e';
  const forbidden = [
    'notes.md',
    'config.json',
    'app.js.map',
    '.env',
    '.secret.html',
    'archive.html.bak',
    'noext',
  ];
  for (const name of forbidden) {
    await fs.writeFile(path.join(ctx.publicDir, name), `${marker}:${name}`);
    const response = await fetch(`${ctx.base}/${encodeURIComponent(name)}`);
    assert.equal(response.status, 404, name);
    const text = await response.text();
    assert.ok(!text.includes(marker), name);
  }
});

test('路径保护：拒绝原始/编码穿越、NUL、非法编码与符号链接越界', async (t) => {
  const secretMarker = 'PRIVATE_OUTSIDE_MARKER_9f3a';
  const ctx = await makeFixture(t, {
    publicLetter: `${secretMarker} 一公里也没少同行 科成\n`,
  });
  await fs.writeFile(path.join(ctx.privateDir, 'leak.html'), `<p>${secretMarker}</p>`);

  let fileLinkCreated = false;
  let dirLinkCreated = false;
  try {
    await fs.symlink(
      path.join(ctx.privateDir, 'leak.html'),
      path.join(ctx.publicDir, 'escape.html'),
    );
    fileLinkCreated = true;
  } catch {
    // 不支持符号链接的环境跳过相关断言。
  }
  try {
    await fs.symlink(ctx.privateDir, path.join(ctx.publicDir, 'private-link'));
    dirLinkCreated = true;
  } catch {
    // 同上。
  }

  const attempts = [
    '/../private/public.txt',
    '/../private/leak.html',
    '/%2e%2e/private/public.txt',
    '/%2E%2E/private/leak.html',
    '/..%2fprivate%2fpublic.txt',
    '/%2e%2e%2fprivate%2fpublic.txt',
    '/assets/%2e%2e/%2e%2e/private/public.txt',
    '/assets/..%2f..%2fprivate%2fpublic.txt',
    '/..%5cprivate%5cpublic.txt',
    '/%2e%2e%5cprivate%5cpublic.txt',
    '/assets/%2e%2e%5c%2e%2e%5cprivate%5cpublic.txt',
    '/..%252fprivate%252fpublic.txt',
    '/..\\private\\public.txt',
    '/assets\\..\\..\\private\\public.txt',
    '/index.html%00.png',
    '/index.html%00',
    '/assets/%2e%2e/',
    '/assets/./app.css',
    '/%ZZ.html',
    '/%E0%A4%A.html',
    '/private/public.txt',
    '/private/leak.html',
    '//private/public.txt',
  ];

  for (const requestPath of attempts) {
    const raw = await rawRequest(ctx.port, { path: requestPath });
    assert.ok(
      [400, 403, 404].includes(raw.status),
      `${requestPath} 应被拒绝，实际 ${raw.status}`,
    );
    assert.ok(!raw.body.includes(secretMarker), `${requestPath} 泄露了私有文件`);
    assert.ok(!raw.body.includes('一公里也没少同行'), `${requestPath} 泄露了公共信`);
  }

  for (const requestPath of ['/escape.html', '/private-link/leak.html', '/private-link/public.txt']) {
    const raw = await rawRequest(ctx.port, { path: requestPath });
    assert.equal(raw.status, 404, requestPath);
    assert.ok(!raw.body.includes(secretMarker), requestPath);
  }

  // 若环境支持符号链接，上面的越界文件真实存在且本应可读，但被 realpath 校验挡住；再次确认确实建成了链接。
  if (fileLinkCreated) {
    assert.equal(await fs.readFile(path.join(ctx.privateDir, 'leak.html'), 'utf8'), `<p>${secretMarker}</p>`);
  }
  if (dirLinkCreated) {
    assert.equal(await fs.realpath(path.join(ctx.publicDir, 'private-link')), await fs.realpath(ctx.privateDir));
  }

  // 对照：合法静态文件仍可访问。
  const ok = await rawRequest(ctx.port, { path: '/assets/app.css' });
  assert.equal(ok.status, 200);
});

test('API 同源限制：跨源 Origin 与跨站 Fetch Metadata 被拒绝，且无 CORS 放行头', async (t) => {
  const recipient = { aliases: ['小满'], met: '2024-05-20', body: '给小满的信' };
  const ctx = await makeFixture(t, { now: TARGET_MS + 1000, recipients: [recipient] });
  const sameOrigin = await postJson(ctx.base, '/api/identify', { name: '小满' }, { origin: ctx.base });
  assert.equal(sameOrigin.status, 200);
  assertNoStore(sameOrigin);
  const body = JSON.stringify(await sameOrigin.json());

  const evilOrigins = [
    'http://evil.example',
    `http://${DEFAULT_HOST}:${ctx.port === 65535 ? 65534 : ctx.port + 1}`,
    'null',
    `${ctx.base}/path`,
    `${ctx.base}.evil.example`,
    `https://${DEFAULT_HOST}:${ctx.port}`,
  ];

  for (const origin of evilOrigins) {
    for (const [method, requestPath, payload] of [
      ['POST', '/api/identify', body],
      ['POST', '/api/letter', body],
      ['GET', '/api/time', undefined],
    ]) {
      const raw = await rawRequest(ctx.port, {
        method,
        path: requestPath,
        headers: {
          origin,
          'content-type': 'application/json',
          ...(payload === undefined ? {} : { 'content-length': String(Buffer.byteLength(payload)) }),
        },
        body: payload,
      });
      assert.equal(raw.status, 403, `${origin} ${method} ${requestPath}`);
      assertRawNoStore(raw);
      assert.ok(!raw.body.includes(recipient.body));
      assert.ok(!raw.body.includes(recipient.aliases[0]));
      for (const header of Object.keys(raw.headers)) {
        assert.ok(!header.startsWith('access-control-allow'), `${origin} 不应返回 ${header}`);
      }
    }
  }

  // 缺省 Origin 的非浏览器客户端可访问。
  const noFetchMetadata = await rawRequest(ctx.port, {
    method: 'POST',
    path: '/api/letter',
    headers: { 'content-type': 'application/json' },
    body,
  });
  assert.equal(noFetchMetadata.status, 200);
  assert.deepEqual(JSON.parse(noFetchMetadata.body), { body: recipient.body, met: recipient.met });

  for (const site of ['cross-site', 'same-site']) {
    const blocked = await rawRequest(ctx.port, {
      method: 'POST',
      path: '/api/letter',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site },
      body,
    });
    assert.equal(blocked.status, 403, `Sec-Fetch-Site: ${site}`);
    assertRawNoStore(blocked);
    assert.ok(!blocked.body.includes(recipient.body));

    const blockedTime = await rawRequest(ctx.port, {
      path: '/api/time',
      headers: { 'sec-fetch-site': site },
    });
    assert.equal(blockedTime.status, 403, `GET Sec-Fetch-Site: ${site}`);
    assertRawNoStore(blockedTime);
  }

  for (const site of ['same-origin', 'none']) {
    const allowed = await rawRequest(ctx.port, {
      method: 'POST',
      path: '/api/letter',
      headers: { 'content-type': 'application/json', 'sec-fetch-site': site },
      body,
    });
    assert.equal(allowed.status, 200, `Sec-Fetch-Site: ${site}`);
    assert.deepEqual(JSON.parse(allowed.body), { body: recipient.body, met: recipient.met });

    const allowedTime = await rawRequest(ctx.port, {
      path: '/api/time',
      headers: { 'sec-fetch-site': site },
    });
    assert.equal(allowedTime.status, 200, `GET Sec-Fetch-Site: ${site}`);
    assert.deepEqual(JSON.parse(allowedTime.body), { now: TARGET_MS + 1000, target: TARGET_MS });
  }

  // 跨源预检与同源 OPTIONS 都不放行 CORS。
  const preflight = await rawRequest(ctx.port, {
    method: 'OPTIONS',
    path: '/api/identify',
    headers: {
      origin: 'http://evil.example',
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type',
    },
  });
  assert.equal(preflight.status, 403);
  assertRawNoStore(preflight);
  for (const header of Object.keys(preflight.headers)) {
    assert.ok(!header.startsWith('access-control-allow'));
  }

  const sameOriginOptions = await rawRequest(ctx.port, {
    method: 'OPTIONS',
    path: '/api/identify',
    headers: { origin: ctx.base, 'sec-fetch-site': 'same-origin' },
  });
  assert.equal(sameOriginOptions.status, 405);
  assert.equal(sameOriginOptions.headers.allow, 'POST');
  assertRawNoStore(sameOriginOptions);
  assert.equal(sameOriginOptions.headers['access-control-allow-origin'], undefined);
});

test('API 输入校验：非法 JSON、类型、大小、方法与未知路径都返回 no-store 错误', async (t) => {
  const ctx = await makeFixture(t);
  const goodBody = JSON.stringify({ name: '' });

  const cases = [
    { name: 'malformed-json', headers: { 'content-type': 'application/json' }, body: '{"name":', status: 400 },
    { name: 'missing-name', headers: { 'content-type': 'application/json' }, body: '{}', status: 400 },
    { name: 'name-number', headers: { 'content-type': 'application/json' }, body: '{"name":123}', status: 400 },
    { name: 'name-null', headers: { 'content-type': 'application/json' }, body: '{"name":null}', status: 400 },
    { name: 'array-body', headers: { 'content-type': 'application/json' }, body: '[]', status: 400 },
    { name: 'null-body', headers: { 'content-type': 'application/json' }, body: 'null', status: 400 },
    { name: 'empty-body', headers: { 'content-type': 'application/json' }, body: '', status: 400 },
    { name: 'invalid-utf8', headers: { 'content-type': 'application/json' }, body: Buffer.from([0x7b, 0x22, 0x74, 0xff, 0x22, 0x7d]), status: 400 },
    { name: 'text-plain', headers: { 'content-type': 'text/plain' }, body: goodBody, status: 415 },
    { name: 'no-content-type', headers: {}, body: goodBody, status: 415 },
    { name: 'bad-charset', headers: { 'content-type': 'application/json; charset=gbk' }, body: goodBody, status: 415 },
    { name: 'form-urlencoded', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'name=', status: 415 },
    { name: 'oversized', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'a'.repeat(5000) }), status: 413 },
  ];

  for (const item of cases) {
    const raw = await rawRequest(ctx.port, {
      method: 'POST',
      path: '/api/identify',
      headers: item.headers,
      body: item.body,
    });
    assert.equal(raw.status, item.status, item.name);
    assertRawNoStore(raw);
    const parsed = JSON.parse(raw.body);
    assert.equal(typeof parsed.error, 'string', item.name);
  }

  // 没有 Content-Length 的分块超限请求也要在读取过程中被截断并返回 413。
  const chunkedOverflow = await rawRequest(ctx.port, {
    method: 'POST',
    path: '/api/identify',
    headers: { 'content-type': 'application/json', 'transfer-encoding': 'chunked' },
    body: JSON.stringify({ name: 'a'.repeat(5000) }),
    autoContentLength: false,
  });
  assert.equal(chunkedOverflow.status, 413);
  assertRawNoStore(chunkedOverflow);
  assert.deepEqual(JSON.parse(chunkedOverflow.body), { error: 'payload_too_large' });

  const charsetOk = await rawRequest(ctx.port, {
    method: 'POST',
    path: '/api/identify',
    headers: { 'content-type': 'application/json; charset=UTF-8' },
    body: JSON.stringify({ name: '' }),
  });
  assert.equal(charsetOk.status, 200);
  assertRawNoStore(charsetOk);
  assert.deepEqual(Object.keys(JSON.parse(charsetOk.body)), ['session']);

  const routing = [
    { method: 'GET', path: '/api/identify', status: 405, allow: 'POST' },
    { method: 'GET', path: '/api/letter', status: 405, allow: 'POST' },
    { method: 'POST', path: '/api/time', status: 405, allow: 'GET' },
    { method: 'OPTIONS', path: '/api/time', status: 405, allow: 'GET' },
    { method: 'GET', path: '/api/unknown', status: 404, allow: undefined },
    { method: 'GET', path: '/api', status: 404, allow: undefined },
    { method: 'GET', path: '/api/time/extra', status: 404, allow: undefined },
  ];
  for (const item of routing) {
    const raw = await rawRequest(ctx.port, { method: item.method, path: item.path });
    assert.equal(raw.status, item.status, `${item.method} ${item.path}`);
    assertRawNoStore(raw);
    if (item.allow !== undefined) {
      assert.equal(raw.headers.allow, item.allow);
    }
    const parsed = JSON.parse(raw.body);
    assert.equal(typeof parsed.error, 'string');
  }
});

const sampleContacts = [
  {aliases:['阿月','Moon','月亮'], met:'2019-05-20', body:'样本甲：仅在拆信时可见'},
  {aliases:['小林'], body:'样本乙：没有纪念日'}
];
async function enter(ctx,name) {
  const r = await postJson(ctx.base,'/api/identify',{name});
  assert.equal(r.status,200);
  assertNoStore(r);
  const info = await r.json();
  assert.deepEqual(Object.keys(info),['session']);
  assert.match(info.session,/^[\w-]{43}$/);
  return info;
}

test('熟人、陌生人和匿名在零点前得到同样的响应结构，无正文或相识日期',async t=>{
  const ctx=await makeFixture(t,{now:TARGET_MS-1,recipients:sampleContacts});
  const names=['阿月',' moon ','MOOn','月亮','小林','月','M oon','ＭＯＯＮ','','  '];
  const sessions=await Promise.all(names.map(name=>enter(ctx,name)));
  assert.equal(new Set(sessions.map(s=>s.session)).size,names.length);
  for(const handle of sessions) {
    const r=await postJson(ctx.base,'/api/letter?now=9999999999999',handle,{'x-client-time':String(TARGET_MS+1)});
    assert.equal(r.status,423);
    assertNoStore(r);
    assert.deepEqual(await r.json(),{error:'locked'});
  }
  ctx.clock.now=TARGET_MS;
  for(const [i,session] of sessions.entries()) {
    const r=await postJson(ctx.base,'/api/letter',session);
    assert.equal(r.status,200);
    assertNoStore(r);
    const record=i<4?sampleContacts[0]:i===4?sampleContacts[1]:null;
    assert.deepEqual(await r.json(),{body:record?.body??FIXTURE_PUBLIC_LETTER,met:record?.met??null});
  }
});

test('拒绝旧口令和客户端编号，名单仅存于服务端，撤销名单后不能凭旧会话再读',async t=>{
  const ctx=await makeFixture(t,{recipients:sampleContacts});
  const handle=await enter(ctx,'阿月');
  for(const data of [{id:0},{name:'阿月'},{token:'old'}, {...handle,contactId:1}, {session:123}]) {
    assert.equal((await postJson(ctx.base,'/api/letter',data)).status,400);
  }
  for(const data of [{token:'old'},{name:'陌生人',id:1},{name:'陌生人',aliases:['阿月']},{name:'x'.repeat(81)}]) {
    assert.equal((await postJson(ctx.base,'/api/identify',data)).status,400);
  }
  assert.equal((await postJson(ctx.base,'/api/letter',{session:'阿月'})).status,401);
  for(const p of ['/api/contacts','/private/contacts.json','/tools/contacts.mjs','/contacts.json','/private/public.txt']){
    assert.equal((await fetch(ctx.base+p)).status,404);
  }
  await fs.writeFile(path.join(ctx.privateDir,'contacts.json'),'[]');
  assert.deepEqual(await (await postJson(ctx.base,'/api/letter',handle)).json(),{body:FIXTURE_PUBLIC_LETTER,met:null});
  ctx.clock.now+=4*86400_000;
  assert.equal((await postJson(ctx.base,'/api/letter',handle)).status,401);
});

test('同一来源 60 秒最多尝试 10 个姓名，匿名仍可进入，伪造地址不影响限流',async t=>{
  const ctx=await makeFixture(t,{recipients:sampleContacts});
  const attempts=await Promise.all(Array.from({length:12},(_,i)=>
    postJson(ctx.base,'/api/identify',{name:i%2?'Moon':'陌生人'},{'x-real-ip':'192.0.2.'+i})));
  assert.equal(attempts.filter(r=>r.status===200).length,10);
  assert.equal(attempts.filter(r=>r.status===429).length,2);
  const limited=attempts.find(r=>r.status===429);
  assert.equal(limited.headers.get('retry-after'),'60');
  assertNoStore(limited);
  await enter(ctx,'');
  ctx.clock.now+=60_000;
  await enter(ctx,'Moon');
});

test('仅显式配置的本机代理按转发地址分别计算限额', async t=>{
  const ctx=await makeFixture(t,{trustProxy:true});
  for(let i=0;i<11;i++){
    const r=await postJson(ctx.base,'/api/identify',{name:'月亮'},{'x-real-ip':'192.0.2.1'});
    assert.equal(r.status,i<10?200:429);
  }
  assert.equal((await postJson(ctx.base,'/api/identify',{name:'月亮'},{'x-real-ip':'192.0.2.2'})).status,200);
});

test('JSON 请求上限按 UTF-8 字节计算，含查询参数的路径仍匹配原接口', async (t) => {
  const { port } = await makeFixture(t);
  const json = JSON.stringify({ name: '月亮' });
  const body = json + ' '.repeat(4096 - Buffer.byteLength(json));
  for (const [payload, status] of [[body, 200], [body + ' ', 413]]) {
    const response = await rawRequest(port, {
      method: 'POST',
      path: '/api/identify?from=test',
      headers: { 'content-type': 'application/json' },
      body: payload,
    });
    assert.equal(response.status, status);
    assertRawNoStore(response);
  }
});

test('会话仅在签发实例有效，未到零点时无效会话也只返回锁定状态', async (t) => {
  const first = await makeFixture(t);
  const second = await makeFixture(t, { now: TARGET_MS - 1 });
  const handle = await enter(first, '');
  const locked = await postJson(second.base, '/api/letter', handle);
  assert.equal(locked.status, 423);
  assert.deepEqual(await locked.json(), { error: 'locked' });
  second.clock.now = TARGET_MS;
  const expired = await postJson(second.base, '/api/letter', handle);
  assert.equal(expired.status, 401);
  assert.deepEqual(await expired.json(), { error: 'expired' });
  assert.equal((await postJson(first.base, '/api/letter', handle)).status, 200);
});

test('点灯接口和信件接口共用方法与请求错误格式，内部异常不返回文件信息', async (t) => {
  const { base } = await makeFixture(t, { publicLetter: null });
  const handle = await enter({ base }, '');
  const cases = [
    [await fetch(base + '/api/lights', { method: 'PUT' }), 405, 'method_not_allowed'],
    [await postJson(base, '/api/lights', {}), 400, 'bad_request'],
    [await postJson(base, '/api/letter', handle), 500, 'internal_error'],
  ];
  for (const [response, status, error] of cases) {
    assert.equal(response.status, status);
    assertNoStore(response);
    assert.deepEqual(await response.json(), { error });
  }
  assert.equal(cases[0][0].headers.get('allow'), 'GET, POST');
});
