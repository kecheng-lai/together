import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import defaultWorker, {createWorker} from '../cloudflare/worker.mjs'
import {applyMigrations,openD1,openTestDatabase} from '../tools/d1-test-harness.mjs'
import {TARGET_MS} from '../server.mjs'

const ORIGIN='https://example.org'
const LIGHTS=ORIGIN+'/api/lights'

function setup(t,{now}={}){
  const raw=new DatabaseSync(':memory:')
  applyMigrations(raw)
  let failing=false
  const allow={read:true,write:true}
  const keys={read:[],write:[]}
  const env={
    READS:{limit:async({key})=>{keys.read.push(key);return {success:allow.read}}},
    WRITES:{limit:async({key})=>{keys.write.push(key);return {success:allow.write}}},
    DB:openD1(raw,{failing:()=>failing})
  }
  const worker=createWorker(now?{now}:undefined)
  t.after(()=>raw.close())
  const send=(data,{origin=ORIGIN,headers={},rawBody}={})=>{
    const merged={...headers}
    if(origin!==null)merged.Origin=origin
    if(!('Content-Type' in merged))merged['Content-Type']='application/json'
    return worker.fetch(new Request(LIGHTS,{method:'POST',
      body:rawBody!==undefined?rawBody:data===undefined?undefined:JSON.stringify(data),headers:merged}),env)
  }
  const read=(headers={})=>worker.fetch(new Request(LIGHTS,{headers}),env)
  return {raw,env,worker,send,read,keys,allow,
    setFail:value=>{failing=value},
    time:(headers={})=>worker.fetch(new Request(ORIGIN+'/api/time',{headers}),env)}
}

const lamp={city:'纽埃',key:'0'.repeat(32),wish:'test-wish',activity:'test-activity'}

test('Cloudflare public edition: no identity/letter service, same unlock timestamp and safe headers',async()=>{
  const get=path=>defaultWorker.fetch(new Request(ORIGIN+'/api/'+path),{})
  const time=await get('time'),clock=await time.json()
  assert.equal(clock.target,TARGET_MS)
  assert.equal(time.headers.get('cache-control'),'no-store')
  assert.equal(time.headers.get('x-content-type-options'),'nosniff')
  assert.equal(time.headers.get('referrer-policy'),'no-referrer')
  for(const path of ['identify','letter','missing'])assert.equal((await get(path)).status,404)
  assert.equal((await defaultWorker.fetch(new Request(ORIGIN+'/api/time',{method:'POST',headers:{Origin:ORIGIN}}),{})).status,405)
})

test('D1 migration: primary key, unique constraints, covering indexes, revision triggers',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  const columns=raw.prepare("PRAGMA table_info('lamps')").all()
  assert.equal(columns.find(c=>c.name==='seq').pk,1)
  for(const name of ['id','nonce','city','lon','lat','at','wish','approved','activity','reviewed'])
    assert.ok(columns.some(c=>c.name===name),name)
  const indexes=raw.prepare("PRAGMA index_list('lamps')").all()
  const names=new Set(indexes.map(i=>i.name))
  for(const name of ['places','published','published_story'])assert.ok(names.has(name),name)
  const uniqueColumns=indexes.filter(i=>i.unique).flatMap(i=>
    raw.prepare("PRAGMA index_info('"+i.name+"')").all().map(c=>c.name))
  assert.ok(uniqueColumns.includes('id'))
  assert.ok(uniqueColumns.includes('nonce'))
  const triggers=raw.prepare("SELECT name FROM sqlite_master WHERE type='trigger'").all().map(r=>r.name).sort()
  assert.deepEqual(triggers,['lamps_feed_delete','lamps_feed_insert','lamps_feed_update'])
  const version=()=>raw.prepare('SELECT version FROM feed_meta WHERE id=1').get().version
  assert.equal(version(),1)
  raw.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity) VALUES(?,?,?,?,?,?,?,?)')
    .run('raw-id','a'.repeat(64),'成都',104.06,30.67,1,'','')
  assert.equal(version(),2)
  assert.throws(()=>raw.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity) VALUES(?,?,?,?,?,?,?,?)')
    .run('other-id','a'.repeat(64),'成都',104.06,30.67,1,'',''))
  assert.equal(version(),2)
  raw.prepare('UPDATE lamps SET approved=1 WHERE id=?').run('raw-id')
  assert.equal(version(),3)
  raw.prepare('DELETE FROM lamps WHERE id=?').run('raw-id')
  assert.equal(version(),4)
})

test('POST validates input, uses server coordinates/time, and rejects cross-origin or oversized requests',async t=>{
  const h=setup(t)
  for(const extra of [
    {lon:1},{lat:1},{approved:1},{at:0},{city:'未知'},{key:123},{key:'bad'},
    {key:'A'.repeat(32)},{wish:123},{wish:'灯'.repeat(43)},{wish:'<img>'},{wish:'\0'},
    {activity:17},{activity:'字'.repeat(43)},{activity:'a\nb'},{activity:'<b>'}
  ])assert.equal((await h.send({...lamp,...extra})).status,400,JSON.stringify(extra))
  assert.equal((await h.send({...lamp,wish:undefined})).status,400)
  assert.equal((await h.send(lamp,{headers:{'Content-Type':'text/plain'}})).status,415)
  assert.equal((await h.send(lamp,{headers:{'Content-Type':'application/json; charset=latin1'}})).status,415)
  assert.equal((await h.send(undefined,{rawBody:'{broken'})).status,400)
  assert.equal((await h.send(undefined,{rawBody:new Uint8Array([0xff])})).status,400)
  assert.equal((await h.send(undefined,{rawBody:''})).status,400)
  assert.equal((await h.send(lamp,{rawBody:JSON.stringify({...lamp,wish:'x'.repeat(5000)})})).status,413)
  assert.equal((await h.send(lamp,{origin:null})).status,403)
  assert.equal((await h.send(lamp,{origin:'https://other.example'})).status,403)
  assert.equal((await h.send(lamp,{headers:{'Sec-Fetch-Site':'cross-site'}})).status,403)
  assert.equal((await h.send(lamp,{headers:{'Sec-Fetch-Site':'same-site'}})).status,403)
  assert.equal((await h.read({Origin:'https://other.example'})).status,403)
  assert.equal((await h.read({Origin:ORIGIN})).status,200)
  assert.equal((await h.read({'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await h.read({'Sec-Fetch-Site':'same-site'})).status,403)
  assert.equal((await h.read({'Sec-Fetch-Site':'same-origin'})).status,200)
  const put=await h.worker.fetch(new Request(LIGHTS,{method:'PUT',headers:{Origin:ORIGIN}}),h.env)
  assert.equal(put.status,405)
  assert.equal(put.headers.get('allow'),'GET, POST')
  assert.equal((await h.time({'Sec-Fetch-Site':'same-origin'})).status,200)

  const first=await h.send(lamp),created=await first.json()
  assert.equal(first.status,200)
  assert.equal(created.repeated,false)
  assert.equal(created.event.city,'纽埃')
  assert.equal(created.event.lon,-169.92)
  assert.equal(created.event.wish,null)
  assert.deepEqual(Object.keys(created.event).sort(),['city','id','lat','lon','wish'])
  const again=await h.send(lamp),duplicate=await again.json()
  assert.equal(duplicate.repeated,true)
  assert.equal(duplicate.event.id,created.event.id)
  assert.equal((await h.send({...lamp,key:'f'.repeat(32)},{
    headers:{'Content-Type':'application/json; charset=utf-8'}})).status,200)
  const feed=await (await h.read()).json()
  assert.equal(feed.total,2)
  assert.equal(feed.places.length,1)
  assert.equal(feed.places[0].city,'纽埃')
  assert.equal(feed.places[0].count,2)
  const publicText=JSON.stringify(feed)
  assert.doesNotMatch(publicText,/test-wish|test-activity|nonce|0{32}/)
  assert.equal(h.raw.prepare('SELECT count(*) AS count FROM lamps').get().count,2)
})

test('寄语与生活片段独立审核：未通过不公开，通过后才展示，拒绝后消失',async t=>{
  const h=setup(t)
  const body={...lamp,wish:'未审寄语',activity:'未审片段'}
  const created=await (await h.send(body)).json()
  assert.equal(created.event.wish,null)
  assert.equal(JSON.stringify(created).includes(body.wish),false)
  let feed=await (await h.read()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events[0].wish,null)
  assert.deepEqual(feed.stories,[])
  assert.doesNotMatch(JSON.stringify(feed),/未审寄语|未审片段/)

  // Prime this isolate's cache before changing moderation directly in D1.
  h.raw.prepare('UPDATE lamps SET reviewed=1 WHERE id=?').run(created.event.id)
  feed=await (await h.read()).json()
  assert.equal(feed.events[0].wish,null)
  assert.deepEqual(feed.stories,[{id:created.event.id,city:'纽埃',activity:'未审片段',at:feed.stories[0].at}])
  assert.equal(feed.total,1)
  assert.doesNotMatch(JSON.stringify(feed),/未审寄语/)

  h.raw.prepare('UPDATE lamps SET approved=1 WHERE id=?').run(created.event.id)
  feed=await (await h.read()).json()
  assert.equal(feed.events[0].wish,'未审寄语')
  assert.equal(feed.stories[0].activity,'未审片段')

  h.raw.prepare("UPDATE lamps SET approved=-1,wish='' WHERE id=?").run(created.event.id)
  h.raw.prepare("UPDATE lamps SET reviewed=-1,activity='' WHERE id=?").run(created.event.id)
  feed=await (await h.read()).json()
  assert.equal(feed.events[0].wish,null)
  assert.deepEqual(feed.stories,[])
  assert.equal(feed.total,1)
})

test('rate limiting is per edge binding, fails closed, and never stores or returns IP addresses',async t=>{
  const h=setup(t)
  const ip='203.0.113.9'
  h.allow.write=false
  let response=await h.send(lamp,{headers:{'CF-Connecting-IP':ip}})
  assert.equal(response.status,429)
  assert.equal(response.headers.get('retry-after'),'60')
  assert.equal((await response.json()).error,'slow_down')
  assert.deepEqual(h.keys.write,[ip])
  assert.equal(h.raw.prepare('SELECT count(*) AS count FROM lamps').get().count,0)
  h.allow.write=true
  const created=await h.send(lamp,{headers:{'CF-Connecting-IP':ip}})
  assert.equal(created.status,200)
  h.allow.read=false
  response=await h.read({'CF-Connecting-IP':'203.0.113.10'})
  assert.equal(response.status,429)
  assert.ok(h.keys.read.includes('203.0.113.10'))
  h.allow.read=true
  assert.equal((await h.read()).status,200)
  assert.ok(h.keys.read.includes('local'))
  const columns=h.raw.prepare("PRAGMA table_info('lamps')").all().map(c=>c.name)
  assert.equal(columns.some(name=>/ip|address|email|name/i.test(name)),false)
  const feed=JSON.stringify(await (await h.read()).json())
  assert.equal(feed.includes(ip),false)
  h.env.READS=undefined
  assert.equal((await h.read()).status,503)
  h.env.READS={limit:async()=>{throw Error('binding unavailable')}}
  assert.equal((await h.read()).status,503)
})
