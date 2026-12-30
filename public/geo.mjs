// WGS84. Share a half-degree cell only, never a device coordinate or accuracy.
export function validPoint(p) {
  return Number.isFinite(p?.lat) && Math.abs(p.lat) <= 90 &&
    Number.isFinite(p.lon) && Math.abs(p.lon) <= 180;
}

export function areaId(p) {
  if (!validPoint(p)) return null;
  const x = Math.floor((p.lon + 180) * 2) % 720;
  const y = Math.min(359, Math.floor((p.lat + 90) * 2));
  return 'a' + (y * 720 + x);
}

export function areaCenter(id) {
  if (!/^a(0|[1-9]\d{0,5})$/.test(id)) return null;
  const n = Number(id.slice(1));
  if (n >= 720 * 360) return null;
  return { lat: Math.floor(n / 720) / 2 - 89.75, lon: n % 720 / 2 - 179.75 };
}

export function distanceKm(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((a.lat - b.lat) * rad / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

export const SHARDS = 32;
export async function decodeShard(stream) {
  return new Response(stream.pipeThrough(new DecompressionStream('gzip'))).text();
}

export function parsePlace(line) {
  const [id, name, region, lat, lon] = line.split('\t');
  return { id: 'g' + id, name, region, lat: Number(lat), lon: Number(lon) };
}
