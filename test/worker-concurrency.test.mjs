import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createWorker} from '../cloudflare/worker.mjs'
import {openD1,openTestDatabase} from '../tools/d1-test-harness.mjs'

const ORIGIN='https://example.org'
const LIGHTS=ORIGIN+'/api/lights'

function envFor(raw,{failing=()=>false}={}){
  const allow=()=>({success:true})
  return {
    READS:{limit:allow},
    WRITES:{limit:allow},
    DB:openD1(raw,{failing})
  }
}
function client(worker,env){
  const post=(data,headers={})=>worker.fetch(new Request(LIGHTS,{
    method:'POST',body:JSON.stringify(data),headers:{Origin:ORIGIN,'Content-Type':'application/json',...headers}
  }),env)
  const read=(headers={})=>worker.fetch(new Request(LIGHTS,{headers}),env)
  return {post,read}
}
const key=i=>i.toString(16).padStart(32,'0')

test('A 点灯后 B 与刷新后的新 Worker 都能读取；A 关闭、连接重开后记录仍持久化',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'together-d1-'))
  const path=join(dir,'lights.sqlite')
  t.after(()=>rm(dir,{recursive:true,force:true}))
  let raw=openTestDatabase(path)
  t.after(()=>{try{raw.close()}catch{}})
  let env=envFor(raw)
  // A and B are separate browser-like callers; neither carries server state.
  const a=client(createWorker(),env)
  const b=client(createWorker(),env)
  const body={city:'成都',key:'1'.repeat(32),wish:'A 在成都点的灯',activity:'A 的生活片段'}
  const posted=await a.post(body,{'CF-Connecting-IP':'198.51.100.10'})
  assert.equal(posted.status,200)
  const saved=await posted.json()
  assert.equal(saved.repeated,false)
  assert.equal(saved.event.city,'成都')
  // A is gone from this point on. B still reads the shared D1 source.
  let feed=await (await b.read({'CF-Connecting-IP':'203.0.113.20'})).json()
  assert.equal(feed.total,1)
  assert.equal(feed.places[0].city,'成都')
  assert.equal(feed.events[0].id,saved.event.id)
  assert.equal(JSON.stringify(feed).includes('203.0.113.20'),false)
  assert.equal(JSON.stringify(feed).includes('198.51.100.10'),false)
  // Page refresh: a new Worker isolate reads a fresh snapshot from the same DB.
  const refreshed=client(createWorker(),env)
  feed=await (await refreshed.read()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events[0].id,saved.event.id)
  assert.equal((await b.read()).status,200)
  // Close the connection completely and reopen the file: the lamp remains.
  raw.close()
  raw=openTestDatabase(path)
  env=envFor(raw)
  const reopened=client(createWorker(),env)
  feed=await (await reopened.read()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events[0].id,saved.event.id)
  assert.equal(feed.places[0].count,1)
})

test('100 个不同请求键、5 个城市并发提交：无丢失、无重号、统计与历史抽样一致',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  const env=envFor(raw)
  const c=client(createWorker(),env)
  const places=['成都','北京','上海','伦敦','纽约']
  const bodies=Array.from({length:100},(_,i)=>({
    city:places[i%places.length],key:key(i),
    wish:'wish-'+i,activity:'activity-'+i
  }))
  const responses=await Promise.all(bodies.map(body=>c.post(body)))
  assert.ok(responses.every(response=>response.status===200))
  const results=await Promise.all(responses.map(response=>response.json()))
  assert.ok(results.every(result=>result.repeated===false))
  assert.equal(new Set(results.map(result=>result.event.id)).size,100)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,100)

  const feed=await (await c.read()).json()
  assert.equal(feed.total,100)
  assert.equal(feed.places.length,5)
  assert.deepEqual(
    Object.fromEntries(feed.places.map(place=>[place.city,place.count])),
    Object.fromEntries(places.map(city=>[city,20]))
  )
  assert.equal(feed.places.reduce((sum,place)=>sum+place.count,0),feed.total)

  // 20 newest plus a 12-row sample strictly older than those 20.
  assert.equal(feed.events.length,32)
  assert.equal(new Set(feed.events.map(event=>event.id)).size,32)
  const seq=new Map(raw.prepare('SELECT id,seq FROM lamps').all().map(row=>[row.id,row.seq]))
  const recent=feed.events.slice(0,20).map(event=>seq.get(event.id))
  const older=feed.events.slice(20).map(event=>seq.get(event.id))
  assert.ok(recent.every(value=>value!==undefined))
  assert.ok(older.every(value=>value!==undefined))
  assert.ok(Math.max(...older)<Math.min(...recent))
  assert.deepEqual([...older].sort((a,b)=>a-b),older)
  assert.deepEqual(Object.keys(feed.events[0]).sort(),['city','id','lat','lon','wish'])
  assert.equal(JSON.stringify(feed).includes('nonce'),false)
  assert.ok(feed.events.every(event=>event.wish===null))
  // Stored text is intact even though moderation keeps it out of the feed.
  const row=raw.prepare('SELECT wish,activity,approved,reviewed FROM lamps WHERE id=?')
    .get(results[0].event.id)
  assert.equal(row.wish,'wish-0')
  assert.equal(row.activity,'activity-0')
  assert.equal(row.approved,0)
  assert.equal(row.reviewed,0)
})

test('同一请求键并发提交 100 次：只产生一条记录，1 次 repeated=false，99 次 repeated=true',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  const env=envFor(raw)
  const c=client(createWorker(),env)
  const body={city:'成都',key:'a'.repeat(32),wish:'并发重试',activity:'同一次提交'}
  const responses=await Promise.all(Array.from({length:100},()=>c.post(body)))
  assert.ok(responses.every(response=>response.status===200))
  const results=await Promise.all(responses.map(response=>response.json()))
  assert.equal(results.filter(result=>result.repeated===false).length,1)
  assert.equal(results.filter(result=>result.repeated===true).length,99)
  assert.equal(new Set(results.map(result=>result.event.id)).size,1)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
  assert.equal(raw.prepare('SELECT version FROM feed_meta WHERE id=1').get().version,2)
  const feed=await (await c.read()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events.length,1)
  // The same key with edited text still refers to the original record.
  const changed=await (await c.post({...body,wish:'changed'})).json()
  assert.equal(changed.repeated,true)
  assert.equal(changed.event.id,results[0].event.id)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
})

test('多 Worker 实例缓存：其他实例写入或直接审核后，下一次读取立即看到新版本',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  const env=envFor(raw)
  let clock=1_800_000_000_000
  const now=()=>clock
  const a=client(createWorker({now}),env)
  const b=client(createWorker({now}),env)
  let feed=await (await b.read()).json()
  assert.equal(feed.total,0)
  // B has a cached empty snapshot. A writes through another Worker instance.
  const saved=await (await a.post({city:'巴黎',key:'b'.repeat(32),wish:'来自 A 的灯'})).json()
  feed=await (await b.read()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events[0].id,saved.event.id)
  assert.equal(feed.events[0].wish,null)
  // Clock has not advanced at all, so this is revision invalidation, not TTL.
  assert.equal(clock,1_800_000_000_000)
  assert.equal((await (await a.read()).json()).total,1)
  // Moderation done directly in D1 bumps the same revision via trigger.
  raw.prepare('UPDATE lamps SET approved=1 WHERE id=?').run(saved.event.id)
  feed=await (await b.read()).json()
  assert.equal(feed.events[0].wish,'来自 A 的灯')
  assert.equal(feed.total,1)
  // B writes too, and A's cache sees the new city on its next read.
  await a.read()
  const second=await (await b.post({city:'悉尼',key:'c'.repeat(32),wish:'来自 B 的灯'})).json()
  feed=await (await a.read()).json()
  assert.equal(feed.total,2)
  assert.ok(feed.events.some(event=>event.id===second.event.id))
  assert.deepEqual(feed.places.map(place=>place.city).sort(),['巴黎','悉尼'])
})

test('D1 读取或写入故障：安全返回 503，已缓存的最后快照只读降级且不会写入测试数据',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  let failing=false
  const env=envFor(raw,{failing:()=>failing})
  let clock=1_800_000_000_000
  const worker=createWorker({now:()=>clock})
  const c=client(worker,env)
  const initial=await (await c.read()).json()
  assert.equal(initial.total,0)
  failing=true
  clock+=1000
  const degraded=await c.read()
  assert.equal(degraded.status,200)
  assert.deepEqual(await degraded.json(),initial)
  // After the bounded stale window even the cached snapshot is withheld.
  clock+=60_000
  const expired=await c.read()
  assert.equal(expired.status,503)
  assert.deepEqual(await expired.json(),{error:'unavailable'})
  // A write cannot degrade to success while D1 is unavailable.
  const lost=await c.post({city:'成都',key:'d'.repeat(32),wish:'不会写入'})
  assert.equal(lost.status,503)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,0)
  failing=false
  const saved=await c.post({city:'成都',key:'d'.repeat(32),wish:'恢复后写入'})
  assert.equal(saved.status,200)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
  failing=true
  const failedWrite=await c.post({city:'成都',key:'e'.repeat(32),wish:'故障'})
  assert.equal(failedWrite.status,503)
  // The successful write cleared the old cache, so an immediate outage has no
  // verified snapshot to serve and fails closed instead of inventing counts.
  const noSnapshot=await c.read()
  assert.equal(noSnapshot.status,503)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
  failing=false
  const recovered=await (await c.read()).json()
  assert.equal(recovered.total,1)
  assert.equal(recovered.events[0].city,'成都')
})
