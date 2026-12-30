import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from '../server.mjs';
import { createWorker } from '../cloudflare/worker.mjs';
import { openD1, openTestDatabase } from '../tools/d1-test-harness.mjs';
import { areaId, areaCenter, distanceKm } from '../public/geo.mjs';
import { parseCoordinates } from '../public/location.mjs';

const origin = 'https://example.org';
const key = 'a'.repeat(32);
const village = 'g10324591';
const point = { lat: 28.68354, lon: 113.17312 };
const area = areaId(point);

test('坐标输入严格校验；跨日界线与南北极的网格可反查', () => {
  assert.deepEqual(parseCoordinates('28.68354， 113.17312'), point);
  assert.deepEqual(parseCoordinates('-33.1 +151.2'), { lat: -33.1, lon: 151.2 });
  for (const text of ['1,', ',2', '0x3,2', '91,5', '40,-181', '1,2,3', 'NaN,1']) {
    assert.equal(parseCoordinates(text), null);
  }
  for (const lat of [-90, -45.1, 0, 89.99, 90]) {
    for (const lon of [-180, 0, 179.99, 180]) {
      const id = areaId({ lat, lon });
      assert.equal(areaId(areaCenter(id)), id);
      assert.ok(distanceKm(areaCenter(id), { lat, lon }) < 40);
    }
  }
  assert.equal(areaId({ lat: 0, lon: -180 }), areaId({ lat: 0, lon: 180 }));
  assert.deepEqual(areaCenter(area), { lat: 28.75, lon: 113.25 });
});

async function backend(t, mode) {
  let time = Date.parse('2026-12-30T12:34:05Z');
  const now = () => time;
  let send, raw, cleanup;
  if (mode === 'Node') {
    const server = createServer({ now, rehearsal: true });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    send = (path, options) => fetch('http://127.0.0.1:' + server.address().port + path, options);
  } else {
    const worker = createWorker({ now });
    raw = openTestDatabase();
    t.after(() => raw.close());
    const bucket = { limit: async () => ({ success: true }) };
    const env = {
      READS: bucket, WRITES: bucket, DB: openD1(raw),
      ASSETS: { async fetch(url) {
        const path = new URL(url).pathname;
        assert.match(path, /^\/places\/\d+\.bin$/);
        return new Response(await readFile(new URL('../public' + path, import.meta.url)));
      } },
    };
    send = (path, options) => worker.fetch(new Request(origin + path, options), env);
    cleanup = () => worker.scheduled({}, env);
  }
  return {
    raw, cleanup, advance: ms => { time += ms; },
    post: (data, source = mode === 'Node' ? undefined : origin) => send('/api/presence', {
      method: 'POST', body: JSON.stringify(data),
      headers: { 'Content-Type': 'application/json', ...(source && { Origin: source }) },
    }),
    async read(path = '/api/presence') {
      const response = await send(path);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('cache-control'), /no-store/);
      return response.json();
    },
  };
}

for (const mode of ['Node', 'Worker']) {
  test(mode + ' 禁止提交精确坐标、信件身份、非法区域、虚构地名与跨源分享', async t => {
    const { post, read } = await backend(t, mode);
    const body = { place: area, key };
    for (const data of [{ ...body, ...point }, { ...body, session: 'visitor' },
      { ...body, place: 'a259200' }, { ...body, place: 'g999999999' },
      { ...body, place: 'a001' }, { ...body, key: 'short' }]) {
      assert.equal((await post(data)).status, 400);
    }
    assert.equal((await post(body, 'https://other.example')).status, 403);
    assert.deepEqual(await read(), { places: [] });
  });

  test(mode + ' 延迟发布、并发去重、同区域聚合、撤回与过期，旧接口隔离', async t => {
    const { post, read, advance, raw, cleanup } = await backend(t, mode);
    const first = { place: area, key };
    const second = { place: area, key: 'b'.repeat(32) };
    const third = { place: village, key: 'c'.repeat(32) };
    const responses = await Promise.all([first, first, second, third].map(p => post(p)));
    for (const r of responses) assert.deepEqual(await r.json(), { ok: true });
    if (raw) assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM presence').get().n, 3);
    advance(54999);
    assert.deepEqual(await read(), { places: [] });
    advance(1);
    const named = { id: village, ...point };
    const both = { places: [{ id: area, ...areaCenter(area) }, named] };
    assert.deepEqual(await read(), both);
    assert.equal((await read('/api/lights')).total, 0);
    assert.equal((await post({ place: '', key })).status, 200);
    assert.deepEqual(await read(), both);
    await post({ place: '', key: second.key });
    await post(first);
    advance(60000);
    assert.deepEqual(await read(), { places: [named] });
    if (raw) {
      const rows = raw.prepare('SELECT * FROM presence WHERE place IS NULL').all();
      assert.equal(rows.length, 2);
      assert.ok(rows.every(r => r.lat === null && r.lon === null && r.nonce !== key));
    }
    advance(86400000);
    assert.deepEqual(await read(), { places: [] });
    if (raw) {
      await cleanup();
      assert.equal(raw.prepare('SELECT COUNT(*) AS n FROM presence').get().n, 0);
    }
  });
}

test('个人灯光持续显示，公开点按屏幕位置合并，背面光点不可见', async t => {
  const { surface } = await import('../public/surface.mjs');
  const drawn = [];
  const context = new Proxy({
    createRadialGradient(x, y, r, a, b, size) {
      drawn.push({ x, size });
      return { addColorStop() {} };
    },
  }, { get: (obj, key) => obj[key] ?? (() => {}) });
  globalThis.matchMedia = () => ({ matches: false });
  globalThis.devicePixelRatio = 1;
  t.after(() => { delete globalThis.matchMedia; delete globalThis.devicePixelRatio; });
  const draw = surface({ getContext: () => context });
  const pos = { lon: 1, lat: 0 };
  const lens = {
    localLight: { ...pos, local: true, steady: true, start: 0 },
    regions: [pos, { lon: 1.02, lat: 0 }, { lon: 180, lat: 0 }],
  };
  const frame = { w: 400, h: 400, px: 200, py: 200, diameter: 320, z: 1,
    ms: 120000, changed: true, view: { lon: 0, lat: 0 }, lens };
  draw(frame);
  assert.deepEqual(drawn.map(d => d.size), [9, 30]);
  assert.equal(drawn[0].x, drawn[1].x);
  lens.regions = [];
  draw({ ...frame, view: { lon: 180, lat: 0 } });
  assert.equal(drawn.length, 2);
});
