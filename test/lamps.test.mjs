import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {DatabaseSync} from 'node:sqlite'
import {createServer,TARGET_MS} from '../server.mjs'
import {cities} from '../public/cities.mjs'
import {surface} from '../public/surface.mjs'
import {lanterns} from '../public/lanterns.mjs'

async function setup(t){
  const dir=await mkdtemp(join(tmpdir(),'together-'))
  let server,base
  async function start(rehearsal=false){
    if(server)await new Promise(r=>server.close(r))
    server=createServer({privateDir:dir,rehearsal,now:()=>TARGET_MS-4000})
    await new Promise(r=>server.listen(0,'127.0.0.1',r))
    base='http://127.0.0.1:'+server.address().port+'/api/lights'
  }
  t.after(async()=>{
    await new Promise(r=>server.close(r))
    await rm(dir,{recursive:true,force:true})
  })
  await start()
  return {dir,start,read:async()=>await (await fetch(base)).json(),
    post:(body,origin=undefined)=>fetch(base,{method:'POST',headers:{'Content-Type':'application/json',...(origin?{origin}:{})},body:JSON.stringify(body)})}
}
const lamp={city:'成都',key:'a'.repeat(32),wish:'平安喜乐'}
test('点灯并发重试只写一次，重启保留，审核后显示，彩排隔离',async t=>{
  const {start,dir,read,post}=await setup(t)
  assert.equal((await read()).total,0)
  const results=await Promise.all([post(lamp),post(lamp)])
  const [first,other]=await Promise.all(results.map(r=>r.json()))
  assert.equal(first.event.id,other.event.id)
  assert.equal(first.event.wish,null)
  await post({...lamp,key:'b'.repeat(32)})
  await post({...lamp,key:'c'.repeat(32),city:'武汉'})
  const data=await read()
  assert.equal(data.total,3)
  assert.equal(data.places.length,2)
  assert.equal(data.places.find(p=>p.city==='成都').count,2)
  assert.deepEqual(Object.keys(data.events[0]).sort(),['city','id','lat','lon','wish'])
  await start(true)
  assert.equal((await read()).total,0)
  await post(lamp)
  const db=new DatabaseSync(join(dir,'lights.sqlite'))
  assert.equal(db.prepare('SELECT at FROM lamps').get().at,TARGET_MS-4000)
  db.prepare('UPDATE lamps SET approved=1 WHERE id=?').run(first.event.id)
  db.close()
  await start()
  const restored=await read()
  assert.equal(restored.total,3)
  assert.equal(restored.events.filter(e=>e.wish===lamp.wish).length,1)
})
test('拒绝额外定位、非目录城市、越界文本、控制符和跨源写入，并限流',async t=>{
  const {read,post}=await setup(t)
  assert.equal((await post(lamp,'https://example.org')).status,403)
  for(const bad of [{lon:0},{city:'未知'},{wish:'灯'.repeat(43)},{wish:'<img>'},{wish:'\0'},{key:'bad'}])
    assert.equal((await post({...lamp,...bad})).status,400)
  for(let i=0;i<2;i++)assert.equal((await post(lamp)).status,200)
  assert.equal((await post(lamp)).status,429)
  assert.equal((await read()).total,1)
  assert.equal(new Set(cities.map(p=>p.city)).size,cities.length)
})
test('光晕不穿透背面，五秒后清除，演出只点亮真实记录',async t=>{
  globalThis.matchMedia=()=>({matches:false})
  globalThis.devicePixelRatio=1
  const drawn=[]
  const ctx=new Proxy({createRadialGradient:x=>{drawn.push(x);return {addColorStop(){}}}},{get:(o,k)=>o[k]??(()=>{})})
  const draw=surface({getContext:()=>ctx})
  const point=cities[0],lens={beams:[{...point,start:0}],go(z){this.z=z},lat:0,lon:0}
  const options={lens,w:400,h:400,px:200,py:200,diameter:320,z:1,ms:2000,changed:true}
  draw({...options,view:{lon:point.lon-180,lat:-point.lat}})
  assert.equal(drawn.length,0)
  draw({...options,view:point})
  draw({...options,view:point,ms:5001})
  assert.deepEqual(drawn,[200])
  const elements={}
  const el=id=>elements[id]??={classList:{add(){},remove(){},toggle(){}},close(){},value:''}
  globalThis.document={getElementById:el,querySelector:()=>null,addEventListener(){}}
  t.mock.timers.enable({apis:['setInterval']})
  const lights=lanterns(async()=>({places:[point],events:[{...point,id:'one'}],total:1}),lens)
  lights.start()
  await Promise.resolve()
  const now=performance.now()
  lights.tick(now+6000)
  assert.equal(lens.beams[0].city,'成都')
  lights.tick(now+11500)
  assert.equal(lens.beams.length,0)
  lights.tick(now+60000)
  assert.equal(lens.beams.length,0)
  lights.celebrate(now+65000)
  lights.tick(now+74000)
  assert.equal(lens.z,1)
  assert.equal(lens.beams.length,1)
  assert.equal(lens.beams[0].steady,true)
  lights.tick(now+87000)
  assert.equal(lens.showing,false)
  assert.equal(lens.beams.length,0)
})
