import { areaCenter, decodeShard, parsePlace, SHARDS, validPoint } from '../public/geo.mjs';

export const purge = 'DELETE FROM presence WHERE expires <= ?';
export const summary = `SELECT place AS id, lat, lon FROM presence
  WHERE place IS NOT NULL AND visible <= ? AND expires > ?
  GROUP BY place, lat, lon ORDER BY place`;

// A withdrawal leaves a hashed nonce with no location until expiry. Even a
// delayed retry of the original request cannot make the light reappear.
const withdraw = `INSERT INTO presence(nonce, visible, expires) VALUES (?, ?, ?)
  ON CONFLICT(nonce) DO UPDATE SET place=NULL, lat=NULL, lon=NULL`;
const insert = `INSERT INTO presence(nonce, visible, expires, place, lat, lon)
  VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(nonce) DO NOTHING`;

export async function resolvePlace(id, loadShard) {
  if (!/^g[1-9]\d{0,8}$/.test(id)) return areaCenter(id);
  const number = id.slice(1);
  const text = await decodeShard(await loadShard(Number(number) % SHARDS));
  const line = text.split('\n').find(row => row.startsWith(number + '\t'));
  return line ? parsePlace(line) : null;
}

export async function presenceChange(body, now, loadShard) {
  if (!body || Object.keys(body).length !== 2 || typeof body.place !== 'string' ||
      typeof body.key !== 'string' || !/^[a-f0-9]{32}$/.test(body.key)) return null;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(body.key));
  const nonce = Array.from(new Uint8Array(digest), x => x.toString(16).padStart(2, '0')).join('');
  const visible = Math.floor(now / 60000) * 60000 + 60000;
  const expires = now + 86400000;
  const args = [nonce, visible, expires];
  if (body.place === '') return { sql: withdraw, args };
  const point = await resolvePlace(body.place, loadShard);
  if (!validPoint(point)) return null;
  return { sql: insert, args: [...args, body.place, point.lat, point.lon] };
}
