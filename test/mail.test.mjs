import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from '../server.mjs';
import { createWorker } from '../cloudflare/worker.mjs';
import { openD1, openTestDatabase } from '../tools/d1-test-harness.mjs';

const key = n => n.toString(16).padStart(32, '0');
const post = (n, parent = '', visibility = 'public') => ({
  action: 'send', key: key(n), text: '留言' + n, place: 'c:长沙', parent, visibility,
});

async function setup(t, mode) {
  let db, send, origin;
  if (mode === 'Node') {
    const dir = await mkdtemp(join(tmpdir(), 'together-mail-'));
    const server = createServer({ privateDir: dir });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    origin = 'http://127.0.0.1:' + server.address().port;
    send = request => fetch(request);
    await send(new Request(origin + '/api/mail'));
    db = new DatabaseSync(join(dir, 'lights.sqlite'));
    t.after(async () => {
      await new Promise(resolve => server.close(resolve));
      db.close();
      await rm(dir, { recursive: true, force: true });
    });
  } else {
    db = openTestDatabase();
    t.after(() => db.close());
    origin = 'https://example.org';
    const bucket = { limit: async () => ({ success: true }) };
    const worker = createWorker();
    send = request => worker.fetch(request, {
      DB: openD1(db), READS: bucket, WRITES: bucket,
      ASSETS: { fetch: async url => new Response(await readFile(new URL('../public' + new URL(url).pathname, import.meta.url))) },
    });
  }
  async function client() {
    const first = await send(new Request(origin + '/api/mail'));
    assert.equal(first.status, 200);
    const cookie = first.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly; SameSite=Strict/);
    if (mode === 'Worker') assert.match(cookie, /; Secure/);
    return async (body, query = '', code = 200, path = 'mail') => {
      const headers = { Cookie: cookie.split(';')[0], Origin: origin, 'Content-Type': 'application/json' };
      const response = await send(new Request(origin + '/api/' + path + '?' + query, {
        headers, method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
      }));
      const data = await response.json();
      assert.equal(response.status, code, JSON.stringify(data));
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.doesNotMatch(JSON.stringify(data), /"(author|nonce|recipient)"/);
      return data;
    };
  }
  return { db, a: await client(), b: await client(), outsider: await client() };
}

for (const mode of ['Node', 'Worker']) {
  test(mode + ' 私密回应仅双方可读，收件人独立标记已读，屏蔽冒领和删除越权', async t => {
    const { db, a, b, outsider } = await setup(t, mode);
    const root = { ...post(1), place: 'g10324591' };
    const { id } = await a(root);
    assert.equal((await a(root)).id, id);
    const thread = 'box=thread&id=' + id;
    assert.equal((await a()).total, 0);
    assert.match((await a(null, 'box=mine')).items[0].label, /双江口村/);
    await b(post(2,id), '', 404);
    db.exec('UPDATE messages SET approved=1');
    const secret = { ...post(2,id,'private'), text: '仅双方可见', place: 'a120' };
    const response = await b(secret);
    assert.equal((await b(null,'box=sent')).items[0].approved, 0);
    assert.equal((await a()).unread, 0);
    assert.deepEqual((await a(null,thread)).items, []);
    await b({ ...post(3,id), place: '' });
    db.exec('UPDATE messages SET approved=1');
    assert.equal((await a()).total, 1);
    assert.equal((await a()).unread, 2);
    assert.equal((await b()).unread, 0);
    assert.equal((await b(null,thread)).items.length, 2);
    const publicView = await outsider(null,thread);
    assert.equal(publicView.root.replies, 1);
    assert.equal(publicView.items.length, 1);
    assert.equal(publicView.items[0].body, '留言3');
    for (const box of ['', 'box=mine', 'box=sent', 'box=received', thread]) {
      assert.doesNotMatch(JSON.stringify(await outsider(null,box)), /仅双方可见/);
    }
    await outsider({ action:'read', id:response.id });
    await outsider({ action:'delete', id:response.id });
    assert.equal((await a()).unread, 2);
    await a({ action:'read', id:response.id });
    assert.equal((await a()).unread, 1);
    assert.equal((await a(null,'box=received')).items.find(r => r.private).body, secret.text);
    await a({ action:'report', id:response.id });
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM mail_reports').get().n, 1);
    await b({ action:'delete', id:response.id });
    assert.equal((await a(null,thread)).items.length, 1);
    await a({ action:'delete', id });
    await b(null,thread,404);
    assert.equal((await a()).unread, 0);
  });
  test(mode + ' 城市寄语与生活片段独立关联，拒绝伪造归属、虚构父帖与精确定位', async t => {
    const { db, a, b } = await setup(t, mode);
    const {event} = await a({ city:'成都', key:key(1), wish:'寄语', activity:'片段' },'',200,'lights');
    assert.equal((await a(null,'box=mine')).items.length, 2);
    db.exec('UPDATE lamps SET approved=1');
    assert.equal((await b()).total, 1);
    const id = 'w:' + event.id;
    await b(post(2, id, 'private'));
    await b(post(3, 's:' + event.id),'',404);
    await b(post(4, 'fake'),'',404);
    await b(post(5,'','private'),'',400);
    for (const extra of [{author:'x'},{lon:120},{place:'a999999'},{text:' '},{text:'<b>'},{text:'长'.repeat(81)}])
      await b({...post(6),...extra},'',400);
    await a({action:'delete',id});
    assert.equal((await b()).total, 0);
    assert.equal((await b(null,'',200,'lights')).events[0].wish, null);
  });
}

test('飘字容量只按真人原帖数量增长，窄屏限量并避开已有文字', async () => {
  const { postCapacity,postSlot } = await import('../public/sky-posts.mjs');
  assert.deepEqual([0,1,10,30,70,150,600,2000].map(n => postCapacity(n,390)),[0,1,2,3,4,5,6,8]);
  assert.deepEqual([0,1,10,30,70,150,600,2000].map(n => postCapacity(n,1200)),[0,1,3,5,7,10,14,20]);
  const first = postSlot(195,410,390,820,210,90,[]);
  const second = postSlot(195,410,390,820,210,90,[first]);
  assert.ok(first.bottom < second.top);
  assert.equal(postSlot(195,410,390,820,210,90,[{left:0,top:0,right:390,bottom:820}]),undefined);
});
