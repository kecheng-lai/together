import { randomBytes } from 'node:crypto';
import { chmod, mkdir, open, readFile, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FIELDS = new Set(['aliases', 'met', 'body']);
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

export function normalizeName(s) {
  if (typeof s !== 'string') throw new TypeError('姓名必须是字符串');
  const name = s.trim();
  if (CONTROL.test(name)) throw new Error('姓名不能包含控制字符');
  if (name.length > 80) throw new Error('姓名不能超过80个字符');
  return name.replace(/[A-Z]/g, (c) => c.toLowerCase());
}

function validDate(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (y < 2000 || y > 2030) return false;
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

export function buildIndex(rows) {
  if (!Array.isArray(rows)) throw new Error('联系人数据必须是数组');
  const index = new Map();
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const at = `第${i + 1}条联系人：`;
    if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new Error(at + '格式无效');
    if (Object.keys(row).some((key) => !FIELDS.has(key))) throw new Error(at + '包含不允许的字段');
    if (!Array.isArray(row.aliases) || row.aliases.length === 0) throw new Error(at + '缺少有效的别名列表');
    if (typeof row.body !== 'string' || row.body.trim() === '') throw new Error(at + '正文不能为空白');
    const met = row.met ?? null;
    if (met !== null && !validDate(met)) throw new Error(at + '日期无效或不在2000至2030年');
    const keys = new Set();
    for (const alias of row.aliases) {
      let key;
      try { key = normalizeName(alias); }
      catch (err) { throw new Error(at + '别名无效：' + err.message); }
      if (key === '') throw new Error(at + '别名不能为空');
      if (keys.has(key) || index.has(key)) throw new Error(at + '别名重复');
      keys.add(key);
    }
    for (const key of keys) index.set(key, { met, body: row.body });
  }
  return index;
}

function parseContacts(text) {
  try { return JSON.parse(text.replace(/^\uFEFF/, '')); }
  catch { throw new Error('联系人文件不是有效的 JSON'); }
}

export async function loadIndex(privateDir) {
  let text;
  try { text = await readFile(path.join(privateDir, 'contacts.json'), 'utf8'); }
  catch (err) {
    if (err?.code === 'ENOENT') return new Map();
    throw new Error('无法读取联系人文件');
  }
  return buildIndex(parseContacts(text));
}

export async function importContacts(sourcePath, privateDir) {
  let text;
  try { text = await readFile(sourcePath, 'utf8'); }
  catch { throw new Error('无法读取导入文件'); }
  const rows = parseContacts(text);
  buildIndex(rows);
  const payload = JSON.stringify(rows, null, 2) + '\n';
  const dir = path.resolve(privateDir);
  const tmp = path.join(dir, `.contacts.${process.pid}.${randomBytes(6).toString('hex')}.tmp`);
  let handle, created = false;
  try {
    await mkdir(dir, { recursive: true, mode: 0o700 });
    await chmod(dir, 0o700);
    handle = await open(tmp, 'wx', 0o600);
    created = true;
    await handle.writeFile(payload, 'utf8');
    await handle.chmod(0o600);
    await handle.sync();
    await handle.close();
    handle = undefined;
    await rename(tmp, path.join(dir, 'contacts.json'));
  } catch {
    if (handle) await handle.close().catch(() => {});
    if (created) await unlink(tmp).catch(() => {});
    throw new Error('无法写入联系人文件');
  }
  return rows.length;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  if (process.argv.length !== 3) {
    console.error('用法：node tools/contacts.mjs <JSON路径>');
    process.exitCode = 1;
  } else {
    const privateDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'private');
    try {
      const count = await importContacts(process.argv[2], privateDir);
      console.log(count);
    } catch (err) {
      console.error('导入失败：' + (err?.message || '未知错误'));
      process.exitCode = 1;
    }
  }
}
