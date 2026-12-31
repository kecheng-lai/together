import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Orbit} from '../public/orbit.mjs'
import {passage,position} from '../public/passage.mjs'
import {wrap,projectPoint,sunPosition} from '../public/camera.mjs'
import {exhibits} from '../public/museum/collection.mjs'
import {instants} from '../public/museum/events.mjs'

const orbit=new Orbit(readFileSync(new URL('../public/orbit.bin',import.meta.url)).buffer)
const find=id=>exhibits.findIndex(e=>e.id===id)
const a=find('go'),b=find('sputnik')
const view={...exhibits[a],roll:19}
const clock={from:instants[a],to:instants[b],key:1}

test('one anchored sweep and one shortest camera turn across six decades',()=>{
  const take=passage(orbit)
  let lon=view.lon,travel=0,radius=-1
  for(let i=0;i<=180;i++){
    const shot=take({...clock,u:i/180},view,exhibits[b])
    const {wave}=shot
    assert.equal(wave.a.t,clock.from)
    assert.equal(wave.b.t,clock.to)
    assert.deepEqual(wave.origin,projectPoint(exhibits[b],shot.view))
    assert.ok(wave.radius>=radius)
    radius=wave.radius
    const delta=Math.abs(wrap(shot.view.lon-lon))
    assert.ok(delta<1)
    travel+=delta
    lon=shot.view.lon
    if(i===0||i===180)assert.equal(shot.scale,1)
    if(i===90)assert.ok(shot.scale<1&&shot.opacity===0)
    if(i===180){
      assert.ok(wave.radius>2.23&&wave.origin.z>.99999)
      assert.deepEqual(wave.b.sun,sunPosition(clock.to,position(orbit,clock.to)))
    }
  }
  assert.ok(Math.abs(travel-Math.abs(wrap(exhibits[b].lon-view.lon)))<1e-7)
  assert.equal(take(null),null)
})
test('changing targets preserves the current image, scale and camera at handoff',()=>{
  const take=passage(orbit)
  const old=take({...clock,u:.51},view,exhibits[b])
  const next={key:2,from:(clock.from+clock.to)/2,to:instants[0]}
  const first=take({...next,u:0},view,exhibits[0])
  assert.deepEqual(first.wave,old.wave)
  assert.deepEqual(first.view.frame,old.view.frame)
  assert.equal(first.scale,old.scale)
  assert.equal(first.opacity,old.opacity)
  const end=take({...next,u:1},view,exhibits[0])
  assert.equal(end.sample.t,next.to)
  assert.ok(end.wave.origin.z>.99999)
})
test('calendar holds terrain still, orbit takes only the short arc, date line stays continuous',()=>{
  const take=passage(orbit)
  let angle,arc=0
  for(let i=0;i<=100;i++){
    const shot=take({...clock,u:i/100},view)
    assert.equal(shot.view.lon,view.lon)
    const next=180/Math.PI*Math.atan2(shot.p.y,shot.p.x)
    arc+=Math.abs(wrap(next-(angle??next)))
    angle=next
  }
  assert.ok(arc<=180)
  const mid=passage(orbit)({...clock,u:.55},{lon:178,lat:0,roll:0},{lon:-178,lat:0})
  assert.ok(Math.abs(mid.view.lon)>=178)
})

test('pressing the ruler locks geography and releases to one sky transition',()=>{
  const take=passage(orbit)
  const key={}
  let shot
  for(let i=0;i<=240;i++){
    const from=clock.from-i*60000
    shot=take({key,from,to:from,u:Math.min(i/150,.15),holding:true},view)
    assert.equal(shot.view.lon,view.lon)
    assert.equal(shot.view.lat,view.lat)
    assert.equal(shot.sample.t,from)
    assert.equal(shot.wave.a.t,shot.wave.b.t)
  }
  const start=take({...clock,from:shot.sample.t,u:0},view)
  assert.deepEqual(start.view.frame,shot.view.frame)
  assert.deepEqual(start.wave,shot.wave)
  assert.equal(take({...clock,u:1},view).sample.t,clock.to)
})
