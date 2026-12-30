import { cities } from '../public/cities.mjs';
import { resolvePlace } from './presence.mjs';

const hex = bytes => Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('');
async function hash(value) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))));
}

// Anonymous mailbox credentials are independent of letter sessions and location lights.
export async function visitor(cookies, secure, issue = false) {
  const name = secure ? '__Host-together_mail' : 'together_mail';
  const field = (cookies || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  let token = field?.slice(name.length + 1);
  let cookie;
  if (!token || !/^[0-9a-f]{64}$/.test(token)) {
    if (!issue) return { author: null };
    token = hex(crypto.getRandomValues(new Uint8Array(32)));
    cookie = name + '=' + token + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=31536000' + (secure ? '; Secure' : '');
  }
  return { author: await hash(token), cookie };
}

export class MailError extends Error {
  constructor(status) {
    super('mail');
    this.status = status;
  }
}
const requireInput = ok => { if (!ok) throw new MailError(400); };
const requireRow = row => { if (!row) throw new MailError(404); return row; };
const validId = id => typeof id === 'string' && /^(?:[ws]:)?[a-zA-Z0-9_-]{1,64}$/.test(id);
const rootFields = `r.id,r.body,r.label,r.lon,r.lat,r.at,r.approved,
  COALESCE(r.author=?,0) AS mine, r.author IS NOT NULL AS addressable,
  (SELECT COUNT(*) FROM messages m WHERE m.parent=r.id AND m.private=0 AND m.approved=1) AS replies`;
const replyFields = `m.id,m.parent,m.body,m.label,m.lat,m.lon,m.at,m.private,m.approved,
  m.author=? AS mine, r.body AS original`;
const join = ' FROM messages m JOIN mail_roots r ON m.parent=r.id AND r.approved=1 ';
const received = 'r.author=? AND m.author<>r.author AND m.approved=1';
const visible = 'm.approved=1 AND (m.private=0 OR m.author=? OR r.author=?)';

export async function readMail(query, author, params) {
  const box = params.get('box') || 'globe';
  const offset = Number(params.get('offset') || 0);
  requireInput(Number.isSafeInteger(offset) && offset >= 0 && offset < 10000000);
  const limit = box === 'globe' ? 120 : 40;
  async function page(sql, ...args) {
    const rows = await query(sql + ' LIMIT ? OFFSET ?', ...args, limit + 1, offset);
    return { items: rows.slice(0, limit), more: rows.length > limit };
  }
  if (box === 'globe' || box === 'sky' || box === 'mine') {
    const mine = box === 'mine';
    const list = await page(`SELECT ${rootFields} FROM mail_roots r
      WHERE ${mine ? 'r.author=?' : 'r.approved=1'} ORDER BY r.at DESC,r.id DESC`, author, ...(mine ? [author] : []));
    if (mine) return list;
    const [counts] = await query(`SELECT (SELECT COUNT(*) FROM mail_roots WHERE approved=1) AS total,
      (SELECT COUNT(*) ${join} WHERE ${received} AND m.seen=0) AS unread`, author);
    // Keep recent posts while rotating through older locations on every poll.
    if (box === 'sky' && counts.total > 40) {
      const older = await query(`SELECT ${rootFields} FROM mail_roots r WHERE r.approved=1
        ORDER BY r.at DESC,r.id DESC LIMIT 80 OFFSET ?`, author,
        40 + Math.floor(Math.random() * Math.max(1, counts.total - 119)));
      list.items.push(...older);
    }
    return { ...list, ...counts };
  }
  if (box === 'received' || box === 'sent') {
    const inbox = box === 'received';
    return page(`SELECT ${replyFields},${inbox ? 'm.seen=0' : '0'} AS unread ${join}
      WHERE ${inbox ? received : "m.author=? AND m.body<>''"}
      ORDER BY m.at DESC,m.id DESC`, author, author);
  }
  const id = params.get('id');
  requireInput(box === 'thread' && validId(id));
  const [root] = await query(`SELECT ${rootFields} FROM mail_roots r WHERE r.id=? AND r.approved=1`, author, id);
  requireRow(root);
  const replies = await page(`SELECT ${replyFields},COALESCE(r.author=? AND m.author<>r.author AND m.seen=0,0) AS unread
    ${join} WHERE m.parent=? AND ${visible} ORDER BY m.at DESC,m.id DESC`, author, author, id, author, author);
  return { root, ...replies };
}

async function location(place, loadShard) {
  if (!place) return { label: null, lon: null, lat: null };
  if (place.startsWith('c:')) {
    const city = cities.find(p => p.city === place.slice(2));
    requireInput(city);
    return { label: city.city, lon: city.lon, lat: city.lat };
  }
  const point = await resolvePlace(place, loadShard);
  requireInput(point);
  const { lon, lat } = point;
  return { label: point.id ? point.region + ' · ' + point.name : '区域 ' + lat + ', ' + lon, lon, lat };
}

function fields(data, keys) {
  requireInput(data && typeof data === 'object' && !Array.isArray(data) &&
    Object.keys(data).length === keys.length && keys.every(k => typeof data[k] === 'string'));
}

export async function writeMail(query, author, data, now, loadShard) {
  if (!author) throw new MailError(403);
  if (data?.action === 'send') {
    fields(data, ['action', 'key', 'parent', 'visibility', 'text', 'place']);
    const { key, parent, visibility, place } = data;
    const body = data.text.trim();
    const privateReply = visibility === 'private';
    requireInput(/^[0-9a-f]{32}$/.test(key) && (!parent || validId(parent)) &&
      (visibility === 'public' || privateReply) && (parent || (!privateReply && place)) &&
      body && [...body].length <= 80 && !/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069<>]/u.test(data.text));
    const p = await location(place, loadShard);
    const nonce = await hash(key);
    // Resolve the recipient from the approved root, never a client-provided user ID.
    const sql = `INSERT INTO messages(id,author,nonce,parent,private,body,label,lon,lat,at)
      SELECT ?,?,?,?,?,?,?,?,?,? WHERE ?='' OR EXISTS(
        SELECT 1 FROM mail_roots WHERE id=? AND approved=1 AND (?=0 OR author<>?))
      ON CONFLICT(author,nonce) DO NOTHING RETURNING id`;
    const args = [crypto.randomUUID(),author,nonce,parent || null,+privateReply,body,p.label,p.lon,p.lat,now];
    const [written] = await query(sql, ...args, parent, parent, +privateReply, author);
    if (written) return written;
    const [prior] = await query('SELECT id FROM messages WHERE author=? AND nonce=?', author, nonce);
    return requireRow(prior);
  }
  fields(data, ['action', 'id']);
  const { action, id } = data;
  requireInput(validId(id));
  if (action === 'read') {
    await query(`UPDATE messages SET seen=1 WHERE id=? AND approved=1
      AND parent IN (SELECT id FROM mail_roots WHERE author=? AND approved=1) RETURNING id`, id, author);
  } else if (action === 'delete') {
    if (id.startsWith('s:') || id.startsWith('w:')) {
      const clear = id.startsWith('s:') ? "activity='',reviewed=-1" : "wish='',approved=-1";
      await query('UPDATE lamps SET ' + clear + ' WHERE id=? AND author=? RETURNING id', id.slice(2), author);
    } else {
      await query("UPDATE messages SET body='',approved=-1 WHERE id=? AND author=? RETURNING id", id, author);
    }
  } else if (action === 'report') {
    await query(`INSERT OR IGNORE INTO mail_reports(id,reporter,at) SELECT ?,?,? WHERE
      EXISTS(SELECT 1 FROM mail_roots WHERE approved=1 AND id=?) OR
      EXISTS(SELECT 1 ${join} WHERE m.id=? AND ${visible}) RETURNING id`,
      id, author, now, id, id, author, author);
  } else throw new MailError(400);
  return { ok: true };
}
