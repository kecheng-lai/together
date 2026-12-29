import {test} from 'node:test'
import assert from 'node:assert/strict'
import {worldAt,lightning,flights} from '../public/world.mjs'
import {sunPosition,projectPoint} from '../public/camera.mjs'
import {Timeline,zoomSpan} from '../public/time.mjs'
import {Orbit} from '../public/orbit.mjs'
import {readFileSync} from 'node:fs'

const epoch=Date.UTC(2026,11,31,16)
const day=86400000
const orbit=new Orbit(new Uint8Array(readFileSync(new URL('../public/orbit.bin',import.meta.url))).buffer)
function sample(t){
  const p=orbit.at(t),sun=sunPosition(t,p),w=worldAt(t)
  const storm=lightning(w.seconds,sun.lon)
  assert.ok(Object.values(storm).every(Number.isFinite))
  assert.ok(Math.abs(Math.hypot(storm.x,storm.y,storm.z)-1)<1e-6)
  return {p,w,storm,plane:flights(w.seconds),light:projectPoint(sun,{lon:104.06,lat:30.67})}
}
test('跨七日和半年正反向采样，太阳、天气、航班与城市状态可重复',()=>{
  const at=epoch-day*8,base=sample(at)
  for(let k=0;k<=168;k++)sample(at+k*3600000)
  sample(at-182.625*day)
  for(let k=168;k>=0;k--)sample(at+k*3600000)
  assert.deepEqual(sample(at),base)
  assert.notEqual(sample(at+day/2).light.z,base.light.z)
})
test('昼夜、通勤与短事件的数值边界，包括 2000 年及负相位',()=>{
  const at=h=>worldAt(epoch+h*3600000)
  assert.ok(at(8).traffic>at(4).traffic*3)
  assert.ok(at(18).traffic>at(12).traffic)
  let flashes=0,planes=0
  for(let i=-1200;i<1200;i++){
    const {storm,plane}=sample(epoch+i*100)
    if(storm.flash>.01)flashes++
    if(plane)planes++
  }
  assert.ok(flashes>0&&flashes<160)
  assert.ok(planes>0&&planes<2400)
  sample(Date.UTC(2000,0,1))
})
test('时间尺连续缩放、半年度跨越、反向归位和历史 1× 恢复',()=>{
  const tl=new Timeline(epoch-500*day)
  const span=zoomSpan(day,1/365.25)
  assert.equal(zoomSpan(day,1e5),900000)
  assert.equal(zoomSpan(span,1e-3),3*365.25*day)
  tl.move(-180,epoch,0,span/360)
  assert.equal(tl.read(epoch),epoch-182.625*day)
  tl.move(180,epoch,20,span/360)
  assert.equal(tl.read(epoch),epoch)
  tl.seek(epoch-day,epoch)
  tl.tick(epoch,100,true);tl.tick(epoch,250,true)
  assert.equal(tl.read(epoch),epoch-day+150)
  tl.home()
  assert.equal(tl.read(epoch),epoch)
})
