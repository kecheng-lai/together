// 星历读取：小端 Float64、无头、每行 [x, y, z, 累计路程km]，固定 6 小时步长。
const STEP_MS = 6 * 3600 * 1000;
// 北京时间 2000-01-01 00:00:00 (UTC+8) == 1999-12-31T16:00:00Z
const EPOCH_MS = Date.UTC(1999, 11, 31, 16, 0, 0);
const ROW_BYTES = 32;
const COLS = 4;
const SPEED_SCALE = 1000 / STEP_MS; // 每步里程变化 -> km/s

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Orbit {
  constructor(buffer) {
    if (!(buffer instanceof ArrayBuffer)) {
      throw new TypeError('Orbit expects an ArrayBuffer');
    }
    if (buffer.byteLength === 0 || buffer.byteLength % ROW_BYTES !== 0) {
      throw new RangeError('Orbit buffer must be non-empty whole 32-byte rows');
    }
    this._view = new DataView(buffer);
    this._rows = buffer.byteLength / ROW_BYTES;
    this.min = EPOCH_MS;
    this.max = EPOCH_MS + (this._rows - 1) * STEP_MS;
  }

  _get(row, col) {
    return this._view.getFloat64(row * ROW_BYTES + col * 8, true);
  }

  at(ms) {
    let t = ms;
    if (Number.isNaN(t) || t < this.min) t = this.min;
    else if (t > this.max) t = this.max;

    if (this._rows === 1) {
      return {
        x: this._get(0, 0), y: this._get(0, 1), z: this._get(0, 2),
        s: this._get(0, 3), speed: 0,
      };
    }

    const f = (t - this.min) / STEP_MS;
    let i = Math.floor(f);
    if (i < 0) i = 0;
    else if (i > this._rows - 2) i = this._rows - 2;
    const u = clamp(f - i, 0, 1);

    // 只取界内行；缺失的界外邻点仅作占位，端点切线在下方改用单侧斜率。
    const r0 = i > 0 ? i - 1 : i;
    const r1 = i;
    const r2 = i + 1;
    const r3 = i + 2 < this._rows ? i + 2 : i + 1;

    const u2 = u * u;
    const u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1;
    const h10 = u3 - 2 * u2 + u;
    const h01 = -2 * u3 + 3 * u2;
    const h11 = u3 - u2;
    const d00 = 6 * u2 - 6 * u;
    const d10 = 3 * u2 - 4 * u + 1;
    const d01 = -6 * u2 + 6 * u;
    const d11 = 3 * u2 - 2 * u;

    const out = new Array(COLS);
    let speed = 0;
    for (let c = 0; c < COLS; c++) {
      const p0 = this._get(r0, c);
      const p1 = this._get(r1, c);
      const p2 = this._get(r2, c);
      const p3 = this._get(r3, c);
      // 端点用单侧斜率（镜像虚拟邻点），避免边界切线减半。
      const m1 = i > 0 ? 0.5 * (p2 - p0) : p2 - p1;
      const m2 = i + 2 < this._rows ? 0.5 * (p3 - p1) : p2 - p1;
      out[c] = h00 * p1 + h10 * m1 + h01 * p2 + h11 * m2;
      if (c === 3) {
        const ds = d00 * p1 + d10 * m1 + d01 * p2 + d11 * m2;
        speed = Math.max(0, ds * SPEED_SCALE);
      }
    }
    return { x: out[0], y: out[1], z: out[2], s: out[3], speed };
  }
}
