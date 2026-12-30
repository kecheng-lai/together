import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createWorker} from '../cloudflare/worker.mjs'
import {openD1,openTestDatabase} from '../tools/d1-test-harness.mjs'
import {lanterns} from '../public/lanterns.mjs'

const ORIGIN='https://example.org'
const settle=async()=>{
  for(let i=0;i<12;i++)await Promise.resolve()
  await new Promise(resolve=>setImmediate(resolve))
}

function element(extra={}){
  const classes=new Set()
  return {
    style:{},value:'',textContent:'',disabled:false,open:false,
    classList:{
      add(...names){for(const name of names)classes.add(name)},
      remove(...names){for(const name of names)classes.delete(name)},
      toggle(name,force){const on=force===undefined?!classes.has(name):force;on?classes.add(name):classes.delete(name)},
      contains(name){return classes.has(name)}
    },
    setAttribute(name,value){this[name]=value},
    ...extra
  }
}
function listElement(){
  return element({
    children:[],childElementCount:0,scrollTop:0,
    replaceChildren(){this.children=[];this.childElementCount=0;this.textContent=''},
    append(...nodes){this.children.push(...nodes);this.childElementCount=this.children.length}
  })
}
function installDom(t,{hidden=false}={}){
  const elements={
    lantern:element({showModal(){this.open=true},close(){if(!this.open)return;this.open=false;this.onclose?.()}}),
    searchCity:element(),locations:listElement(),wish:element(),activity:element(),
    echo:element(),join:element(),hint:element(),light:element(),litCount:element(),
    sendLight:element(),flight:element({inert:false}),dismiss:element(),
    verse:element(),greeting:element()
  }
  const documentListeners={},windowListeners={}
  const document={
    hidden,body:{style:{}},
    getElementById:id=>elements[id],
    createElement:()=>element({onclick:null,type:'',parent:null}),
    querySelector:()=>null,
    addEventListener(type,handler){(documentListeners[type]??=[]).push(handler)}
  }
  const hadWindowListener=Object.hasOwn(globalThis,'addEventListener')
  const oldWindowListener=globalThis.addEventListener
  const hadMatchMedia=Object.hasOwn(globalThis,'matchMedia')
  const oldMatchMedia=globalThis.matchMedia
  globalThis.document=document
  globalThis.addEventListener=(type,handler)=>{(windowListeners[type]??=[]).push(handler)}
  globalThis.matchMedia=()=>({matches:false})
  t.after(()=>{
    delete globalThis.document
    if(hadWindowListener)globalThis.addEventListener=oldWindowListener
    else delete globalThis.addEventListener
    if(hadMatchMedia)globalThis.matchMedia=oldMatchMedia
    else delete globalThis.matchMedia
  })
  const fireDocument=(type,event={})=>{for(const handler of documentListeners[type]??[])handler(event)}
  const fireWindow=(type,event={})=>{for(const handler of windowListeners[type]??[])handler(event)}
  return {document,elements,documentListeners,windowListeners,fireDocument,fireWindow}
}
function lensStub(extra={}){
  return {
    beams:[],showing:false,touring:false,z:1,lat:0,lon:0,revision:0,
    guides:{events:[],event(name){this.events.push(name)}},
    station:{city:'成都'},
    ...extra
  }
}

test('恢复前台 visibilitychange、网络恢复 online、bfcache pageshow 都重新同步，失败保留上次快照',async t=>{
  t.mock.timers.enable({apis:['setInterval']})
  const dom=installDom(t)
  const {elements}=dom
  const point={city:'成都',lon:104.06,lat:30.67}
  const snap=id=>{
    const place={city:'伦敦',lon:-0.13,lat:51.51}
    return {
      places:[point,...(id==='A'?[]:[place])],
      events:[{...point,id,wish:null}],
      total:id==='A'?1:2,
      stories:id==='C'?[{id:'story-1',city:'伦敦',activity:'旧片段',at:1}]:[]
    }
  }
  const A=snap('A'),B=snap('B'),C=snap('C')
  const queue=[A,B]
  const calls=[]
  const api=async(path,post)=>{
    calls.push({path,post})
    const next=queue.shift()
    if(next instanceof Error)throw next
    if(next===undefined)throw Error('unexpected request')
    return next
  }
  const lens=lensStub()
  const lights=lanterns(api,lens)
  lights.start()
  await settle()
  assert.equal(calls.length,1)
  assert.equal(calls[0].path,'lights')
  assert.equal(calls[0].post,undefined)
  assert.equal(lens.places,A.places)
  assert.match(elements.litCount.textContent,/1 次点灯/)

  // Hidden tab does not add requests.
  dom.document.hidden=true
  dom.fireDocument('visibilitychange')
  await settle()
  assert.equal(calls.length,1)

  // Returning to the foreground refreshes immediately, not only on the 20s timer.
  dom.document.hidden=false
  dom.fireDocument('visibilitychange')
  await settle()
  assert.equal(calls.length,2)
  assert.equal(lens.places,B.places)
  assert.equal(lens.stories,B.stories)
  assert.match(elements.litCount.textContent,/2 次点灯/)

  // A rejected read keeps the last verified snapshot on screen.
  queue.push(new Error('network timeout'))
  dom.fireWindow('online')
  await settle()
  assert.equal(calls.length,3)
  assert.equal(lens.places,B.places)
  assert.equal(lens.stories,B.stories)
  assert.match(elements.litCount.textContent,/2 次点灯/)

  // A malformed response is also ignored instead of replacing good data.
  queue.push({unexpected:true})
  dom.fireWindow('pageshow',{persisted:true})
  await settle()
  assert.equal(calls.length,4)
  assert.equal(lens.places,B.places)

  // pageshow after bfcache restore succeeds and applies newer data.
  queue.push(C)
  dom.fireWindow('pageshow',{persisted:true})
  await settle()
  assert.equal(calls.length,5)
  assert.equal(lens.places,C.places)
  assert.equal(lens.stories,C.stories)
  assert.match(elements.litCount.textContent,/2 次点灯/)

  // The normal 20 second poll continues to work after recovery.
  const D={places:[point],events:[{...point,id:'D',wish:null}],total:1,stories:[]}
  queue.push(D)
  t.mock.timers.tick(20000)
  await settle()
  assert.equal(calls.length,6)
  assert.equal(lens.places,D.places)
})

test('POST 响应丢失/超时后重试复用同一请求键：共享 D1 仅一条记录，前端接受 repeated 确认',async t=>{
  const raw=openTestDatabase()
  t.after(()=>raw.close())
  const limit=async()=>({success:true})
  const env={READS:{limit},WRITES:{limit},DB:openD1(raw)}
  const worker=createWorker()
  const workerApi=async(path,post)=>{
    const response=await worker.fetch(new Request(ORIGIN+'/api/'+path,post?{
      method:'POST',body:JSON.stringify(post),
      headers:{Origin:ORIGIN,'Content-Type':'application/json'}
    }:{ }),env)
    const data=await response.json()
    if(!response.ok)throw Error(''+response.status)
    return data
  }
  const keys=[]
  let postCount=0
  const api=async(path,post)=>{
    if(path==='lights'&&post){
      keys.push(post.key)
      const result=await workerApi(path,post)
      postCount++
      if(postCount===1)throw Error('timeout') // server committed, browser lost the response
      return result
    }
    return workerApi(path,post)
  }
  const dom=installDom(t)
  const {elements}=dom
  const lens=lensStub()
  lanterns(api,lens)

  // Choose 成都 through the same light-dialog path a visitor uses.
  elements.light.onclick()
  assert.equal(elements.lantern.open,true)
  elements.wish.value='超时后重试'
  elements.activity.value='只应保存一条'
  const submit=()=>elements.sendLight.onsubmit({preventDefault(){}})

  await submit()
  await settle()
  assert.equal(postCount,1)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
  assert.equal(elements.lantern.open,true)
  assert.match(elements.hint.textContent,/重试/)
  // The first response was lost but the request key is retained for the retry.
  assert.equal(keys.length,1)

  await submit()
  await settle()
  assert.equal(postCount,2)
  assert.equal(keys.length,2)
  assert.equal(keys[0],keys[1])
  assert.match(keys[0],/^[0-9a-f]{32}$/)
  assert.equal(raw.prepare('SELECT count(*) AS count FROM lamps').get().count,1)
  assert.equal(raw.prepare('SELECT wish FROM lamps').get().wish,'超时后重试')
  assert.equal(elements.lantern.open,false)
  assert.equal(lens.beams.length,1)
  assert.equal(lens.beams[0].city,'成都')
  assert.equal(lens.guides.events.includes('lamp'),true)
  const feed=await workerApi('lights')
  assert.equal(feed.total,1)
  assert.equal(feed.events.length,1)
  assert.equal(feed.events[0].wish,null)
  assert.match(elements.litCount.textContent,/1 次点灯/)
})
