import { wrap } from './camera.mjs';
import { tr } from './language.mjs?v=camp1';
import { distanceKm } from './geo.mjs';

const clamp = lat => Math.min(90, Math.max(-90, lat));

// The night texture covers the whole globe. At village scale switch to a
// distance grid with actual nearby places instead of inventing street detail.
export function placeMap(canvas, onPick) {
  const ctx = canvas.getContext('2d');
  const image = new Image();
  const width = 640, height = 300;
  let zoom = 1, point = null, nearby = [], shared = [], drag;
  let center = { lat: 0, lon: 0 };
  canvas.width = width;
  canvas.height = height;
  const scale = () => width * zoom / 360;
  const yScale = () => zoom === 1 ? height / 180 : scale() * Math.max(.04, Math.cos(center.lat * Math.PI / 180));
  const position = p => [width / 2 + wrap(p.lon - center.lon) * scale(),
    height / 2 - (p.lat - center.lat) * yScale()];
  function draw() {
    ctx.fillStyle = '#0a1420';
    ctx.fillRect(0, 0, width, height);
    if (image.naturalWidth && zoom <= 32) {
      const x = width / 2 - (center.lon + 180) * scale();
      const y = height / 2 - (90 - center.lat) * yScale();
      ctx.globalAlpha = Math.min(.9, 10 / zoom);
      for (const shift of [-360, 0, 360])
        ctx.drawImage(image, x + shift * scale(), y, scale() * 360, yScale() * 180);
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = '#c4dbff24';
    ctx.beginPath();
    for (let x = 0; x <= width; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    for (let y = 30; y < height; y += 60) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
    const dot = (x, y, size, color) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, size, 0, 2 * Math.PI); ctx.fill();
    };
    for (const p of shared) dot(...position(p), 4, '#f1b670');
    ctx.font = '21px system-ui';
    const labels = [];
    for (const p of nearby) {
      const [x, y] = position(p);
      if (zoom < 64 || x < 0 || y < 20 || y > 260 || x > width - 30) continue;
      dot(x, y, 3, '#99bbd8');
      if (labels.some(([u, v]) => Math.abs(x - u) < 140 && Math.abs(y - v) < 29)) continue;
      labels.push([x, y]);
      ctx.fillText(p.name, x + 8, y + 6, 125);
    }
    if (point) {
      const [x, y] = position(point);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 30);
      glow.addColorStop(0, '#ffc37f'); glow.addColorStop(1, '#f9953800');
      dot(x, y, 30, glow); dot(x, y, 5, '#fff9df');
      if (point.accuracy) {
        ctx.strokeStyle = '#ffda9b88';
        ctx.beginPath(); ctx.arc(x, y, Math.max(10, point.accuracy * yScale() / 111195), 0, Math.PI * 2); ctx.stroke();
      }
    }
    const km = distanceKm(center, { ...center, lon: center.lon + 80 / scale() });
    ctx.fillStyle = '#e1e8f0';
    ctx.fillRect(15, height - 19, 80, 2);
    ctx.fillText(km < 1 ? Math.round(km * 1000) + ' m' : Math.round(km) + ' km', 105, height - 12);
    ctx.fillText(zoom > 32 ? tr('方位示意 · 北 ↑', 'Local view · N ↑') : 'N ↑', width - (zoom > 32 ? 182 : 54), height - 12);
  }
  image.onload = draw;
  image.src = 'night.jpg';
  canvas.onpointerdown = e => {
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, center, yScale: yScale() };
  };
  canvas.onpointermove = e => {
    if (!drag || !e.isPrimary || zoom === 1) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    center = { lon: wrap(drag.center.lon - dx * width / canvas.clientWidth / scale()),
      lat: clamp(drag.center.lat + dy * height / canvas.clientHeight / drag.yScale) };
    draw();
  };
  canvas.onpointercancel = () => { drag = null; };
  canvas.onpointerup = e => {
    if (!drag || !e.isPrimary) return;
    const pick = !drag.moved;
    drag = null;
    if (!pick) return;
    const rect = canvas.getBoundingClientRect();
    onPick({ lon: wrap(center.lon + ((e.clientX - rect.left) / rect.width - .5) * width / scale()),
      lat: clamp(center.lat - ((e.clientY - rect.top) / rect.height - .5) * height / yScale()) });
  };
  return {
    select(p, level) {
      point = p;
      nearby = [];
      if (level) zoom = level;
      if (zoom > 1 && point) center = point;
      else if (!point) { zoom = 1; center = { lat: 0, lon: 0 }; }
      draw();
    },
    zoom(factor) {
      if (zoom === 1 && point) center = point;
      zoom = Math.max(1, Math.min(8192, zoom * factor));
      if (zoom === 1) center = { lat: 0, lon: 0 };
      draw();
    },
    nearby(items) { nearby = items; draw(); },
    publicLights(items) { shared = items; draw(); },
  };
}
