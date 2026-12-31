import test from 'node:test'
import assert from 'node:assert/strict'
import {Timeline} from '../public/time.mjs'
import {cameraControls,wrap,sidereal} from '../public/camera.mjs'
import {cityLabels} from '../public/city-labels.mjs'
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
    return {id,hidden:true,style:{setProperty(){}},classList:{toggle(){},remove(){},add(){}},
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
    story:{canVisit:()=>true,moved(){},readTick:i=>{input.endDrag();lens.archive.visit(i)}}})
  const labels=cityLabels(lens)
  lens.archive=chronicle(lens,line,()=>input.span)
  const input=timelineInput({line,lens,now:()=>now,entered:()=>true,ready:()=>true,blocked:()=>false,clearToast(){}})
  let ms=performance.now()
  function step(frames){
    for(let i=0;i<frames;i++){
      ms+=16
      if(!input.dragging)line.tick(now,ms,!input.busy&&!lens.archive.active)
      input.settle()
      const time=line.read(now)
      lens.tick(ms,time)
      lens.archive.tick(time)
      labels.tick(ms,time)
    }
  }
  function pointer(type,id,x,y=300){
    const e={type,pointerId:1,pointerType:'touch',button:0,target:$(id),clientX:x,clientY:y}
    $(id)['on'+type]?.(e)
    events[type]?.forEach(fn=>fn(e))
  }
  return {line,lens,pointer,step,$}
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
  assert.equal(line.read(now),now)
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
