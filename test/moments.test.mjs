import test from 'node:test'
import assert from 'node:assert/strict'
import {chooseMoment,localTime,imagine,scenes} from '../public/moments.mjs'
import {cities} from '../public/cities.mjs'
import {projectPoint} from '../public/camera.mjs'
const t=Date.parse('2026-12-30T06:12:00+08:00')
test('当地时钟按浏览时间计算，覆盖跨日、夏令时、半小时时区和所有点灯城市',()=>{
  for(const {city} of cities)assert.ok(localTime(city,t),city)
  for(const [city,clock] of Object.entries({东京:'07:12',成都:'06:12',伦敦:'22:12',圣保罗:'19:12',新德里:'03:42'}))
    assert.equal(localTime(city,t).clock,clock)
  assert.equal(localTime('伦敦',t).date,'2026.12.29')
  assert.equal(localTime('伦敦',Date.parse('2026-06-30T22:12Z')).clock,'23:12')
  assert.equal(localTime('悉尼',t).clock,'09:12')
})
test('生活片段跟随时段、季节和新年日期，创作与投稿分开',()=>{
  for(const city of Object.keys(scenes))for(let h=0;h<24;h++)assert.ok(imagine(localTime(city,t+h*3600000)))
  assert.match(imagine(localTime('东京',t)),/便利店/)
  assert.match(imagine(localTime('成都',t)),/宿舍/)
  assert.match(imagine(localTime('东京',Date.parse('2026-12-31T14:30Z'))),/跨年/)
  assert.match(imagine(localTime('悉尼',t+3600000)),/沙/)
  assert.doesNotMatch(imagine(localTime('悉尼',Date.parse('2026-07-03T01:30Z'))),/沙/)
})
test('只选正面城市，已审片段优先并保留投稿时间，回拨、过期和冷却时排除',()=>{
  const a=localTime('成都',t),b={lon:a.lon-180,lat:-a.lat}
  const post={city:'成都',id:'a',activity:'散步',at:t-60000}
  assert.equal(chooseMoment(t,a,[post]).clock,'06:11')
  assert.equal(chooseMoment(t,a,[post]).id,'a')
  assert.equal(chooseMoment(t,b,[post])?.id,undefined)
  assert.equal(chooseMoment(t-90000,a,[post]).id,undefined)
  assert.equal(chooseMoment(t+86400000,a,[post]).id,undefined)
  assert.equal(chooseMoment(t,a,[post],new Set(['a'])).id,undefined)
  for(let lon=-180;lon<180;lon+=10)for(const lat of [-89,-30,0,45,89]){
    const view={lon,lat,roll:22}
    const item=chooseMoment(t,view)
    assert.ok(item&&projectPoint(item,view).z>=.15)
  }
})
test('从远景推进近景时即使卡顿也不重复上条内容，回拨后重选',async tcase=>{
  const {life}=await import('../public/life.mjs')
  const el={style:{},classList:{add(){},remove(){},contains(){return false}},
    querySelector:()=>({}),getBoundingClientRect:()=>({width:0,top:730,bottom:100})}
  const box={...el,getBoundingClientRect:()=>({width:320,height:60})}
  const handlers={}
  globalThis.document={getElementById:id=>id==='moment'?box:id==='update'?{hidden:true}:el,
    querySelector:()=>el,addEventListener(){}}
  globalThis.addEventListener=(name,fn)=>handlers[name]=fn
  globalThis.matchMedia=()=>({matches:false})
  tcase.after(()=>{for(const key of ['document','matchMedia','addEventListener'])delete globalThis[key]})
  const lens={live:true,revision:0,beams:[]}
  const draw=life(lens)
  const frame={w:360,h:800,px:180,py:400,diameter:280,z:0,view:{lat:25,lon:95}}
  const step=(ms,dt=ms)=>draw({...frame,ms,t:t+dt})
  step(0)
  step(2600)
  const first=lens.moment
  assert.ok(first)
  handlers.pointerdown()
  assert.equal(lens.moment,null)
  frame.z=1
  lens.revision++
  step(2700,3300)
  step(5800)
  assert.ok(lens.moment)
  assert.notEqual(lens.moment.city,first.city)
  lens.live=false
  step(5900,-3600000)
  assert.ok(box.hidden)
  step(8800,-3597100)
  assert.equal(lens.moment.clock,localTime(lens.moment.city,t-3597100).clock)
})
