import { decodeShard, distanceKm, parsePlace, SHARDS } from './geo.mjs';

// Always request the same shards. Neither a query nor a device fix becomes a URL.
let index;
async function load() {
  let next = 0;
  const rows = [];
  async function read() {
    while (next < SHARDS) {
      const response = await fetch(new URL('./places/' + next++ + '.bin', import.meta.url));
      if (!response.ok) throw Error('unavailable');
      const text = await decodeShard(response.body);
      for (const line of text.trimEnd().split('\n')) rows.push(line);
    }
  }
  await Promise.all(Array.from({ length: 4 }, read));
  return rows;
}

function rank(a, b) {
  return b.exact - a.exact || a.km - b.km || a.id.localeCompare(b.id);
}

function search(rows, query, center) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = [];
  let total = 0;
  for (const line of rows) {
    const lonStart = line.lastIndexOf('\t');
    const latStart = line.lastIndexOf('\t', lonStart - 1);
    if (words.length) {
      const nameStart = line.indexOf('\t') + 1;
      const regionStart = line.indexOf('\t', nameStart);
      const label = (line.slice(regionStart + 1, latStart) + line.slice(nameStart, regionStart)).toLowerCase();
      if (!words.every(word => label.includes(word))) continue;
    } else {
      // A 50 km search cannot reach a place over 0.46° away in latitude.
      if (Math.abs(Number(line.slice(latStart + 1, lonStart)) - center.lat) > .46) continue;
    }
    const point = parsePlace(line);
    const km = center ? distanceKm(center, point) : 0;
    if (!words.length && km > 50) continue;
    total++;
    const exact = words.includes(point.name.toLowerCase());
    matches.push({ ...point, km, exact });
    // Bound memory even for a broad query like a province name.
    if (matches.length >= 256) matches.sort(rank).length = 30;
  }
  return { items: matches.sort(rank).slice(0, 30), total };
}

let latest;
self.onmessage = async ({ data: { query, center, seq } }) => {
  latest = seq;
  try {
    index ??= load();
    const rows = await index;
    if (seq === latest) postMessage({ seq, ...search(rows, query, center) });
  } catch {
    index = undefined;
    postMessage({ seq, error: true });
  }
};
