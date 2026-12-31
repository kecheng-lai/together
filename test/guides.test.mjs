import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cast,choices,scripts,rollover,earthTime} from '../public/dialogue.mjs'
import {guides} from '../public/guides.mjs'
import {START,END} from '../public/voyage.mjs'

test('six complete bilingual branches and known speakers',()=>{
  assert.equal(new Set(choices.map(c=>c[0])).size,6)
  for(const [id,zh,en] of choices)assert.ok(scripts[id]?.length&&zh&&en)
  for(const script of Object.values(scripts))for(const line of script){
    assert.ok(cast[line.who])
    assert.ok(line.read||line.text.length===2&&line.text.every(Boolean))
  }
})
test('live radio clock is distinct from a historical view, including simultaneous midnights',()=>{
  assert.match(earthTime(START),/成都 18:00，伦敦 10:00，纽约 05:00/)
  assert.match(rollover(START-1),/还在等/)
  assert.match(rollover(START),/基里蒂马蒂岛已经/)
  assert.match(rollover(START+15*60000),/查塔姆群岛/)
  assert.match(rollover(START+3600000),/奥克兰、汤加塔布岛/)
  assert.match(rollover(END),/所有人/)
  assert.equal(scripts.clock[0].read({now:START,time:0}),earthTime(START))
})
test('radio only speaks on confirmed lamp, remembers teaching, stays quiet when muted and resumes at the outpost',t=>{
  const nodes=new Map(),memory=new Map()
  const node=()=>({classList:{toggle(){}},dataset:{},style:{setProperty(){}},append(){},replaceChildren(){},
    lastElementChild:{},setAttribute(){},removeAttribute(){},querySelector(){return {}}})
  const el=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id)}
  globalThis.document={body:node(),getElementById:el,createElement:node}
  globalThis.matchMedia=()=>({matches:true})
  globalThis.localStorage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)}
  t.after(()=>{for(const k of ['document','matchMedia','localStorage'])delete globalThis[k]})
  el('coda').hidden=true
  const lens={now:START,z:0}
  let radio=guides(lens)
  let clock=performance.now()
  function finish(){
    const current=radio.cue
    for(let i=0;i<450&&radio.cue===current;i++){
      radio.tick(clock+=100)
      if(!el('nextLine').hidden)el('nextLine').onclick()
    }
    assert.notEqual(radio.cue,current)
  }
  radio.begin()
  radio.tick(1)
  const cue=()=>el('flight').dataset.cue
  assert.equal(cue(),'orbit')
  radio.event('time')
  assert.equal(cue(),'time')
  finish()
  radio.event('time')
  assert.equal(el('radio').hidden,true)
  radio.event('lamp')
  radio.tick(2,true)
  assert.equal(el('radio').hidden,true)
  radio.tick(3)
  assert.equal(cue(),'lamp')
  finish()
  radio.event('lamp')
  radio.tick(4)
  assert.equal(el('radio').hidden,true)
  radio.event('moon')
  finish()
  radio.event('landed')
  el('nextLine').onclick()
  assert.equal(lens.pose,'chat')
  for(let i=0;i<26;i++)radio.tick(clock+=100)
  el('nextLine').onclick()
  assert.equal(lens.pose,'work')
  radio.event('leave')
  radio=guides(lens)
  radio.begin()
  radio.event('landed')
  assert.equal(lens.pose,'work')
  assert.equal(el('muteLine').hidden,true)
  finish()
  assert.equal(cue(),'choices')
  el('muteLine').onclick()
  radio.event('leave')
  radio.event('landed')
  assert.equal(el('radio').hidden,true)
  el('call').onclick()
  assert.equal(cue(),'choices')
})
