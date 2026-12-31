import test from 'node:test'
import assert from 'node:assert/strict'
import {stepTime,timeAtPointer} from '../public/timeline-input.mjs'
import {day,stamp} from '../public/logbook.mjs'

test('calendar steps preserve Beijing time at leap days and the year boundary',()=>{
  for(const n of [-1,1]){
    const t=stamp('2024-02-29')+5400000
    assert.equal(stepTime(t,n,'day'),t+n*day)
    assert.equal(stepTime(t,n,'year'),stamp((2024+n)+'-02-28')+5400000)
  }
  assert.equal(stepTime(stamp('2000-01-01'),-1,'year'),stamp('1999-01-01'))
})
test('ruler hit testing is relative to the canvas centre, in CSS pixels',()=>{
  const rect={left:24,width:360}
  for(const dx of [-180,-1,0,70,180])
    assert.equal(timeAtPointer(700,204+dx,rect,30),700+dx*30)
})

import {Timeline} from '../public/time.mjs'
import {observer,scrubCamera,wrap} from '../public/camera.mjs'

test('release caps inertia to the chosen distance in CSS pixels at any scale',()=>{
  for(const resolution of [10,day,day*3]){
    const line=new Timeline(0)
    const now=10000*day
    line.move(-100,now,0,resolution)
    const at=line.read(now)
    line.limitCoast(96)
    assert.ok(line.coasting)
    line.tick(now,4000)
    assert.ok(Math.abs((at-line.read(now))/resolution-96)<.001)
    assert.ok(!line.coasting)
  }
})

test('fast scrubbing limits apparent rotation, even across multiple days and reversed flicks',()=>{
  const base={lon:179,lat:33,roll:19}
  for(const z of [0,1]){
    const camera=scrubCamera()
    const lens={...base,z,revision:0,scrubbing:true}
    let ms=0,t=stamp('2026-12-31')
    function view(){
      ms+=16
      return observer(t,base,lens,camera(lens,t,ms,16))
    }
    let previous=view()
    for(const delta of [-.76,-3.9,-340.21,.32,12.91]){
      t+=delta*day
      const current=view()
      const change=wrap(current.lon-previous.lon)
      assert.ok(Math.abs(change)<=32*.016+1e-6)
      assert.equal(Math.sign(change),-Math.sign(delta))
      previous=current
    }
    lens.scrubbing=false
    const stop=previous.lon
    for(let i=0;i<360;i++){
      const current=view()
      assert.ok(Math.abs(wrap(current.lon-previous.lon))<1.1)
      previous=current
    }
    if(z===1)assert.equal(previous.lon,stop)
    else assert.equal(previous.lon,observer(t,base,lens).lon)
  }
})
