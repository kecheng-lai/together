import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {Orbit} from '../public/orbit.mjs'
import {moonAt,lunarProjection} from '../public/moon.mjs'
import {earthFrame,limbView,orbitView} from '../public/lunar-camera.mjs'
import {axes,projectVector,projectPoint,wrap,sunPosition,equatorial} from '../public/camera.mjs'

const buffer=readFileSync(new URL('../public/orbit.bin',import.meta.url))
const orbit=new Orbit(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength))
const t=Date.parse('2026-12-30T06:46:00+08:00')
const sample=(days=0)=>moonAt(t-days*86400000,orbit.at(t-days*86400000))
const longitude=({x,y})=>Math.atan2(y,x)*180/Math.PI
const close=(v,w,tolerance=1e-8)=>assert.ok(Math.abs(v-w)<tolerance,v+' vs '+w)

test('北京时刻的地心月相、受光率与日地月相对位置',()=>{
  for(const [time,name,percent] of [['24T09:28','满月',100],['30T06:46','亏凸月',59],['31T02:59','下弦月',50]]){
    const utc=Date.parse('2026-12-'+time+'+08:00'),moon=moonAt(utc,orbit.at(utc))
    assert.equal(moon.name,name)
    assert.equal(Math.round(moon.fraction*100),percent)
    close(projectVector(moon.towardEarth,moon.geocentric).z,1)
    assert.ok(moon.earthLight>=0&&moon.earthLight<=1)
  }
  assert.ok(sample(6).earthLight<.01&&sample(21).earthLight>.97)
})
test('固定惯性系自转、潮汐锁定、天平动及朔望月',()=>{
  const fixed=m=>longitude(projectVector({x:1,y:0,z:0},m.body))
  const near=m=>longitude(projectVector(m.towardEarth,m.body))
  const m=sample()
  for(const d of [1,7,27.32])close(wrap(fixed(sample(d))-fixed(m)),wrap(d*360/27.32166),.15)
  close(sample(29.53).fraction,m.fraction,.015)
  assert.ok(Math.abs(near(m)-near(sample(7)))>5)
  for(let d=0;d<60;d++)assert.ok(Math.abs(near(sample(d)))<9)
})
test('相机翻至背面、缩放、回拨不改变天体；地平线随轨道镜头移动',()=>{
  const m=sample(),snapshot=structuredClone(m)
  close(projectVector(m.towardEarth,orbitView(m.geocentric,Math.PI,0)).z,-1)
  const view={inertial:axes({lon:32,lat:12})}
  const initial=lunarProjection(m,view,100)
  for(const diameter of [10,300,1000]){
    const p=lunarProjection(m,view,diameter)
    close(p.size,.40*diameter)
    close(p.dx,initial.dx*diameter/100)
  }
  for(const pitch of [-.06,0,.06]){
    const frame=limbView(m,pitch),earth=projectVector(m.towardEarth,frame)
    close(earth.x,0);close(earth.y,Math.sin(pitch));close(earth.z,-Math.cos(pitch))
    const world=earthFrame(frame,t),sun=projectPoint(sunPosition(t,orbit.at(t)),world)
    const p=equatorial(orbit.at(t))
    const light=projectVector(p,frame)
    for(const k of ['x','y','z'])close(sun[k],-light[k]/Math.hypot(p.x,p.y,p.z))
  }
  sample(7)
  assert.deepEqual(m,snapshot)
  assert.deepEqual(m,sample())
})
test('地形与彩色纹理成对部署，远景贴图不超过 100 KiB',()=>{
  const bytes=name=>statSync(new URL('../public/lunar/'+name+'.webp',import.meta.url)).size
  assert.ok(bytes('color-512')<102400)
  for(const w of [2048,4096])for(const type of ['terrain','color'])assert.ok(bytes(type+'-'+w)>100000)
})
