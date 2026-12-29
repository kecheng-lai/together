import test from 'node:test'
import assert from 'node:assert/strict'
import {solarClock,solarWeather,coronalLoops} from '../public/sunlight.mjs'
import {createProceduralSun} from '../public/procedural.mjs'
import {OrthographicCamera,Vector3} from '../public/three.module.min.js'

function separated(a,b){
  assert.ok(Math.acos(Math.cos(a-b))>=Math.PI/3-1e-8)
}

function bursts(sample,from,to){
  const events=[]
  let previous=-1
  for(let t=from;t<=to;t++){
    const {phase,angle}=sample(t)
    if(phase>=0 && previous<0)events.push({angle,start:t-9*phase})
    previous=phase
  }
  return events
}

test('大喷发避开前两次的位置，包括跨越零度时',()=>{
  const list=bursts(solarWeather(()=>.99),-2400,2400)
  assert.ok(list.length>150)
  for(let i=2;i<list.length;i++){
    separated(list[i].angle,list[i-1].angle)
    separated(list[i].angle,list[i-2].angle)
  }
})

test('小拱环在原处消退后换位，避开同时存在的拱环',()=>{
  const sample=coronalLoops(()=>.5)
  let previous=sample(-500)
  for(let t=-499.75;t<=500;t+=.25){
    const pair=sample(t)
    separated(pair[0].angle,pair[1].angle)
    pair.forEach(({angle,start,phase,duration},i)=>{
      const last=previous[i]
      assert.ok(phase>=0 && phase<1)
      assert.ok(duration>=9 && duration<=16)
      if(t<last.start+last.duration)assert.equal(angle,last.angle)
      else {
        separated(angle,last.angle)
        assert.ok(Math.abs(start-last.start-last.duration)<1e-8)
        assert.ok(phase<.25/9)
      }
    })
    previous=pair
  }
})

test('日珥随机间隔 15 至 45 秒，喷发中途不会重新选位置',()=>{
  for(const seed of [0,.1,.42,.5,.93]){
    const sample=solarWeather(()=>seed)
    assert.equal(sample(0).phase,-1)
    const list=bursts(sample,0,1800)
    assert.ok(list.length>55)
    let previous=0
    for(const {start,angle} of list){
      assert.ok(start-previous>=15 && start-previous<=45)
      assert.equal(sample(start-.01).phase,-1)
      assert.equal(sample(start+8.99).angle,angle)
      assert.ok(sample(start+8.99).phase>.99)
      assert.equal(sample(start+9.01).phase,-1)
      previous=start
    }
  }
})

test('曝光仅在日珥升起后增强并于消散前恢复',()=>{
  const sample=solarWeather(()=>.5)
  const [{start}]=bursts(sample,0,45)
  assert.equal(sample(start+.01).flash,0)
  const rise=sample(start+3.6).flash
  assert.ok(rise>0 && rise<1)
  assert.ok(sample(start+4.59).flash>.99)
  const fall=sample(start+6).flash
  assert.ok(fall>0 && fall<1)
  assert.equal(sample(start+8).flash,0)
})

test('按住时间尺可以反向回看，跨年跳转再返回仍是同一帧，松手后继续流动',()=>{
  const clock=solarClock(),weather=solarWeather(()=>.37),loops=coronalLoops(()=>.73)
  const day=86400000,date=Date.UTC(2026,11,29)
  const frame=(days,ms)=>{
    const s=clock(date+days*day,ms,true)
    return {s,weather:weather(s),loops:loops(s)}
  }
  assert.equal(clock(date,100),0)
  assert.equal(clock(date,1100),1)
  const a=frame(-2,1200)
  assert.equal(a.s,-5)
  assert.ok(a.weather.phase>=0)
  assert.notDeepEqual(frame(-3,1300).loops,a.loops)
  assert.ok(frame(-9600,1400).s<-28000)
  assert.deepEqual(frame(-2,1800),a)
  assert.equal(clock(date-2*day,2800),a.s+1)
})

test('减少动态效果时只响应手动调时',()=>{
  const clock=solarClock(true)
  assert.equal(clock(86400000,0),0)
  assert.equal(clock(86400000,9000),0)
  assert.equal(clock(0,9200),-3)
})

test('日冕采样坐标随光球的倾斜轴和选定日期同步变化',()=>{
  const sun=createProceduralSun({radius:1})
  const camera=new OrthographicCamera(-4,4,4,-4,1,60)
  camera.position.z=40
  const [tilt,corona]=sun.object.children
  const limb=new Vector3(1,0,0)
  function sample(days){
    sun.update({year:2026+days/365.25,camera,elapsed:0})
    const body=limb.clone().applyMatrix3(corona.material.uniforms.uToBody.value)
    assert.ok(body.clone().applyMatrix4(tilt.children[0].matrixWorld).distanceTo(limb)<1e-8)
    return body
  }
  const initial=sample(0)
  assert.ok(sample(6).distanceTo(initial)>1)
  assert.ok(sample(25.38).distanceTo(initial)<1e-8)
  sun.dispose()
})
