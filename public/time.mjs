// 时间轴控制：实时跟随、拖动/惯性浏览、未来边界回弹。
const DAY_MS = 86_400_000;
const YEAR_MS = 365.25 * DAY_MS;
const PX_PER_DAY = 24;
const PX_PER_YEAR = 240;
const NOMINAL_FRAME_MS = 1000 / 60;
const VEL_SMOOTH_MS = 50;   // 拖动速度平滑，连续加速
const FRICTION_MS = 250;    // 松手后惯性衰减
const OVERSHOOT_MS = 350;   // 未来边界回弹时长
const MIN_SPEED = 1e-4;     // px/ms

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export class Timeline {
  constructor(minMs) {
    if (typeof minMs !== 'number' || !Number.isFinite(minMs)) {
      throw new TypeError('minMs must be a finite number');
    }
    this.min = minMs;
    this._glide = null;
    this.live = true;
    this.overshoot = 0;
    this._time = minMs;
    this._vel = 0;          // px/ms
    this._lastMono = null;
    this._msPerPx = DAY_MS / PX_PER_DAY;
    this._overshootAt = null;
  }

  _top(nowMs) {
    return Math.max(this.min, nowMs);
  }

  _touchFuture(monoMs) {
    this.overshoot = 1;
    this._overshootAt = monoMs;
  }

  read(nowMs) {
    const top = this._top(nowMs);
    this._time = this.live ? top : clamp(this._time, this.min, top);
    return this._time;
  }

  // Retarget the calendar from its displayed instant. The renderer shares
  // the duration, but blends only the two endpoint skies.
  glideTo(ms, nowMs, monoMs, reduced = false, fromSpan = 0) {
    const from = this.read(nowMs);
    const to = clamp(ms, this.min, this._top(nowMs));
    const distance = Math.abs(to - from);
    if (reduced || distance < 1000) return this.seek(to, nowMs);
    this.seek(from, nowMs);
    const duration = clamp(950 + 240 * Math.log1p(distance / DAY_MS), 950, 3000);
    this._glide = {from, to, duration, fromSpan, last: monoMs, elapsed: 0, progress: 0};
    return this;
  }

  glideHome(nowMs, monoMs, reduced = false, fromSpan = 0, anchor = null) {
    this.glideTo(nowMs, nowMs, monoMs, reduced, fromSpan);
    if (!this._glide) return this.home();
    this._glide.home = true;
    this._glide.anchor = anchor;
    return this;
  }

  // A held ruler stops on the selected instant. Only the sky and scale
  // catch up on release, never the date under the needle.
  settleView(visualFrom, nowMs, monoMs, fromSpan, reduced) {
    const to = this.read(nowMs);
    const live = to >= nowMs;
    if (reduced) return live ? this.home() : this;
    this._glide = {from: to, to, visualFrom, home: live, duration: 1150,
      fromSpan, last: monoMs, elapsed: 0, progress: 0};
    return this;
  }

  get gliding() { return !!this._glide; }
  get progress() { return this._glide?.progress ?? 1; }
  get passage() {
    const g = this._glide;
    return g && {key: g, from: g.visualFrom ?? g.from, to: g.to, anchor: g.anchor, u: g.elapsed / g.duration};
  }
  stopGlide() { this._glide = null; }

  // Pull back to years during long journeys, then restore the user's scale.
  displaySpan(span) {
    const g = this._glide;
    if (!g) return span;
    if (g.visualFrom != null) return span * (g.fromSpan / span) ** (1 - g.progress);
    const wide = Math.max(span, Math.abs(g.to - g.from) * .42);
    const u = g.elapsed / g.duration;
    const base = span + Math.max(0, g.fromSpan - span) * (1 - g.progress);
    return base + (wide - base) * Math.sin(Math.PI * u) ** 2;
  }

  seek(ms, nowMs) {
    const top = this._top(nowMs);
    if (Number.isNaN(ms)) ms = this.min;
    this._glide = null;
    this.live = false;
    this._vel = 0;
    this._lastMono = null;
    if (ms > top) {
      this._time = top;
      this._touchFuture(null);
    } else {
      this._time = clamp(ms, this.min, top);
      this.overshoot = 0;
      this._overshootAt = null;
    }
    return this;
  }

  // Exponential coast covers v0 × friction ms. Bound it in screen pixels.
  limitCoast(pixels) {
    const max = Math.max(0, pixels) / FRICTION_MS;
    this._vel = clamp(this._vel, -max, max);
  }

  get coasting() { return this._vel !== 0; }

  home() {
    this._glide = null;
    this.live = true;
    this._vel = 0;
    this._lastMono = null;
    this.overshoot = 0;
    this._overshootAt = null;
    return this;
  }

  move(px, nowMs, monoMs, mode) {
    let msPerPx;
    if (Number.isFinite(mode) && mode > 0) msPerPx = mode;
    else if (mode === 'day') msPerPx = DAY_MS / PX_PER_DAY;
    else if (mode === 'year') msPerPx = YEAR_MS / PX_PER_YEAR;
    else throw new RangeError(`unknown mode: ${mode}`);
    this._msPerPx = msPerPx;

    const top = this._top(nowMs);
    const base = this.live ? top : clamp(this._time, this.min, top);
    this._glide = null;
    this.live = false;

    // 连续平滑的指针速度，用于松手惯性。
    const dt = this._lastMono == null ? NOMINAL_FRAME_MS : monoMs - this._lastMono;
    const dtEff = dt > 0 ? dt : NOMINAL_FRAME_MS;
    const inst = px / dtEff;
    const reversing = this._vel * inst < 0;
    const k = this._lastMono == null || reversing ? 1 : 1 - Math.exp(-dtEff / VEL_SMOOTH_MS);
    this._vel += (inst - this._vel) * k;
    this._lastMono = monoMs;

    const raw = base + px * msPerPx;
    if (raw > top) {
      this._time = top;
      this._touchFuture(monoMs);
      if (this._vel > 0) this._vel = 0;
    } else {
      this._time = clamp(raw, this.min, top);
      if (raw <= this.min && this._vel < 0) this._vel = 0;
    }
    return this;
  }

  tick(nowMs, monoMs, play = false) {
    if (this._glide) {
      const g = this._glide;
      g.elapsed += clamp(monoMs - g.last, 0, 100);
      g.last = monoMs;
      const u = Math.min(1, g.elapsed / g.duration);
      // Quintic easing has zero speed and acceleration at both ends.
      g.progress = u ** 3 * (10 + u * (6 * u - 15));
      if (g.home) g.to = this._top(nowMs);
      this._time = Math.round(g.from + (g.to - g.from) * g.progress);
      if (u === 1) {
        if (g.home) this.home();
        else this.seek(g.to, nowMs);
      }
      return this;
    }
    if (this.overshoot > 0) {
      if (this._overshootAt == null) this._overshootAt = monoMs;
      const k = clamp((monoMs - this._overshootAt) / OVERSHOOT_MS, 0, 1);
      this.overshoot = 1 - k;
      if (k >= 1) this._overshootAt = null;
    }

    const top = this._top(nowMs);
    if (this.live) {
      this._time = top;
      this._vel = 0;
      this._lastMono = null;
      return this;
    }

    const dt = this._lastMono == null ? 0 : monoMs - this._lastMono;
    this._lastMono = monoMs;
    // Browsing resumes at 1× in the past. Never integrate a background pause.
    if (play && dt > 0 && !this.overshoot) this._time += Math.min(dt, 1000);
    if (dt > 0 && this._vel !== 0) {
      const decay = Math.exp(-dt / FRICTION_MS);
      const dx = this._vel * FRICTION_MS * (1 - decay);
      this._vel *= decay;
      if (Math.abs(this._vel) < MIN_SPEED) this._vel = 0;

      const raw = this._time + dx * this._msPerPx;
      if (dx > 0 && raw >= top) {
        this._time = top;
        this._vel = 0;
        this._touchFuture(monoMs);
      } else {
        this._time = clamp(raw, this.min, top);
        if (this._time !== raw) this._vel = 0;
      }
    }
    this._time = clamp(this._time, this.min, top);
    return this;
  }
}

export function zoomSpan(span, ratio) {
  return clamp(span / Math.max(.000001,ratio), 15*60000, YEAR_MS*3);
}
