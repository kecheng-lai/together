import test from 'node:test'
import assert from 'node:assert/strict'
import {Timeline} from '../public/time.mjs'
import {cameraControls,wrap,sidereal,observer} from '../public/camera.mjs'
import {cityLabels,nearestMarker} from '../public/city-labels.mjs'
import {timelineInput} from '../public/timeline-input.mjs'
import {chronicle} from '../public/museum/route.mjs'
import {instants} from '../public/museum/events.mjs'
import {exhibits} from '../public/museum/collection.mjs'
import {day} from '../public/logbook.mjs'

const now=Date.UTC(2026,11,31,4,40)
const index=id=>exhibits.findIndex(e=>e.id===id)
const sputnik=index('sputnik'),go=index('go')
test('interpolate both ways, accelerate then coast to the exact second and restore the dial',()=>{
  const line=new Timeline(instants[0])
  for(const [start,end] of [[now,instants[sputnik]],[instants[sputnik],instants[go]]]){
    line.seek(start,now).glideTo(end,now,0)
    const samples=[0]
    let wide=0
    for(let ms=16;line.gliding&&ms<=3020;ms+=16){
      line.tick(now,ms,false)
      wide=Math.max(wide,line.displaySpan(day))
      const fraction=(line.read(now)-start)/(end-start)
      assert.ok(fraction>=samples.at(-1)&&fraction<=1)
      samples.push(fraction)
    }
    const mid=Math.floor(samples.length/2)
    assert.ok(samples.length>90&&wide>10*365*day)
    assert.ok(samples[mid]-samples[mid-1]>10*Math.max(samples[1],1-samples.at(-2)))
    assert.equal(line.displaySpan(day),day)
    assert.equal(line.read(now),end)
    assert.equal(line.gliding,false)
    assert.equal(line.coasting,false)
  }
  line.glideTo(instants[0],now,0,true)
  assert.equal(line.read(now),instants[0])
  assert.ok(!line.gliding)
})

function theatre(t){
  const events={},dom={}
  function el(id){
    const children=[{style:{}},{style:{}},{style:{}}]
    return {id,children,firstChild:children[0],lastChild:children[2],firstElementChild:children[0],hidden:true,style:{setProperty(){}},classList:{toggle(){},remove(){},add(){}},
      setAttribute(){},append(){},addEventListener(){},clientWidth:320,
      getBoundingClientRect(){return {left:20,width:320}},lastElementChild:{},
      closest(q){return q.split(',').includes('#'+id)},matches(){return false}}
  }
  const $=id=>dom[id]??=el(id)
  globalThis.innerWidth=360
  globalThis.innerHeight=640
  globalThis.document={getElementById:$,createElement:el,addEventListener(){}}
  globalThis.addEventListener=(type,fn)=>(events[type]??=[]).push(fn)
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{for(const k of ['document','innerWidth','innerHeight','matchMedia','addEventListener'])delete globalThis[k]})
  const line=new Timeline(instants[0])
  const lens=cameraControls(()=>true,()=>input.cancelDrag())
  Object.assign(lens,{now,z:1,lon:wrap(123.49+sidereal(now)),lat:40.85,roll:0,guides:{event(){}},
    story:{locked:()=>false,canVisit:()=>true,moved(){},readTick:(i,browse)=>{input.endDrag();lens.archive.visit(i,browse)}}})
  const labels=cityLabels(lens)
  lens.archive=chronicle(lens,line,()=>input.span)
  // Exercise free navigation through previously completed scenes.
  for(const e of exhibits){lens.archive.opened.add(e.date);lens.archive.seen.add(e.date)}
  const input=timelineInput({line,lens,now:()=>now,entered:()=>true,ready:()=>true,blocked:()=>false,clearToast(){}})
  let ms=1000
  t.mock.method(performance,'now',()=>ms)
  function step(frames){
    for(let i=0;i<frames;i++){
      ms+=16
      if(!input.dragging)line.tick(now,ms,!input.busy&&!lens.archive.active)
      input.settle(ms)
      const time=line.read(now)
      lens.tick(ms,time)
      lens.archive.tick(time)
      labels.tick(ms,time)
    }
  }
  function pointer(type,id,x,y=300,pointerId=1){
    const e={type,pointerId,pointerType:'touch',button:0,target:$(id),clientX:x,clientY:y}
    $(id)['on'+type]?.(e)
    events[type]?.forEach(fn=>fn(e))
  }
  function wheel(id,x,y,deltaY=-100){
    const event={target:$(id),clientX:x,clientY:y,deltaX:0,deltaY,deltaMode:0,preventDefault(){}}
    events.wheel.forEach(fn=>fn(event))
  }
  return {line,lens,labels,input,pointer,step,wheel,$}
}

test('Seoul and Baikonur remain draggable from the globe, marker and city labels',t=>{
  const {line,lens,step,pointer}=theatre(t)
  for(const [i,id] of [[go,'flight'],[sputnik,'landmark'],[go,'labels']]){
    lens.story.readTick(i)
    let lon=wrap(lens.lon-sidereal(line.read(now)))
    for(let f=0;f<192;f++){
      step(1)
      const next=wrap(lens.lon-sidereal(line.read(now)))
      assert.ok(Math.abs(wrap(next-lon))<4,'avoid wrap jumps')
      lon=next
    }
    assert.equal(line.read(now),instants[i])
    assert.ok(lens.focus.archive)
    const start=lens.lon
    pointer('pointerdown',id,180)
    pointer('pointermove',id,178)
    assert.ok(lens.archive.active)
    pointer('pointermove',id,125)
    pointer('pointerup',id,125)
    step(2)
    assert.ok(!lens.focus&&!lens.archive.selected)
    assert.ok(Math.abs(wrap(lens.lon-start))>10)
  }
})

test('swipe again while moving, then interrupt from the map or the ruler',t=>{
  const {line,lens,step,pointer,$}=theatre(t)
  lens.story.readTick(go)
  step(28)
  const midway=line.read(now)
  assert.ok(midway<now&&midway>instants[go])
  pointer('pointerdown','historyNav',180)
  pointer('pointerup','historyNav',224)
  assert.equal(lens.archive.index,go-1)
  assert.equal(line.read(now),midway)
  $('later').onclick()
  assert.equal(lens.archive.index,go)
  step(22)
  const time=line.read(now)
  pointer('pointerdown','flight',180)
  pointer('pointermove','flight',125)
  pointer('pointerup','flight',125)
  step(170)
  assert.ok(!lens.archive.active&&!line.gliding&&Math.abs(line.read(now)-time)<5000)
  lens.story.readTick(sputnik)
  step(40)
  const stop=line.read(now)
  pointer('pointerdown','ruler',180)
  assert.equal(line.read(now),stop)
  assert.ok(!line.gliding)
  pointer('pointermove','ruler',155)
  pointer('pointerup','ruler',155)
  assert.ok(line.read(now)>stop)
  $('home').onclick()
  assert.ok(line.gliding)
  step(192)
  assert.equal(line.read(now),now)
  assert.ok(line.live)
})

test('a short ruler drag away from the selected event does not snap back',t=>{
  const {line,lens,step,pointer}=theatre(t)
  lens.story.readTick(go)
  step(192)
  pointer('pointerdown','ruler',180)
  pointer('pointermove','ruler',187)
  pointer('pointerup','ruler',187)
  step(1)
  assert.ok(line.read(now)<instants[go])
  assert.ok(!line.gliding&&!lens.archive.active)
})

test('date picker glides at globe distance and accepts manual takeover',t=>{
  const {line,step,pointer,$}=theatre(t)
  $('picker').onchange({target:{value:'1957-10-04',blur(){}}})
  step(60)
  assert.ok(line.gliding&&line.read(now)<now)
  const midway=line.read(now)
  pointer('pointerdown','ruler',180)
  assert.equal(line.passage,null)
  assert.equal(line.read(now),midway)
  pointer('pointerup','ruler',180)
})

test('home uses the event glide, preserves the beacon origin and rejoins the moving clock',t=>{
  const {line,lens,step,$}=theatre(t)
  lens.story.readTick(sputnik)
  step(192)
  $('home').onclick()
  assert.equal(line.passage.anchor.id,'sputnik')
  assert.ok(!lens.archive.selected&&!lens.focus)
  step(80)
  assert.ok(line.read(now)>instants[sputnik]&&line.read(now)<now)
  for(let i=1;i<=120;i++)line.tick(now+i*16,performance.now()+i*16)
  assert.equal(line.live,true)
  assert.equal(line.read(now+6000),now+6000)
  line.seek(instants[go],now).glideHome(now,0,true)
  assert.ok(!line.gliding&&line.live)
})

test('wheel in the expanded history band never descends or opens even with a moving footer',t=>{
  const {lens,step,wheel,$}=theatre(t)
  lens.z=0
  const nav=$('historyNav')
  nav.getBoundingClientRect=()=>({width:280,left:40,right:320,top:470,bottom:510})
  wheel('flight',180,450)
  let index=lens.archive.index
  assert.ok(index>=1&&lens.archive.preview)
  step(10)
  nav.getBoundingClientRect=()=>({width:280,left:40,right:320,top:530,bottom:570})
  wheel('flight',180,450)
  assert.equal(lens.archive.index,index-1)
  step(200)
  assert.equal(lens.z,0)
  wheel('historyNav',180,545)
  assert.equal(lens.archive.index,index-2)
  wheel('historyNav',180,545,100)
  assert.equal(lens.archive.index,index-1)
  assert.ok(!$('museum').open)
  assert.equal(lens.z,0)
})

test('hold accelerates both ways, keeps sunlight bounded and stops at the needle on release',t=>{
  const {line,input,pointer,step}=theatre(t)
  for(const sign of [-1,1]){
    line.seek(instants[go],now)
    const x=sign<0?34:320
    pointer('pointerdown','ruler',x)
    step(18)
    assert.equal(line.read(now),instants[go])
    pointer('pointermove','ruler',x+1)
    step(6)
    let last=line.read(now),sky=input.passage.from,rate=0
    for(let i=0;i<7;i++){
      step(60)
      const delta=(line.read(now)-last)*sign
      assert.ok(delta>rate)
      assert.ok(Math.abs(input.passage.from-sky)<=3600000)
      rate=delta;last=line.read(now);sky=input.passage.from
    }
    const wide=input.displaySpan
    assert.ok(wide>input.span*10)
    pointer('pointerup','ruler',x)
    assert.equal(input.displaySpan,wide)
    assert.equal(line.passage.from,sky)
    step(60)
    assert.equal(line.read(now),last)
    step(15)
    assert.ok(!line.gliding&&!line.coasting)
    assert.equal(input.displaySpan,input.span)
  }
})
test('edge drag cancels the hold and forward pressure cannot exceed live',t=>{
  const {line,input,step,pointer}=theatre(t)
  pointer('pointerdown','ruler',40)
  pointer('pointermove','ruler',90)
  step(26)
  assert.ok(!input.passage)
  pointer('pointerup','ruler',90)
  line.seek(now-120000,now)
  pointer('pointerdown','ruler',324)
  step(45)
  assert.equal(line.read(now),now)
  pointer('pointerup','ruler',324)
  step(80)
  assert.ok(line.live&&!line.overshoot)
})

test('closest actual visible marker wins regardless of colour, excluding offscreen points',()=>{
  const points=[{x:12,y:50,id:'blue'},{x:28,y:50,id:'gold'},{x:-1,y:50,id:'outside'}]
  for(const [x,id] of [[0,'blue'],[19,'blue'],[21,'gold'],[200,'gold']]){
    assert.equal(nearestMarker(points,x,57,360,640).id,id)
  }
})
test('scroll over the globe approaches the projected city nearest the screen centre, not the pointer or Chengdu',t=>{
  const {lens,step,labels,wheel}=theatre(t)
  const view={lon:139.7,lat:35.68,roll:0}
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:300})
  // The pointer sits in a far corner; the screen centre still chooses Tokyo.
  wheel('flight',8,630)
  assert.equal(lens.focus.p.city,'东京')
  assert.ok(lens.focus.regional)
  step(125)
  assert.ok(labels.scale>3)
  assert.equal(lens.z,1)
  wheel('flight',350,30,100)
  step(60)
  assert.equal(labels.scale,1)
  assert.ok(!lens.focus)
})

test('blue beacon wheel uses the projected position nearest the screen centre, then freezes once per wheel burst',t=>{
  const {lens,step,labels,wheel}=theatre(t)
  lens.archive.seen.delete(exhibits[go].date)
  const view={...exhibits[go],roll:0}
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:320})
  wheel('flight',20,600)
  assert.equal(lens.archive.index,go)
  step(3)
  wheel('flight',40,200)
  assert.equal(lens.archive.index,go)
  step(192)
  assert.equal(lens.focus.p.id,'go')
  assert.ok(lens.archive.active&&!lens.archive.open)
})
test('ruler release and blur both stop acceleration without a snap to a nearby marker',t=>{
  const {line,input,step,pointer}=theatre(t)
  pointer('pointerdown','ruler',40)
  step(52)
  assert.ok(input.passage)
  pointer('blur','ruler',40)
  const stopped=line.read(now)
  step(10)
  assert.ok(!input.dragging&&!input.passage&&!line.coasting)
  assert.ok(Math.abs(line.read(now)-stopped)<200)
})

test('moving the pointer away from a history wheel burst hands control to the orbit camera',t=>{
  const {lens,step,wheel,line}=theatre(t)
  lens.z=0
  wheel('historyNav',180,480)
  step(8)
  assert.ok(line.gliding&&lens.archive.preview)
  wheel('flight',180,250)
  step(10)
  assert.ok(!line.gliding&&!lens.archive.active)
  assert.ok(lens.z>0&&lens.z<1)
})
test('leaving Chengdu keeps the city aim until the globe is reached, then releases it',t=>{
  const {lens,step,labels,wheel}=theatre(t)
  lens.available=2
  const view={lon:104.06,lat:30.67,roll:0}
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:320})
  wheel('flight',8,630)
  step(330)
  assert.equal(lens.z,2)
  lens.go(1)
  step(40)
  assert.ok(lens.z>1.32&&lens.z<2)
  const mid=observer(now,{lon:0,lat:0,roll:0},lens)
  assert.ok(Math.abs(wrap(mid.lon-104.06))<1e-6)
  assert.ok(Math.abs(mid.lat-30.67)<1e-6)
  step(330)
  assert.equal(lens.z,1)
  assert.equal(lens.cityAim,false)
  const back=observer(now,{lon:0,lat:0,roll:0},lens)
  assert.ok(Math.abs(wrap(back.lon-123.49))<1e-6)
})

test('the Chengdu dot still owns its existing descent when it is nearest the screen centre',t=>{
  const {lens,labels,wheel,step}=theatre(t)
  lens.available=2
  const view={lon:104.06,lat:30.67,roll:0}
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:320})
  wheel('flight',8,630)
  assert.equal(lens.cityAim,true)
  step(330)
  assert.equal(lens.z,2)
})

test('wheel over open ocean only magnifies the screen-centre spot instead of choosing Chengdu',t=>{
  const {lens,step,labels,wheel}=theatre(t)
  lens.available=2
  const view={lon:-150,lat:0,roll:0}
  lens.lon=wrap(view.lon+sidereal(now));lens.lat=view.lat
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:300})
  assert.equal(lens.pickMarker(),false)
  lens.go(1)
  step(130)
  assert.equal(lens.z,1)
  for(let i=0;i<8;i++){wheel('flight',20,610);step(12)}
  step(180)
  assert.ok(!lens.focus&&!lens.archive.active&&!lens.cityAim)
  assert.ok(lens.z>1.1&&lens.z<=1.24+1e-9)
  const after=observer(now,{lon:0,lat:0,roll:0},lens)
  assert.ok(Math.abs(wrap(after.lon-view.lon))<1e-6)
  assert.ok(Math.abs(after.lat-view.lat)<1e-6)
})

test('pinch-in moves toward the visible dot nearest the screen centre, not the fingers or Chengdu',t=>{
  const {lens,step,labels,pointer}=theatre(t)
  lens.available=2
  const view={lon:139.7,lat:35.68,roll:0}
  lens.lon=wrap(view.lon+sidereal(now));lens.lat=view.lat
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:300})
  lens.go(1)
  step(130)
  assert.equal(lens.z,1)
  // Both fingertips are in the lower-left corner, far from the central dot.
  pointer('pointerdown','flight',30,610,1)
  pointer('pointerdown','flight',50,610,2)
  pointer('pointermove','flight',20,610,1)
  assert.equal(lens.focus?.p.city,'东京')
  assert.ok(lens.focus.regional)
  pointer('pointerup','flight',20,610,1)
  pointer('pointerup','flight',50,610,2)
  step(125)
  assert.ok(labels.scale>3)
})

test('pinch-in over open ocean only magnifies the screen-centre spot instead of choosing Chengdu',t=>{
  const {lens,step,labels,pointer}=theatre(t)
  lens.available=2
  const view={lon:-150,lat:0,roll:0}
  lens.lon=wrap(view.lon+sidereal(now));lens.lat=view.lat
  labels.draw({changed:true,z:1,w:360,h:640,t:now,view,px:180,py:320,diameter:300})
  lens.go(1)
  step(130)
  assert.equal(lens.z,1)
  pointer('pointerdown','flight',160,320,1)
  pointer('pointerdown','flight',200,320,2)
  pointer('pointermove','flight',150,320,1)
  assert.equal(lens.focus,undefined)
  pointer('pointermove','flight',210,320,2)
  pointer('pointerup','flight',210,320,2)
  pointer('pointerup','flight',150,320,1)
  step(200)
  assert.ok(!lens.focus&&!lens.archive.active&&!lens.cityAim)
  assert.ok(lens.z>1.1&&lens.z<=1.24+1e-9)
  const after=observer(now,{lon:0,lat:0,roll:0},lens)
  assert.ok(Math.abs(wrap(after.lon-view.lon))<1e-6)
  assert.ok(Math.abs(after.lat-view.lat)<1e-6)
})

test('fresh mid-distance history shows one first event and refuses later jumps',t=>{
  const {lens,step,$}=theatre(t)
  lens.archive.opened.clear()
  lens.archive.seen.clear()
  step(1)
  assert.equal(lens.archive.next,0)
  assert.match($('chronicle').textContent,/1956/)
  lens.archive.visit(go)
  lens.archive.enter(sputnik)
  assert.ok(!lens.archive.active)
  assert.equal(lens.archive.nearest(instants[go],1000),-1)
  lens.archive.visit(0)
  step(195)
  assert.equal(lens.archive.next,0)
  assert.equal(lens.archive.opened.size,0)
  lens.archive.clear()
  lens.archive.opened.add(exhibits[0].date)
  step(1)
  assert.match($('chronicle').textContent,/1956/)
  lens.archive.seen.add(exhibits[0].date)
  step(1)
  assert.match($('chronicle').textContent,/1957/)
  assert.equal(lens.archive.nearest(instants[0],1000),-1)
  assert.ok(lens.archive.allows(0))
  assert.ok($('earlier').hidden&&$('later').hidden)
})
