import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Orbit} from '../public/orbit.mjs'
import {city,framing,projectPoint,sunPosition,spin,wrap} from '../public/camera.mjs'

const raw=readFileSync(new URL('../public/orbit.bin',import.meta.url))
const orbit=new Orbit(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
function solar(t){
  return sunPosition(t,orbit.at(t))
}

test('成都坐标落在特写中心，在东亚可见，在背面不可见',()=>{
  assert.deepEqual(city,{lon:104.06,lat:30.67})
  const center=projectPoint(city,city)
  assert.ok(Math.abs(center.x)+Math.abs(center.y)<1e-12 && center.z>.999)
  const dot=projectPoint(city,{lon:116,lat:37})
  assert.ok(dot.x<0 && dot.y<0 && dot.z>.95)
  assert.ok(projectPoint(city,{lon:-76,lat:-30.67}).z<-.999)
})

test('真实星历在成都冬至前后给出夜晚、日出和午后',()=>{
  const at=(h,m=0)=>projectPoint(solar(Date.UTC(2026,11,28,h-8,m)),city).z
  assert.ok(at(0)<-.9)
  assert.ok(at(7,30)<0 && at(8,15)>0)
  assert.ok(at(13)>.56 && at(13)<.61)
  assert.ok(at(17,40)>0 && at(18,25)<0)
})

test('自转与地固太阳方向在十二小时后大约反转，地理锚点不变',()=>{
  const t=Date.UTC(2026,5,21)
  const a=solar(t),b=solar(t+43200000)
  assert.ok(a.lat>23 && a.lat<24)
  assert.ok(Math.abs(wrap(b.lon-a.lon+180))<.3)
  assert.ok(Math.abs(spin(43200000)-180.49)<.01)
  assert.ok(Math.abs(projectPoint(city,city).y)<1e-12)
})

test('缩放连续单调，近景占短边 79%，城市长边为约 116 公里',()=>{
  for(const [w,h] of [[1440,900],[390,844],[844,390],[1024,1024]]){
    const initial=Math.min(w,h)*.139
    const size=z=>framing(w,h,z,initial)
    assert.equal(size(0),initial)
    assert.ok(Math.abs(size(1)/Math.min(w,h)-.79)<1e-9)
    assert.ok(Math.abs(12742*Math.max(w,h)/size(2)-116)<.001)
    for(let i=1;i<=2000;i++){
      const ratio=size(i/1000)/size((i-1)/1000)
      assert.ok(ratio>=1 && ratio<1.012)
    }
  }
})
