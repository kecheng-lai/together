import {sequence} from '../public/museum/sequence.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile,readdir} from 'node:fs/promises'
import {exhibits} from '../public/museum/collection.mjs'
import {instants,atSite,fourth,sites,space,ticks} from '../public/museum/events.mjs'
import {adjacentEvent,nearestEvent} from '../public/museum/route.mjs'
import {beats} from '../public/museum/actions.mjs'
import {move,position,scores} from '../public/museum/scores.mjs'
import {records,stamp} from '../public/logbook.mjs'
import {STATIC_MIME_TYPES} from '../server/static.mjs'

const root=new URL('../public/museum/',import.meta.url)
const data=file=>readFile(new URL(file,root))
const byId=id=>exhibits.findIndex(x=>x.id===id)
test('history ticks, menu entries and interactions agree, including time zone boundaries',()=>{
  assert.equal(exhibits.length,17)
  assert.equal(new Set(exhibits.map(x=>x.id)).size,17)
  for(const [i,e] of exhibits.entries()){
    assert.equal(e.date,records[i][0])
    assert.equal(ticks[i].t,instants[i])
    assert.equal(nearestEvent(instants[i],1,instants[i]),i)
    assert.equal(nearestEvent(instants[i],1,instants[i]-1),-1)
    assert.ok(beats[e.id].every(pair=>pair.length===2&&pair.every(Boolean)))
    assert.ok(e.place.every(Boolean)&&e.title.every(Boolean)&&e.note.every(Boolean))
    if(space.has(e.id))assert.equal(e.lon,null)
    else assert.ok(Number.isFinite(e.lat)&&Math.abs(e.lat)<=90&&Math.abs(e.lon)<=180)
  }
  assert.equal(instants[byId('apollo')],Date.parse('1969-07-21T02:56:15Z'))
  assert.equal(instants[byId('vostok')],Date.parse('1961-04-12T06:07:00Z'))
  assert.equal(instants[byId('go')],Date.parse('2016-03-10T04:00:00Z'))
  assert.equal(fourth,Date.parse('2016-03-13T04:00:00Z'))
  assert.match(atSite(exhibits[byId('go')],true),/03.13/)
  assert.equal(instants[0],stamp('1956-06-01'))
  assert.ok(space.has('dot'))
})
test('Go reconstructs both positions and legal decisive moves from recorded facts',()=>{
  for(const [i,n,expected] of [[0,37,185],[1,78,162]]){
    const score=scores[i]
    assert.equal(score.length,n*2)
    assert.equal(move(score,n-1),expected)
    assert.equal(position(score,n-1)[expected],0)
    assert.equal(position(score,n)[expected],i+1)
  }
  assert.equal(position('baaaab',3)[0],0)
})
test('standalone glTF, photo credits and site data are local and loadable',async()=>{
  assert.equal(STATIC_MIME_TYPES['.gltf'],'model/gltf+json')
  const files=await readdir(root)
  for(const name of files.filter(s=>s.endsWith('.gltf'))){
    const gltf=JSON.parse(await data(name))
    assert.equal(gltf.asset.version,'2.0')
    assert.ok(gltf.meshes.length)
    assert.ok(!gltf.extensionsRequired?.includes('KHR_draco_mesh_compression'))
    for(const file of [...gltf.buffers,...gltf.images??[]]){
      assert.match(file.uri,/^[\w-]+\.(bin|jpg|webp)$/)
      const body=await data(file.uri)
      assert.ok(body.length)
      if(file.byteLength)assert.equal(body.length,file.byteLength)
    }
  }
  for(const e of exhibits){
    for(const [id] of e.photos)assert.equal((await data('photos/'+id+'.jpg')).readUInt16BE(),0xffd8)
    if(!space.has(e.id)){
      const site=await data('sites/'+(sites[e.id]||e.id)+'.bin')
      if(e.lunar)assert.equal(site.length,256*256)
      else assert.ok(JSON.parse(site).length)
    }
  }
})

test('swipes traverse every event by historical time, skipping closed and future dates',()=>{
  const now=Date.UTC(2026,11,31)
  const order=instants.map((_,i)=>i).sort((a,b)=>instants[a]-instants[b])
  for(const [n,i] of order.entries()){
    assert.equal(adjacentEvent(instants[i],-1,now),order[n-1]??-1)
    assert.equal(adjacentEvent(instants[i],1,now),order[n+1]??-1)
    assert.equal(adjacentEvent(instants[i],1,instants[i]),-1)
  }
  assert.equal(adjacentEvent(now,-1,now,i=>i!==order.at(-1)),order.at(-2))
})

test('only completing an entered scene advances the sequence, even across tabs',t=>{
  const data=new Map()
  globalThis.localStorage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
  t.after(()=>{delete globalThis.localStorage})
  const fresh=()=>sequence(()=>Infinity,()=>false)
  const path=fresh(),otherTab=fresh()
  const order=instants.map((_,i)=>i).sort((a,b)=>instants[a]-instants[b])
  for(const [n,i] of order.entries()){
    assert.equal(path.next(),i)
    for(const j of order.slice(n+1)){
      assert.equal(path.allows(j),false)
      assert.equal(path.enter(j),false)
    }
    path.complete(i)
    assert.equal(path.seen.size,n)
    assert.ok(path.enter(i))
    assert.ok(path.enter(0))
    assert.equal(path.next(),i)
    assert.equal(fresh().next(),i)
    path.complete(i)
    otherTab.merge()
    for(const s of [path,otherTab,fresh()]){
      assert.equal(s.next(),order[n+1]??-1)
      assert.ok(s.allows(i))
      assert.equal(s.seen.size,n+1)
    }
  }
  path.complete(0)
  assert.deepEqual([...fresh().seen],order.map(i=>exhibits[i].date))
})

test('legacy stars, closed days and future dates do not block the earliest eligible scene',t=>{
  const data=new Map([['together.museum.visits.1',JSON.stringify([exhibits[0].date,exhibits[4].date])]])
  globalThis.localStorage={getItem:k=>data.get(k),setItem(){throw Error('storage disabled')}}
  t.after(()=>{delete globalThis.localStorage})
  let now=instants[2]
  const path=sequence(()=>now,i=>i===1)
  assert.equal(path.next(),0)
  path.enter(0);path.complete(0)
  assert.equal(path.next(),2)
  assert.ok(path.allows(0))
  assert.ok(!path.allows(1)&&!path.allows(4))
  path.enter(2);path.complete(2)
  assert.equal(path.next(),-1)
  now=Infinity
  assert.equal(path.next(),3)
  assert.ok(!path.allows(4))
  path.enter(3);path.complete(3)
  assert.equal(path.next(),4)
  path.enter(4);path.complete(4)
  assert.equal(path.next(),5)
})
