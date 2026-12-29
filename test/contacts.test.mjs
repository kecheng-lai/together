import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, importContacts, loadIndex, normalizeName } from '../tools/contacts.mjs';

async function withTemp(fn) {
  const root = await mkdtemp(path.join(tmpdir(), 'tongxing-contacts-'));
  try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); }
}
const writeJson = (file, value, bom = false) => writeFile(file, (bom ? '\uFEFF' : '') + JSON.stringify(value));
const mode = async (file) => (await stat(file)).mode & 0o777;
const safe = (err, ...values) => values.every((v) => !err.message.includes(v));

test('normalizeName 仅 trim 并小写 ASCII', () => {
  assert.equal(normalizeName('  Alice  '), 'alice');
  assert.equal(normalizeName(' \t '), '');
  assert.equal(normalizeName(' ÄÖ  BC '), 'ÄÖ  bc');
  assert.equal(normalizeName('a'.repeat(80)), 'a'.repeat(80));
  for (const bad of [null, undefined, 1, {}, [], 'a\u0000b', 'a\nb', 'a'.repeat(81)]) assert.throws(() => normalizeName(bad));
});

test('buildIndex 规范化、日期、必填项与字段白名单', () => {
  const index = buildIndex([
    { aliases: ['  张伟 ', 'Wei', 'Lily'], met: '2024-02-29', body: ' 正文 ' },
    { aliases: ['匿名'], body: '另一封' },
    { aliases: ['甲'], met: '2030-12-31', body: '末' },
  ]);
  assert.equal(index.size, 5);
  for (const key of ['张伟', 'wei', 'lily']) assert.deepEqual(index.get(key), { met: '2024-02-29', body: ' 正文 ' });
  assert.deepEqual(index.get('匿名'), { met: null, body: '另一封' });
  assert.equal(buildIndex([{ aliases: ['乙'], met: '2000-01-01', body: '首' }]).get('乙').met, '2000-01-01');
  for (const met of ['1999-12-31', '2031-01-01', '2023-02-29', '2024-02-30', '2024-2-3', '', 20240101]) {
    assert.throws(() => buildIndex([{ aliases: ['A'], body: '正文', met }]));
  }
  const good = { aliases: ['A'], body: '正文' };
  for (const row of [null, [], { ...good, extra: 1 }, { aliases: [], body: '正文' }, { aliases: ['  '], body: '正文' },
    { aliases: [''], body: '正文' }, { aliases: ['A'], body: ' \n\t ' }, { aliases: ['A'] }, { aliases: ['A', 7], body: '正文' }]) {
    assert.throws(() => buildIndex([row]));
  }
  assert.throws(() => buildIndex({}), /数组/);
});

test('buildIndex 拒绝重复别名、标出条号且不泄露隐私', () => {
  const name = '私密姓名', body = '绝密信件正文';
  for (const [rows, rowNo] of [
    [[{ aliases: [name, ` ${name} `], body }], 1],
    [[{ aliases: [name], body }, { aliases: ['化名', name.toUpperCase()], body }], 2],
  ]) {
    assert.throws(() => buildIndex(rows), (err) => {
      assert.match(err.message, new RegExp(`第${rowNo}条.*重复`));
      assert.ok(safe(err, name, body));
      return true;
    });
  }
});

test('importContacts 支持 BOM/中文、权限、原子替换，loadIndex 可读取', () => withTemp(async (root) => {
  const source = path.join(root, '导入.json'), privateDir = path.join(root, 'private');
  const rows = [{ aliases: ['张伟', 'Wei'], met: '2024-02-29', body: '你好，\n世界' }, { aliases: ['匿名'], body: '无日期' }];
  await writeJson(source, rows, true);
  const sourceBefore = await readFile(source);
  assert.equal(await importContacts(source, privateDir), 2);
  assert.deepEqual(await readFile(source), sourceBefore);
  if (process.platform !== 'win32') {
    assert.equal(await mode(privateDir), 0o700);
    assert.equal(await mode(path.join(privateDir, 'contacts.json')), 0o600);
  }
  assert.deepEqual(await readdir(privateDir), ['contacts.json']);
  assert.deepEqual(JSON.parse(await readFile(path.join(privateDir, 'contacts.json'), 'utf8')), rows);
  const index = await loadIndex(privateDir);
  assert.equal(index.size, 3);
  assert.deepEqual(index.get('wei'), { met: '2024-02-29', body: '你好，\n世界' });
  assert.deepEqual(index.get('匿名'), { met: null, body: '无日期' });
  assert.equal((await loadIndex(path.join(root, 'absent'))).size, 0);
  await writeFile(path.join(privateDir, 'contacts.json'), '\uFEFF' + JSON.stringify(rows));
  assert.equal((await loadIndex(privateDir)).size, 3);
}));

test('冲突/无效导入不覆盖旧数据，不改其他文件', () => withTemp(async (root) => {
  const source = path.join(root, 'source.json'), privateDir = path.join(root, 'private');
  const target = path.join(privateDir, 'contacts.json'), other = path.join(privateDir, 'keep.txt');
  await mkdir(privateDir);
  await writeJson(target, [{ aliases: ['旧名'], met: '2020-01-01', body: '旧正文' }]);
  await writeFile(other, '保留');
  const before = await readFile(target);
  const bad = [
    [{ aliases: ['旧名'], body: '新正文' }, { aliases: ['旧名'], body: '新正文' }],
    [{ aliases: ['新名', ' 新名 '], body: '新正文' }],
    [{ aliases: ['新名'], met: '2023-02-29', body: '新正文' }],
    [{ aliases: ['新名'], body: '新正文', extra: true }],
    [{ aliases: ['新名'], body: '  ' }],
  ];
  for (const rows of bad) {
    await writeJson(source, rows);
    await assert.rejects(importContacts(source, privateDir), (err) => safe(err, '旧名', '新名', '旧正文', '新正文'));
    assert.deepEqual(await readFile(target), before);
    assert.equal(await readFile(other, 'utf8'), '保留');
    assert.deepEqual((await readdir(privateDir)).sort(), ['contacts.json', 'keep.txt']);
  }
  await writeFile(source, '{"secret":"私密内容"');
  await assert.rejects(importContacts(source, privateDir), (err) => safe(err, 'secret', '私密内容'));
  await assert.rejects(importContacts(path.join(root, 'absent.json'), privateDir));
  assert.deepEqual(await readFile(target), before);
  const fresh = path.join(root, 'fresh');
  await writeJson(source, [{ aliases: ['A'], body: ' ' }]);
  await assert.rejects(importContacts(source, fresh));
  await assert.rejects(stat(fresh));
}));

test('loadIndex 拒绝损坏或不合规名单且不泄露内容', () => withTemp(async (root) => {
  const privateDir = path.join(root, 'private'), target = path.join(privateDir, 'contacts.json');
  await mkdir(privateDir);
  await writeFile(target, '{"name":"私密内容"');
  await assert.rejects(loadIndex(privateDir), (err) => safe(err, 'name', '私密内容'));
  await writeJson(target, [{ aliases: ['私密姓名'], met: 'bad', body: '私密正文' }]);
  await assert.rejects(loadIndex(privateDir), (err) => safe(err, '私密姓名', '私密正文'));
}));

test('CLI 仅输出数量或脱敏错误，写入项目根 private/', () => withTemp(async (root) => {
  const project = path.join(root, 'project'), source = path.join(root, 'in.json');
  await mkdir(path.join(project, 'tools'), { recursive: true });
  await cp(fileURLToPath(new URL('../tools/contacts.mjs', import.meta.url)), path.join(project, 'tools', 'contacts.mjs'));
  await writeJson(source, [{ aliases: ['甲'], body: '信' }], true);
  const run = () => spawnSync(process.execPath, ['tools/contacts.mjs', source], { cwd: project, encoding: 'utf8' });
  const ok = run();
  assert.equal(ok.status, 0, ok.stderr);
  assert.equal(ok.stdout, '1\n');
  assert.equal((await stat(path.join(project, 'private', 'contacts.json'))).isFile(), true);
  await writeJson(source, [{ aliases: ['甲'], body: '私密正文', met: 'bad' }]);
  const bad = run();
  assert.equal(bad.status, 1);
  assert.equal(bad.stdout, '');
  assert.ok(safe({ message: bad.stderr }, '甲', '私密正文'));
}));
