import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {districtFrame,unpackRoofs,unpackRoads} from '../public/district.mjs'
import {framing} from '../public/camera.mjs'
import {arrival} from '../public/arrival.mjs'

const binary=name=>Uint8Array.from(readFileSync(new URL('../public/chengdu/'+name+'.bin',import.meta.url))).buffer
test('桌面和竖屏推近成都，影像未就绪仍保持平原视角，返程无跳变',()=>{
  for(const [w,h] of [[390,844],[1440,900],[960,960]]){
    const frame=(z,ready)=>districtFrame(w,h,framing(w,h,z,70),z,ready)
    assert.ok(Math.abs(frame(2,0).span-116000)<1e-6)
    assert.equal(frame(2,0).blend,0)
    const end=frame(2,1)
    assert.ok(Math.abs(end.span-9200)<1e-6)
    assert.deepEqual(end.project(0,0),[w/2,h/2])
    assert.ok(Math.abs(Math.asin(end.sin)*180/Math.PI-35)<1e-6)
    for(let j=2000;j>=1570;j--){
      const f=frame(j/1000,1)
      const prev=frame((j-1)/1000,1)
      assert.ok(prev.span>f.span&&prev.span/f.span<1.02)
      const [x,y]=f.project(1700,1130)
      const north=(h/2-y)/f.scale
      const ground=north/(f.cos-north*f.sin/f.focus)
      assert.ok(Math.abs(ground-1130)<1e-6)
      assert.ok(Math.abs((x-w/2)/f.scale*(1+ground*f.sin/f.focus)-1700)<1e-6)
      if(f.span<=9700){
        const top=h/2/f.scale
        assert.ok(top/(f.cos-top*f.sin/f.focus)<8120)
      }
    }
  }
})
test('成都立体建筑和车流数据可解析，三角形索引和分类有效',()=>{
  const raw=binary('roofs')
  for(const limit of [6200,Infinity]){
    const {index,position,kind,count}=unpackRoofs(raw,limit)
    assert.equal(count,Math.min(limit,10914))
    assert.equal(position.length/3,kind.length/2)
    assert.ok(index.every(i=>i<position.length/3))
    assert.ok(kind.every((v,i)=>i%2||v>=1&&v<=5))
    assert.ok(position.every(Number.isFinite))
  }
  assert.throws(()=>unpackRoofs(raw.slice(0,-1)))
  const roads=unpackRoads(binary('avenues'))
  assert.equal(roads.length,1261)
  assert.ok(roads.every(r=>r.length>0&&r.rank>=4&&r.pts.at(-1).s===r.length))
})
test('片头四幕按可见帧推进，轻触只翻一幕，独立跳过，后台和长帧不跳页',t=>{
  const cards=Array.from({length:4},(_,i)=>({style:{},textContent:String(i)}))
  const els={arrival:{dataset:{}},credits:{children:cards,setAttribute(){},querySelector:()=>({})},
    skipCredits:{},who:{},anonymous:{}}
  let frame,ms=0,pause
  globalThis.document={getElementById:id=>els[id],addEventListener:(_,fn)=>pause=fn,removeEventListener(){}}
  globalThis.requestAnimationFrame=fn=>frame=fn
  globalThis.cancelAnimationFrame=()=>frame=null
  t.after(()=>{for(const key of ['document','matchMedia','requestAnimationFrame','cancelAnimationFrame'])delete globalThis[key]})
  function advance(n){for(let j=0;j<n&&frame;j++)frame(ms+=100)}
  for(const reduced of [false,true]){
    globalThis.matchMedia=()=>({matches:reduced})
    for(const mode of ['auto','tap','skip']){
      els.arrival.dataset.phase='credit';els.credits.hidden=els.skipCredits.hidden=false;els.who.hidden=true
      arrival(()=>{},()=>{})
      for(let i=0;i<cards.length;i++){
        advance(8)
        assert.equal(cards[i].style.opacity,1)
        document.hidden=true;pause();advance(80)
        document.hidden=false;pause();frame(ms+=10000);frame(ms+=8000)
        assert.deepEqual(cards.map(c=>!c.hidden),cards.map((_,j)=>i===j))
        if(mode==='skip'&&i===2){els.skipCredits.onclick();break}
        if(mode==='tap')els.credits.onclick()
        else for(let j=0;j<40&&frame&&!cards[i].hidden;j++)advance(1)
      }
      assert.ok(els.credits.hidden&&els.skipCredits.hidden&&!els.who.hidden)
      assert.equal(els.arrival.dataset.phase,'ask')
      assert.equal(frame,null)
    }
  }
})
