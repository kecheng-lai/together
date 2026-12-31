import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Orbit} from '../public/orbit.mjs'
import {axes,city,globeLight,observer,sidereal,systemCamera,sunPosition,projectPoint,projectVector,equatorial,wrap} from '../public/camera.mjs'
import {moonAt,lunarOrbit,lunarProjection} from '../public/moon.mjs'
import {Matrix3,Vector3} from '../public/three.module.min.js'

const file=readFileSync(new URL('../public/orbit.bin',import.meta.url))
const orbit=new Orbit(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
const anchor=orbit.at(Date.UTC(2026,11,29,12))
const angle=Math.atan2(anchor.y,anchor.x)+.555,base=systemCamera(angle)
const close=(a,b,err=1e-9)=>assert.ok(Math.abs(a-b)<err,a+' != '+b)
const viewAt=(t,z)=>observer(t,base,{...base,z})
const length=q=>Math.hypot(q.x,q.y,q.z)
const times=[orbit.min,Date.UTC(2002,4,22),Date.UTC(2026,11,15),Date.UTC(2026,11,29,21,30),orbit.max]

test('原始轨道的压缩比和19度构图与新相机投影一致',()=>{
  const r=19*Math.PI/180
  for(const t of times){
    const {x,y}=orbit.at(t)
    const a=x*Math.cos(angle)+y*Math.sin(angle),b=.4*(x*Math.sin(angle)-y*Math.cos(angle))
    const q=projectVector(equatorial({x,y,z:0}),axes(base))
    close(q.x,a*Math.cos(r)-b*Math.sin(r),1e-6)
    close(-q.y,a*Math.sin(r)+b*Math.cos(r),1e-6)
  }
})

test('同一时刻普通缩放不改地表、日照、月球投影或地月比例',()=>{
  for(const t of times){
    const p=orbit.at(t),moon=moonAt(t,p),far=viewAt(t,0),sun=sunPosition(t,p)
    const start=lunarProjection(moon,far,1)
    for(const z of [.01,.25,.5,.73,.9,1]){
      const v=viewAt(t,z)
      assert.deepEqual(v.frame,far.frame)
      assert.deepEqual(projectPoint(city,v),projectPoint(city,far))
      assert.deepEqual(projectPoint(sun,v),projectPoint(sun,far))
      const q=lunarProjection(moon,v,300)
      close(q.dx/300,start.dx);close(q.dy/300,start.dy)
      assert.equal(q.front,start.front)
    }
  }
})

test('着色器反投影、晨昏线、轨道光源和成都相机同坐标',()=>{
  for(const t of times){
    const p=orbit.at(t),s=sunPosition(t,p)
    for(const z of [0,.7,1,1.04,1.18,1.32,2]){
      const view=observer(t,base,{lon:-110,lat:-26,z,cityAim:true})
      const L=projectPoint(s,view),pin=projectPoint(city,view)
      const solar=projectVector(equatorial(p),view.inertial)
      close(length(L),1)
      for(const key of ['x','y','z'])close(L[key],-solar[key]/length(solar))
      const frame=new Matrix3().fromArray(view.frame)
      const ground=new Vector3().copy(pin).applyMatrix3(frame)
      close(ground.z,Math.sin(city.lat*Math.PI/180))
      close(Math.atan2(ground.y,ground.x)*180/Math.PI,city.lon)
      close(new Vector3().copy(L).dot(pin),projectPoint(s,city).z)
      if(z>=1.32){close(pin.z,1);close(pin.x,0);close(pin.y,0)}
    }
  }
})

test('跨日期、跨会话重访相同模拟时刻，地月姿态可重复',()=>{
  for(const t of times){
    const snapshot=[viewAt(t,1),moonAt(t,orbit.at(t))]
    const later=viewAt(t+43200000,1)
    close(wrap(later.lon-snapshot[0].lon),179.507176316855,1e-7)
    close(wrap(later.lon+sidereal(t+43200000)-base.lon),0)
    moonAt(t+43200000,orbit.at(t+43200000))
    assert.deepEqual([viewAt(t,1),moonAt(t,orbit.at(t))],snapshot)
  }
})

test('月球位置接近 Meeus 1992-04-12 00:00 TD 算例（黄经换回当日平春分点）',()=>{
  const t=Date.UTC(1992,3,12),T=(t-Date.UTC(2000,0,1,12))/3155760000000
  const m=lunarOrbit(t-69000)
  close(m.lon+1.397*T,133.162655,.05)
  close(m.lat,-3.229126,.05);close(m.km,368409.7,150)
})

// US Naval Observatory, https://aa.usno.navy.mil/calculated/moon/phases?year=2026
test('USNO 2026 年 12 月四个月相时刻，按地心视角核验',()=>{
  for(const [date,name,f] of [['09T00:52','新月',0],['17T05:42','上弦月',.5],
    ['24T01:28','满月',1],['30T18:59','下弦月',.5]]){
    const t=Date.parse('2026-12-'+date+'Z'),m=moonAt(t,orbit.at(t))
    assert.equal(m.name,name);close(m.fraction,f,.003)
    close((1+projectVector(m.light,m.geocentric).z)/2,m.fraction)
  }
})

test('2000 至 2030 年抽样地月距离、同步自转、天平动和前后遮挡',()=>{
  let east=0,west=0,front=0,back=0
  for(let t=orbit.min;t<=orbit.max;t+=3*86400000){
    const m=moonAt(t,orbit.at(t)),q=projectVector(m.position,m.body)
    assert.ok(m.km>355000&&m.km<408000)
    close(length(q),m.km,1e-6)
    assert.ok(-q.x/m.km>.978)
    east=Math.max(east,q.y/m.km);west=Math.min(west,q.y/m.km)
    const point=lunarProjection(m,viewAt(t,0),100)
    if(point.front)front++;else back++
  }
  assert.ok(east>.1&&west<-.1&&front&&back)
})

test('远景亮面全年朝轨道外侧，时间切换和相机补偿不改变方向，中景恢复物理日照',()=>{
  for(let i=0;i<366;i++){
    const t=Date.UTC(2026,0,1,0)+i*86400000
    const p=orbit.at(t),ray=projectVector(equatorial(p),axes(base))
    const physical=projectPoint(sunPosition(t,p),viewAt(t,0))
    for(const v of [physical,{x:-1,y:0,z:0},{x:0,y:1,z:0}]){
      for(const z of [0,.4,.62]){
        const light=globeLight(v,ray,z)
        close(length(light),1)
        const dot=light.x*ray.x+light.y*ray.y
        close(dot/(Math.hypot(light.x,light.y)*Math.hypot(ray.x,ray.y)),1)
        close(light.z,physical.z)
      }
      for(const z of [.94,1,2])assert.equal(globeLight(v,ray,z),v)
    }
    let previous=globeLight(physical,ray,.62)
    for(let n=1;n<=64;n++){
      const light=globeLight(physical,ray,.62+n*.005)
      close(length(light),1)
      assert.ok(Math.hypot(light.x-previous.x,light.y-previous.y,light.z-previous.z)<.08)
      previous=light
    }
  }
})
