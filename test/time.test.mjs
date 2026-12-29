import test from 'node:test';
import assert from 'node:assert/strict';
import { Timeline } from '../public/time.mjs';
import { Orbit } from '../public/orbit.mjs';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const YEAR = 365.25 * DAY;
const STEP = 6 * HOUR;
const EPOCH = Date.UTC(1999, 11, 31, 16, 0, 0); // 北京时间 2000-01-01 00:00
const NOW = Date.UTC(2027, 0, 1, 4, 0, 0);
const MIN = NOW - 4000 * DAY;

const close = (a, b, eps = 1e-6) => {
  assert.ok(Math.abs(a - b) <= eps, `${a} !~ ${b} (eps ${eps})`);
};

test('Timeline 默认跟随当前时间', () => {
  const tl = new Timeline(MIN);
  assert.equal(tl.live, true);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW), NOW);
  assert.equal(tl.read(NOW + 1234), NOW + 1234);

  const early = new Timeline(NOW + 5000);
  assert.equal(early.read(NOW), NOW + 5000);
  assert.throws(() => new Timeline(NaN), TypeError);
  assert.throws(() => new Timeline('0'), TypeError);
});

test('Timeline seek 夹紧且后续不自动跟随', () => {
  const tl = new Timeline(MIN);
  tl.seek(NOW - 3 * DAY, NOW);
  assert.equal(tl.live, false);
  assert.equal(tl.read(NOW), NOW - 3 * DAY);
  assert.equal(tl.read(NOW + 10 * DAY), NOW - 3 * DAY);

  tl.seek(MIN - DAY, NOW);
  assert.equal(tl.read(NOW), MIN);
  assert.equal(tl.overshoot, 0);

  tl.seek(NOW + 5 * DAY, NOW);
  assert.equal(tl.live, false);
  assert.equal(tl.read(NOW), NOW);
  assert.equal(tl.overshoot, 1);
  tl.tick(NOW, 1000);
  assert.equal(tl.overshoot, 1);
  tl.tick(NOW, 1350);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW + HOUR), NOW);
});

test('Timeline home 恢复跟随，seek/home 取消惯性', () => {
  const tl = new Timeline(MIN);
  tl.move(-24, NOW, 100, 'day');
  tl.tick(NOW, 116);
  assert.ok(tl.read(NOW) < NOW - DAY);

  tl.seek(NOW - 5 * DAY, NOW);
  const before = tl.read(NOW);
  for (let i = 1; i <= 40; i++) tl.tick(NOW, 116 + i * 16);
  assert.equal(tl.read(NOW), before);

  tl.move(-24, NOW, 1000, 'day');
  tl.tick(NOW, 1016);
  tl.home();
  assert.equal(tl.live, true);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW + 2000), NOW + 2000);
  tl.tick(NOW + 2016, 1032);
  assert.equal(tl.read(NOW + 2016), NOW + 2016);
});

test('Timeline move 日档 24px/天，年档约 240px/年', () => {
  const tl = new Timeline(MIN);
  tl.move(-24, NOW, 1000, 'day');
  assert.equal(tl.live, false);
  assert.equal(tl.read(NOW), NOW - DAY);

  const y = new Timeline(MIN);
  y.move(-240, NOW, 1000, 'year');
  close(y.read(NOW), NOW - YEAR, 1e-3);
  assert.equal(YEAR, 31_557_600_000);

  const f = new Timeline(MIN);
  f.seek(NOW - 2 * YEAR, NOW);
  f.move(120, NOW, 1000, 'year');
  close(f.read(NOW), NOW - 1.5 * YEAR, 1e-3);

  const d = new Timeline(MIN);
  d.seek(NOW - 2 * DAY, NOW);
  d.move(48, NOW, 1000, 'day');
  assert.equal(d.read(NOW), NOW);

  assert.throws(() => tl.move(-1, NOW, 2000, 'month'), RangeError);
});

test('Timeline 未来触碰置 1、约 350ms 衰减，浏览不越界', () => {
  const tl = new Timeline(MIN);
  const m = 5000;
  tl.move(24, NOW, m, 'day');
  assert.equal(tl.live, false);
  assert.equal(tl.overshoot, 1);
  assert.equal(tl.read(NOW), NOW);

  tl.tick(NOW, m + 100);
  assert.ok(tl.overshoot > 0.7 && tl.overshoot < 0.75);
  assert.equal(tl.read(NOW), NOW);
  tl.tick(NOW, m + 175);
  close(tl.overshoot, 0.5, 1e-12);
  tl.tick(NOW, m + 350);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW), NOW);
  tl.tick(NOW, m + 5000);
  assert.equal(tl.overshoot, 0);

  // 回弹中再次触碰：重新置 1 并重新计时
  tl.move(10, NOW, m + 6000, 'day');
  tl.tick(NOW, m + 6200);
  assert.ok(tl.overshoot > 0 && tl.overshoot < 1);
  tl.move(10, NOW, m + 6200, 'day');
  assert.equal(tl.overshoot, 1);
  tl.tick(NOW, m + 6550);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW), NOW);

  // 松手后隔很久才收到单次 tick，也不越界
  const one = new Timeline(MIN);
  one.move(50, NOW, 0, 'day');
  one.tick(NOW, 400);
  assert.equal(one.overshoot, 0);
  assert.equal(one.read(NOW), NOW);
  assert.equal(one.read(NOW + DAY), NOW);

  // 边界内前进不触发 overshoot
  const inside = new Timeline(MIN);
  inside.seek(NOW - DAY, NOW);
  inside.move(12, NOW, 0, 'day');
  assert.equal(inside.read(NOW), NOW - 12 * HOUR);
  assert.equal(inside.overshoot, 0);
});

test('Timeline 松手惯性：继续滑行、逐渐减速、触底停止', () => {
  const tl = new Timeline(MIN);
  const m = 2000;
  tl.move(-24, NOW, m, 'day');
  assert.equal(tl.read(NOW), NOW - DAY);

  let mono = m;
  let prev = tl.read(NOW);
  const deltas = [];
  for (let f = 0; f < 10; f++) {
    mono += 16;
    tl.tick(NOW, mono);
    const cur = tl.read(NOW);
    deltas.push(prev - cur);
    assert.ok(cur <= prev);
    prev = cur;
  }
  assert.ok(deltas[0] > 0);
  for (let i = 1; i < deltas.length; i++) {
    assert.ok(deltas[i] > 0 && deltas[i] < deltas[i - 1]);
  }

  for (let f = 0; f < 400; f++) {
    mono += 16;
    tl.tick(NOW, mono);
    assert.ok(tl.read(NOW) >= MIN);
  }
  const settled = tl.read(NOW);
  assert.ok(settled < prev);
  close((NOW - DAY - settled) / DAY, 15, 0.01); // v0·tau = 1.44px/ms × 250ms = 360px = 15 天
  mono += 16;
  tl.tick(NOW, mono);
  assert.equal(tl.read(NOW), settled);

  // 触底：夹紧到 min 并停止，不再回弹
  const floor = new Timeline(MIN);
  floor.seek(MIN + 2 * DAY, NOW);
  floor.move(-24, NOW, 0, 'day');
  for (let i = 1; i <= 600; i++) {
    floor.tick(NOW, i * 16);
    assert.ok(floor.read(NOW) >= MIN);
  }
  assert.equal(floor.read(NOW), MIN);
  const atMin = new Timeline(MIN);
  atMin.seek(MIN, NOW);
  atMin.move(-24, NOW, 0, 'day');
  assert.equal(atMin.read(NOW), MIN);
  assert.equal(atMin.overshoot, 0);
});

test('Timeline 向前惯性触及未来即停并回弹', () => {
  const tl = new Timeline(MIN);
  tl.seek(NOW - 40 * HOUR, NOW);
  tl.move(24, NOW, 1000, 'day');
  assert.equal(tl.read(NOW), NOW - 16 * HOUR);
  assert.equal(tl.overshoot, 0);

  let mono = 1000;
  let hit = null;
  for (let f = 0; f < 100 && hit == null; f++) {
    mono += 16;
    tl.tick(NOW, mono);
    assert.ok(tl.read(NOW) <= NOW);
    assert.ok(tl.overshoot >= 0 && tl.overshoot <= 1);
    if (tl.overshoot > 0) hit = mono;
  }
  assert.notEqual(hit, null);
  assert.equal(tl.read(NOW), NOW);
  assert.equal(tl.overshoot, 1);

  tl.tick(NOW, hit + 300);
  assert.ok(tl.overshoot > 0 && tl.overshoot < 1);
  assert.equal(tl.read(NOW), NOW);
  tl.tick(NOW, hit + 350);
  assert.equal(tl.overshoot, 0);
  assert.equal(tl.read(NOW), NOW);
});

test('Timeline tick 在跟随时对齐当前时间，拖动后不自动跟随', () => {
  const tl = new Timeline(MIN);
  tl.tick(NOW, 0);
  assert.equal(tl.read(NOW), NOW);
  tl.tick(NOW + 500, 16);
  assert.equal(tl.read(NOW + 500), NOW + 500);

  tl.move(-24, NOW + 500, 32, 'day');
  const target = NOW + 500 - DAY;
  assert.equal(tl.read(NOW + 500), target);
  assert.equal(tl.read(NOW + 500 + 10 * DAY), target);

  // 反向拖动立即切换惯性方向
  const rev = new Timeline(MIN);
  rev.seek(NOW - 2 * DAY, NOW);
  rev.move(-24, NOW, 100, 'day');
  rev.move(24, NOW, 116, 'day');
  assert.equal(rev.read(NOW), NOW - 2 * DAY);
  rev.tick(NOW, 132);
  assert.ok(rev.read(NOW) > NOW - 2 * DAY);
  assert.ok(rev.read(NOW) <= NOW);
});

// ---------- Orbit ----------

function pack(rows) {
  const buf = new ArrayBuffer(rows.length * 32);
  const dv = new DataView(buf);
  rows.forEach((r, i) => {
    assert.equal(r.length, 4);
    r.forEach((v, k) => dv.setFloat64(i * 32 + k * 8, v, true));
  });
  return buf;
}

test('Orbit 读取小端 Float64，时间范围自北京时间 2000 年元旦起每 6 小时', () => {
  const rows = [
    [1.5e8, -2.25e7, 3.125e6, 0],
    [1.6e8, -2.5e7, 3.5e6, 5e5],
    [1.75e8, -2.6e7, 4e6, 1.1e6],
  ];
  const o = new Orbit(pack(rows));
  assert.equal(o.min, EPOCH);
  assert.equal(o.max, EPOCH + 2 * STEP);
  assert.equal(new Date(o.min).toISOString(), '1999-12-31T16:00:00.000Z');
  assert.equal(new Date(o.min + 8 * HOUR).toISOString(), '2000-01-01T00:00:00.000Z');

  const first = o.at(o.min);
  assert.equal(first.x, rows[0][0]);
  assert.equal(first.y, rows[0][1]);
  assert.equal(first.z, rows[0][2]);
  assert.equal(first.s, rows[0][3]);
  assert.ok(Number.isFinite(first.speed) && first.speed > 0);

  const last = o.at(o.max);
  assert.equal(last.x, rows[2][0]);
  assert.equal(last.y, rows[2][1]);
  assert.equal(last.z, rows[2][2]);
  assert.equal(last.s, rows[2][3]);
  assert.ok(Number.isFinite(last.speed) && last.speed > 0);
});

test('Orbit 越界时间夹紧到首末行，不取界外数据', () => {
  const rows = [0, 1, 2, 3].map((i) => [i * i * 1e6, 2 * i * 1e6, -3 * i * 1e6, i * i * 1e6]);
  const o = new Orbit(pack(rows));
  assert.deepEqual(o.at(o.min - 10 * DAY), o.at(o.min));
  assert.deepEqual(o.at(o.max + 10 * DAY), o.at(o.max));
  assert.deepEqual(o.at(-Infinity), o.at(o.min));
  assert.deepEqual(o.at(Infinity), o.at(o.max));

  const first = o.at(o.min);
  const last = o.at(o.max);
  assert.equal(first.x, rows[0][0]);
  assert.equal(first.s, rows[0][3]);
  assert.equal(last.x, rows[3][0]);
  assert.equal(last.s, rows[3][3]);

  for (const t of [o.min, o.min + 0.5 * STEP, o.min + 2.2 * STEP, o.max]) {
    const r = o.at(t);
    assert.ok(r.speed >= 0 && Number.isFinite(r.speed));
  }
});

test('Orbit 线性星历精确插值，速度等于里程导数', () => {
  const rows = [];
  for (let i = 0; i < 6; i++) {
    rows.push([100 + 3 * i, -200 + 4 * i, 50 - 2 * i, i * 216000]);
  }
  const o = new Orbit(pack(rows));
  for (const frac of [0, 0.25, 0.5, 1.37, 2.5, 4.999, 5]) {
    const r = o.at(o.min + frac * STEP);
    close(r.x, 100 + 3 * frac, 1e-9);
    close(r.y, -200 + 4 * frac, 1e-9);
    close(r.z, 50 - 2 * frac, 1e-9);
    close(r.s, 216000 * frac, 1e-6);
    close(r.speed, 10, 1e-9); // 216000 km / 21600 s
  }
});

test('Orbit 平滑三次插值：非线性数据中点期望值', () => {
  const C = 21600;
  const rows = [0, 1, 2, 3].map((i) => [i ** 3, 2 * i, -3 * i, C * i * i]);
  const o = new Orbit(pack(rows));
  const r = o.at(o.min + 1.5 * STEP);
  close(r.x, 3.375, 1e-12);
  close(r.y, 3, 1e-12);
  close(r.z, -4.5, 1e-12);
  close(r.s, 2.25 * C, 1e-9);
  close(r.speed, 3, 1e-9); // d/df(C·i²) 在 i=1.5 处为 3C -> 3 km/s
});

test('Orbit 样条一阶连续，速度与里程数值导数一致', () => {
  const C = 21600 * 3;
  const rows = [];
  for (let i = 0; i < 8; i++) {
    rows.push([
      1e8 + 2e6 * i * i,
      -5e7 + 3e6 * Math.sin(i),
      4e7 * Math.cos(i),
      C * (i + 0.35 * i * i + 0.05 * i * i * i),
    ]);
  }
  const o = new Orbit(pack(rows));
  const eps = 1000;
  for (const idx of [0.001, 1.37, 2.61, 4.5, 6.2, 6.999]) {
    const t = o.min + idx * STEP;
    const r = o.at(t);
    const fd = ((o.at(t + eps).s - o.at(t - eps).s) / (2 * eps)) * 1000;
    assert.ok(
      Math.abs(r.speed - fd) / Math.max(1, r.speed) < 1e-5,
      `idx ${idx}: speed ${r.speed} vs numeric ${fd}`,
    );
  }

  const epsB = 500;
  const lo = o.at(o.min).speed;
  const fdLo = ((o.at(o.min + epsB).s - o.at(o.min).s) / epsB) * 1000;
  assert.ok(Math.abs(lo - fdLo) / Math.max(1, lo) < 1e-4);
  const hi = o.at(o.max).speed;
  const fdHi = ((o.at(o.max).s - o.at(o.max - epsB).s) / epsB) * 1000;
  assert.ok(Math.abs(hi - fdHi) / Math.max(1, hi) < 1e-4);

  const knot = o.min + 3 * STEP;
  const left = o.at(knot - eps).speed;
  const right = o.at(knot + eps).speed;
  assert.ok(Math.abs(left - right) / Math.max(1, left) < 1e-2);
});

test('Orbit 输入校验与单行边界', () => {
  assert.throws(() => new Orbit(new Float64Array(4)), TypeError);
  assert.throws(() => new Orbit(null), TypeError);
  assert.throws(() => new Orbit(new ArrayBuffer(0)), RangeError);
  assert.throws(() => new Orbit(new ArrayBuffer(40)), RangeError);
  assert.throws(() => new Orbit(new ArrayBuffer(16)), RangeError);

  const o = new Orbit(pack([[7, 8, 9, 42]]));
  assert.equal(o.min, EPOCH);
  assert.equal(o.max, EPOCH);
  const r = o.at(EPOCH + 10 * DAY);
  assert.deepEqual(r, { x: 7, y: 8, z: 9, s: 42, speed: 0 });
  assert.deepEqual(o.at(EPOCH - 10 * DAY), r);
});
