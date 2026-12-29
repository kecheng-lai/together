// 时间尺：纯渲染，无背景、无交互。调用方负责 DOM 尺寸与指针逻辑。
// t / now 为毫秒时间戳；overshoot 0..1 为未来边界回弹；mode 为 'day' | 'year'。

const DAY = 86_400_000;
const YEAR = 365.25 * DAY;          // 与 time.mjs 的年档换算保持一致
const TZ = 8 * 3_600_000;           // 北京时间 UTC+8
const DAYS_PER_SCREEN = 25.5;
const YEAR_PX = 240;
const OVERSCROLL_PX = 16;           // 未来边界回弹时标尺的位移

const IDLE_GAP_MS = 360;            // 超过此间隔视为新的定位或停顿
const SEEK_JUMP_MS = 20 * DAY;      // 单次跨度超过此值按跳转处理（正常拖动仍连续平移）

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const finite = (v, fallback) => (Number.isFinite(v) ? v : fallback);

// 每行 CSS 像素数：一屏约 25.5 天。
export function daySpacing(width) {
  return width / DAYS_PER_SCREEN;
}

const pad2 = n => (n < 10 ? '0' + n : '' + n);
const localDay = ms => Math.floor((ms + TZ) / DAY);
const dayStart = day => day * DAY - TZ;
const localYear = ms => new Date(ms + TZ).getUTCFullYear();

function dayLabel(ms) {
  const d = new Date(ms + TZ);
  return pad2(d.getUTCMonth() + 1) + '.' + pad2(d.getUTCDate());
}

// 银白 / 银灰，低对比度。
const INK = {
  major: '#dce1e7',
  day: '#b4bcc7',
  half: '#a7b0bb',
  label: '#c8ced7',
  white: '#ffffff',
  hair: '#f4f6f8',
};

const ALPHA = {
  major: 0.94,
  day: 0.69,
  half: 0.57,
  month: 0.34,
  label: 0.93,
  future: 0.55,
  hair: 0.96,
  triangle: 0.98,
};

function monotonicNow() {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

export function dial(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('dial(canvas) requires a canvas');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');

  // 日期尺的视图状态：anchorDay 决定 5 日主线的相位，centerMs 是画面中心对应的标尺时刻。
  // 连续拖动时两者随指针平移；首帧、停顿或大跳转时把所选日对齐回正中央。
  let anchorDay = 0;
  let centerMs = 0;
  let prevT = null;
  let prevMono = 0;
  let prevMode = null, sized = false;
  

  function alignDay(t) {
    anchorDay = localDay(t);
    centerMs = dayStart(anchorDay);
  }

  function measure(dpr) {
    const rect = typeof canvas.getBoundingClientRect === 'function'
      ? canvas.getBoundingClientRect()
      : null;
    if (rect && rect.width > 0 && rect.height > 0) return [rect.width, rect.height];
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw > 0 && ch > 0) return [cw, ch];
    // 离屏或尚未挂载的测试画布：首次绘制前把 width/height 当作 CSS 尺寸。
    if (!sized && canvas.width > 0 && canvas.height > 0) return [canvas.width, canvas.height];
    return null;
  }

  return function draw(t, now, overshoot, mode) {
    const nowMs = finite(now, finite(t, Date.now()));
    const tMs = finite(t, nowMs);
    const over = clamp(finite(overshoot, 0), 0, 1);
    const yearMode = mode === 'year';
    const mono = monotonicNow();

    const dpr = Math.max(2, finite(globalThis.devicePixelRatio, 1) || 1);
    const size = measure(dpr);
    if (!size) return;
    const pw = Math.max(1, Math.round(size[0] * dpr));
    const ph = Math.max(1, Math.round(size[1] * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    

    sized = true;
    const W = pw / dpr;
    const H = ph / dpr;
    const lineDev = Math.max(1, Math.round(dpr*.79)); // 1 CSS px 的刻度线（设备像素）
    const lineCss = lineDev / dpr;
    const cx = (Math.round(pw / 2 - lineDev / 2) + lineDev / 2) / dpr;
    const shift = -OVERSCROLL_PX * over;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.clearRect(0, 0, W, H);

    const tickAt = (x, length, ink, alpha) => {
      const len = Math.max(2, Math.round(length * dpr));
      const top = Math.round((ph - len) / 2);
      const left = Math.round(x * dpr - lineDev / 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ink;
      ctx.fillRect(left / dpr, top / dpr, lineCss, len / dpr);
    };
    const snapped = x => (Math.round(x * dpr - lineDev / 2) + lineDev / 2) / dpr;

    const majorLen = H * 0.38;
    const minorDayLen = H * 0.19;
    const minorHalfLen = H * 0.139;
    const labelY = H * 0.88;
    const labelSize = clamp(H * 0.143, 10, 14);
    const labelFont = '320 ' + labelSize.toFixed(2) + 'px Inter, "Helvetica Neue", Arial, sans-serif';
    const dim = ms => (ms > nowMs ? ALPHA.future : 1);

    // ---------- 标尺层 ----------
    if (yearMode) {
      const spacing = YEAR_PX;
      const halfWindow = (W / 2 + spacing + 12) / spacing * YEAR;
      const firstYear = localYear(tMs - halfWindow) - 1;
      const lastYear = localYear(tMs + halfWindow) + 1;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = labelFont;
      ctx.letterSpacing = '0.07em';

      for (let y = firstYear; y <= lastYear; y++) {
        for (let m = 0; m < 12; m++) {
          const ms = Date.UTC(y, m, 1) - TZ;
          const x = cx + (ms - tMs) / YEAR * spacing + shift;
          if (x < -lineCss || x > W + lineCss) continue;
          const future = dim(ms);
          if (m === 0) {
            tickAt(x, majorLen, INK.major, ALPHA.major * future);
            ctx.globalAlpha = ALPHA.label * future;
            ctx.fillStyle = INK.label;
            ctx.fillText(String(y), snapped(x), labelY);
          } else {
            tickAt(x, H * 0.11, INK.half, ALPHA.month * future);
          }
        }
      }
    } else {
      if (prevMode !== 'day' || prevT === null) {
        alignDay(tMs);
      } else if (tMs === prevT || (tMs === nowMs && !over)) {
        alignDay(tMs);
      } else {
        const gap = mono - prevMono;
        const jump = Math.abs(tMs - prevT);
        if (gap > IDLE_GAP_MS || jump > SEEK_JUMP_MS) {
          alignDay(tMs);
        } else {
          centerMs += tMs - prevT;
          // 平移整个 5 日周期，不改变主线的绝对相位，只避免锚点数字无限增大。
          const turns = Math.floor((centerMs - dayStart(anchorDay)) / (5 * DAY));
          if (turns !== 0) anchorDay += turns * 5;
        }
      }

      const spacing = daySpacing(W);
      const half = spacing / 2;
      const anchorStart = dayStart(anchorDay);
      const k0 = Math.floor(((-lineCss - cx - shift) / half)) - 1;
      const k1 = Math.ceil(((W + lineCss - cx - shift) / half)) + 1;

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = labelFont;
      ctx.letterSpacing = '0.07em';

      for (let k = k0; k <= k1; k++) {
        const ms = anchorStart + k * (DAY / 2);
        const x = cx + (ms - centerMs) / DAY * spacing + shift;
        if (x < -lineCss || x > W + lineCss) continue;
        const future = dim(ms);
        if (k % 10 === 0) {
          tickAt(x, majorLen, INK.major, ALPHA.major * future);
          ctx.globalAlpha = ALPHA.label * future;
          ctx.fillStyle = INK.label;
          ctx.fillText(dayLabel(ms), snapped(x), labelY);
        } else if (k % 2 === 0) {
          tickAt(x, minorDayLen, INK.day, ALPHA.day * future);
        } else {
          tickAt(x, minorHalfLen, INK.half, ALPHA.half * future);
        }
      }
    }

    // 两端渐隐：只淡化标尺层，不波及中央锚点。
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const fade = Math.min(W * 0.45, clamp(W * 0.095, 28, 110));
    if (fade > 0.5) {
      // 渐变坐标是 CSS 像素，断点归一化至 0..1。
      const mask = ctx.createLinearGradient(0, 0, W, 0);
      mask.addColorStop((0)/W, 'rgba(0,0,0,0)');
      mask.addColorStop((fade * 0.35)/W, 'rgba(0,0,0,0.22)');
      mask.addColorStop((fade * 0.68)/W, 'rgba(0,0,0,0.68)');
      mask.addColorStop((fade)/W, 'rgba(0,0,0,1)');
      mask.addColorStop((W - fade)/W, 'rgba(0,0,0,1)');
      mask.addColorStop((W - fade * 0.68)/W, 'rgba(0,0,0,0.68)');
      mask.addColorStop((W - fade * 0.35)/W, 'rgba(0,0,0,0.22)');
      mask.addColorStop((W)/W, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    // ---------- 固定中央锚点 ----------
    ctx.globalCompositeOperation = 'source-over';

    // 中心白细线：约 0.2h → 0.65h。
    const hairTop = Math.round(H * 0.2 * dpr);
    const hairBottom = Math.round(H * 0.65 * dpr);
    const hairLeft = Math.round(pw / 2 - lineDev);
    ctx.globalAlpha = ALPHA.hair;
    ctx.fillStyle = INK.hair;
    ctx.fillRect(hairLeft / dpr, hairTop / dpr, 2 * lineCss, (hairBottom - hairTop) / dpr);

    // 朝下的细三角形，位于中心线上方。
    const hairTopCss = hairTop / dpr;
    const triHeight = clamp(H * 0.05, 5, 7.8);
    const triGap = Math.max(2.5, H * 0.02);
    const triBase = Math.max(1.5, hairTopCss - triGap - triHeight);
    const triTip = triBase + triHeight;
    const triHalf = clamp(H * 0.026, 2.8, 4.2);
    const anchorX = (hairLeft + lineDev) / dpr;
    ctx.globalAlpha = ALPHA.triangle;
    ctx.fillStyle = INK.white;
    ctx.beginPath();
    ctx.moveTo(anchorX - triHalf, triBase);
    ctx.lineTo(anchorX + triHalf, triBase);
    ctx.lineTo(anchorX, triTip > hairTopCss - 1.5 ? hairTopCss - 1.5 : triTip);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
    prevT = tMs;
    prevMono = mono;
    prevMode = yearMode ? 'year' : 'day';
  };
}
