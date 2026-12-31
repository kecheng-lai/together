import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {aimAtEarth} from '../public/window/opening.mjs'
import {observer} from '../public/camera.mjs'

test('window entry targets the live Earth camera at East Asia across sidereal wrap',()=>{
  for(const t of [Date.UTC(2026,11,31,0),Date.UTC(2026,11,31,13),Date.UTC(2027,0,1,0)]){
    const lens={revision:8,go(z){this.z=z}}
    aimAtEarth(lens,t)
    assert.equal(lens.z,1)
    assert.equal(lens.revision,9)
    const view=observer(t,{lon:0,lat:0,roll:0},lens)
    assert.ok(Math.abs(view.lon-123.49)<1e-6)
    assert.equal(view.lat,40.85)
  }
})
test('the station has a playable MP4 and a JPEG first frame',async()=>{
  const at=name=>readFile(new URL('../public/window/'+name,import.meta.url))
  const [movie,cover]=await Promise.all([at('opening.mp4'),at('start.jpg')])
  assert.equal(movie.toString('ascii',4,8),'ftyp')
  assert.ok(movie.includes(Buffer.from('vide'))&&movie.includes(Buffer.from('soun')))
  assert.equal(cover.readUInt16BE(),0xffd8)
})

import {windowLine} from '../public/window/opening.mjs'
import {FirstContact} from '../public/window/contact.mjs'
import {clusters} from '../public/museum/beacons.mjs'
import {exhibits} from '../public/museum/collection.mjs'
import {instants} from '../public/museum/events.mjs'
import vm from 'node:vm'

test('opening and rehearsal use the same camera, actor positions, cues and wait',async()=>{
  const source=await readFile(new URL('../Moon-stage/first-contact.js',import.meta.url),'utf8')
  assert.deepEqual(FirstContact,JSON.parse(vm.runInNewContext(source+';JSON.stringify(FirstContact)')))
})
test('window captions follow playback time and expose no seek target',()=>{
  for(const [index,at] of [.21,2.92,7.11,10.05].entries()){
    const part=windowLine(at),full=windowLine(at,true)
    assert.equal(part.index,index)
    assert.ok(full.copy.startsWith(part.copy)&&part.copy.length<full.copy.length)
    assert.equal(part.next,undefined)
  }
  assert.equal(windowLine(14),null)
})
test('the public launch flow has no bypass controls or timeline seek handlers',async()=>{
  const source=name=>readFile(new URL('../public/'+name,import.meta.url),'utf8')
  assert.doesNotMatch(await source('index.html'),/skipCredits|skipLine|id="land"|轻触进入下一幕/)
  assert.doesNotMatch(await source('main.mjs'),/opening===['"]earth/)
  assert.doesNotMatch(await source('window/opening.mjs'),/直接进入游戏|currentTime=line|class="skip"/)
  assert.doesNotMatch(await source('museum/gallery.mjs'),/bar.oninput|type="range"/)
})
test('Earth beacons respect date, visibility, closed days and collocated launches',()=>{
  const all=(view,t,allowed=()=>true)=>clusters(view,180,320,300,t,allowed)
  const east={lon:123.49,lat:40.85,roll:19}
  const now=Date.UTC(2026,11,31)
  const list=all(east,now)
  assert.ok(list.some(g=>g.ids.map(i=>exhibits[i].id).join()==='sputnik,vostok'))
  assert.ok(list.some(g=>g.ids.map(i=>exhibits[i].id).includes('go')))
  const years=all(east,instants[1]).flatMap(g=>g.ids)
  assert.deepEqual(years,[1])
  assert.deepEqual(all(east,instants[1],i=>i!==1),[])
  const globe=new Set([0,90,180,-90].flatMap(lon=>all({lon,lat:30},now).flatMap(g=>g.ids)))
  assert.equal(globe.size,10)
  for(const i of globe)assert.ok(!exhibits[i].lunar&&exhibits[i].lon!=null)
})

import {cityLabels} from '../public/city-labels.mjs'
test('a phone frame renders gold cities with selectable blue sites in the same pass',t=>{
  function el(){
    return {hidden:true,setAttribute(k,v){this[k]=v},style:{},children:[],append(x){this.children.push(x)},
      set innerHTML(_){this.children=[el(),el(),el()]},
      get firstChild(){return this.children[0]},get firstElementChild(){return this.firstChild},
      get lastChild(){return this.children.at(-1)},get lastElementChild(){return this.lastChild}}
  }
  const dom={}
  globalThis.document={getElementById:id=>dom[id]??=el(),createElement:el}
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{delete globalThis.document;delete globalThis.matchMedia})
  const now=Date.UTC(2026,11,31)
  let picked
  const lens={now,archive:{active:false},story:{canVisit:()=>true,pickSite:ids=>picked=ids,readTick:i=>picked=[i]}}
  const labels=cityLabels(lens)
  for(const [w,h] of [[360,640],[390,844],[414,790],[768,1024]]){
    const frame={changed:true,w,h,z:1,diameter:w*.79,px:w/2,py:h/2,view:{lon:123.49,lat:40.85,roll:19},t:now}
    labels.draw(frame)
    const visible=dom.labels.children.filter(el=>!el.hidden)
    assert.ok(visible.some(el=>!el.ids))
    const blue=visible.filter(el=>el.ids)
    assert.ok(blue.length>0)
    for(const b of blue){b.onclick();assert.deepEqual(picked,b.ids)}
    labels.draw({...frame,t:instants[0]-1})
    assert.ok(!dom.labels.children.some(el=>el.ids&&!el.hidden))
  }
})
