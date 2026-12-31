import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Timeline} from '../public/time.mjs'
import {guides} from '../public/guides.mjs'
import {observatory} from '../public/observatory.mjs'
import {tour} from '../public/tour.mjs'
import {stations} from '../public/stations.mjs'
import {schedule,newYear,START} from '../public/voyage.mjs'
import {records,memories,firstDay,lastMidnight,date,stamp,day,nextOpen,questions} from '../public/logbook.mjs'
import {broadcast,islands} from '../public/airtime.mjs'
import {stationLines} from '../public/station-lines.mjs'
import {sonnet} from '../public/sonnet.mjs'

const target=newYear('Asia/Shanghai')
function theatre(t,reduced=true,previousGuides){
  const els=new Map(),local=new Map(),session=new Map()
  if(previousGuides)local.set('together.guides.1',JSON.stringify(previousGuides))
  function node(tag){
    return {tag,children:[],dataset:{},style:{setProperty(){}},classList:{add(){},remove(){},toggle(){}},
      setAttribute(){},removeAttribute(){},querySelector(s){return s==='input[type=date]'?this.children.find(e=>e.type==='date'):{}},
      replaceChildren(){this.children=[]},lastElementChild:{},validity:{valid:true},value:'',
      append(...els){this.children.push(...els)},showModal(){this.open=true},close(){this.open=false}}
  }
  function $(id){if(!els.has(id))els.set(id,node(id));return els.get(id)}
  const storage=m=>({getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)})
  globalThis.document={body:node(),getElementById:$,createElement:node,querySelector:()=>$('paper').open?$('paper'):null}
  globalThis.matchMedia=()=>({matches:reduced})
  globalThis.localStorage=storage(local)
  globalThis.sessionStorage=storage(session)
  t.after(()=>{for(const key of ['document','matchMedia','localStorage','sessionStorage'])delete globalThis[key]})
  $('coda').hidden=true
  const lens={z:0,lat:0,lon:0,revision:0,now:target-400000,target,go(z){this.z=z},beams:[]}
  const line=new Timeline(stamp(firstDay)),radio=lens.guides=guides(lens)
  const voyage=tour(lens,()=>line.home())
  const story=lens.story=observatory(lens,line,voyage,()=>{},()=>{})
  function frame(at,ms=performance.now()){
    lens.now=at
    story.tick(at,ms)
    voyage.tick(at,ms)
    story.timeTick(at,ms,false)
    radio.tick(ms,!!lens.touring)
  }
  function choose(key){
    const item=$('answers').children.find(b=>b.dataset.choice===key)
    assert.ok(item,'missing '+key+' in '+radio.cue)
    item.onclick()
  }
  let clock=performance.now()
  function tick(){radio.tick(clock+=100)}
  function nextLine(){
    const cue=radio.cue,copy=$('speech').lastElementChild.textContent
    for(let i=0;i<160&&radio.cue===cue&&$('speech').lastElementChild.textContent===copy;i++)tick()
  }
  function advance(){
    const cue=radio.cue
    for(let i=0;i<1800&&radio.cue===cue;i++){
      tick()
      if(!$('nextLine').hidden)$('nextLine').onclick()
    }
    assert.notEqual(radio.cue,cue)
  }
  return {lens,story,radio,line,frame,choose,advance,nextLine,tick,$,voyage,session,local}
}

test('first connection waits, all six questions reveal a readable sonnet, then depart',t=>{
  const {radio,choose,advance,$}=theatre(t)
  let count=0
  radio.connect(()=>count++)
  for(let ms=0;ms<15000;ms+=100)radio.tick(ms)
  assert.equal(radio.cue,'opening')
  assert.equal($('speech').lastElementChild.textContent,'喂——有人看得到吗？')
  $('respond').onclick()
  advance()
  for(const [key] of questions){
    assert.ok(!$('answers').children.some(b=>b.dataset.choice==='maker'))
    choose(key)
    advance()
    if(key==='origin')advance()
  }
  choose('maker')
  advance()
  choose('read')
  assert.ok($('paper').open)
  assert.equal($('paperNote').textContent,'我们的人类伙伴')
  assert.equal(sonnet.split('\n').filter(Boolean).length,14)
  $('paperCancel').onclick()
  advance()
  choose('earth')
  assert.equal(count,1)
})
for(const windowShot of [false,true])for(const muted of [false,true]){
  test(`returning visitor sees the full opening before departure (window=${windowShot}, muted=${muted})`,t=>{
    const {radio,choose,advance,nextLine,$,lens,local}=theatre(t,true,{muted,seen:['opening','contact27']})
    let departures=0
    radio.connect(()=>departures++,windowShot)
    for(let ms=0;ms<15000;ms+=100)radio.tick(ms)
    assert.equal(departures,0)
    assert.equal(lens.inStation,true)
    for(const [i,line] of stationLines.opening.entries()){
      assert.equal(radio.cue,'opening')
      assert.equal($('speech').lastElementChild.textContent,line.text[0])
      if(i===0)$('respond').onclick()
      else nextLine()
    }
    assert.equal(radio.cue,'ask')
    choose('who')
    advance()
    assert.equal(departures,0)
    choose('earth')
    assert.equal(departures,1)
    assert.equal(lens.inStation,false)
    radio.begin()
    assert.equal(radio.muted,muted)
    assert.equal(JSON.parse(local.get('together.guides.1')).muted,muted)
  })
}

test('menu shortcuts, mute and call never advance the opening',t=>{
  const {radio,$,lens,advance,choose}=theatre(t)
  let departures=0
  radio.connect(()=>departures++)
  const shortcuts=()=>{
    for(const key of ['nextLine','leaveMenu','muteLine']){
      assert.equal($(key).hidden,true)
      $(key).onclick()
    }
    $('call').onclick()
    assert.equal(departures,0)
    assert.equal(lens.inStation,true)
  }
  shortcuts()
  $('respond').onclick()
  advance()
  shortcuts()
  choose('earth')
  assert.equal(departures,1)
})

function unlocked(t){
  const app=theatre(t)
  app.lens.archive={finished:true,clear(){},seen:new Set(records.map(r=>r[0]))}
  app.story.chatWrote()
  return app
}
function beginDraft(app,i){
  const {story,choose,advance,$,frame,lens}=app
  story.menu();choose('memory');advance()
  $('confirmDay').onclick()
  const input=$('paperBody').children.at(-1)
  input.value='2007-07-07'
  input.oninput()
  assert.equal($('paperDone').disabled,false)
  $('paperDone').onclick()
  frame(lens.now)
  advance()
  choose('page'+i)
  advance()
  const fields=$('paperBody').children
  if(i===1||i===2)fields[0].value='PRIVATE'
  const pad=fields.at(-1)
  assert.equal($('paperDone').disabled,true)
  pad.value='PRIVATE';pad.oninput()
  return pad
}
test('scrubbing and the lamp menu cannot unlock the last rewind',t=>{
  const {story,line,lens,radio,frame,$,advance}=theatre(t)
  story.menu()
  assert.ok(!$('answers').children.some(b=>b.dataset.choice==='memory'))
  radio.close()
  story.moved()
  line.seek(stamp('2007-07-07'),lens.now)
  story.timeTick(lens.now,500,false)
  story.timeTick(lens.now,4500,false)
  assert.equal(radio.cue,'')
  radio.begin()
  story.lit({city:'成都'})
  frame(target-300000)
  assert.equal(radio.cue,'ready')
  advance()
  assert.ok(!$('answers').children.some(b=>b.dataset.choice==='again'))
})
test('all five drafts survive re-reading, discard spends nothing, confirmation is single-use',t=>{
  const app=unlocked(t)
  const {story,advance,$,session,local,lens,line}=app
  for(let i=0;i<memories.length;i++){
    const pad=beginDraft(app,i)
    $('paperDone').onclick()
    $('paperCancel').onclick()
    assert.equal($('paperBody').children.at(-1).value,'PRIVATE')
    $('paperCancel').onclick()
    $('paperDone').onclick()
    assert.equal(pad.value,'')
    advance()
    assert.ok(line.live)
  }
  const pad=beginDraft(app,2)
  $('paperDone').onclick()
  assert.equal(pad.value,'PRIVATE')
  $('paperDone').onclick()
  assert.equal(pad.value,'')
  assert.equal(date(line.read(lens.now)),'2007-07-07')
  advance()
  assert.ok(story.returning)
  story.timeTick(lens.now,performance.now()+5000,false)
  assert.ok(line.live)
  assert.doesNotMatch(JSON.stringify([...session,...local]),/PRIVATE|2007-07-07/)
  assert.equal(local.get('together.museum.relay11.used'),'1')
  story.menu()
  assert.ok(!$('answers').children.some(b=>b.dataset.choice==='memory'))
})
test('midnight keeps the date, draft and focus until the visitor confirms',t=>{
  const app=unlocked(t)
  const {radio,frame,story,line,$,advance,lens}=app
  const pad=beginDraft(app,1)
  frame(target+1)
  assert.ok($('paper').open)
  assert.equal(pad.value,'PRIVATE')
  assert.match($('paperClock').textContent,/新年快乐/)
  assert.equal(date(line.read(lens.now)),'2007-07-07')
  assert.ok(!lens.touring)
  $('paperDone').onclick()
  $('paperDone').onclick()
  advance()
  story.timeTick(lens.now,performance.now()+5000,false)
  advance()
  assert.equal(radio.cue,'relay-home-19')
  advance();advance()
  assert.equal(radio.cue,'relayAnswer')
  $('respond').onclick();advance()
  assert.equal(lens.inStation,false)
})
test('free mode only offers a return, personal countdown takes priority, then resumes free mode',t=>{
  const {frame,story,radio,voyage,$,lens}=theatre(t)
  radio.begin()
  voyage.exit()
  story.lit({city:'成都'})
  frame(target-300000)
  assert.equal($('returnLight').hidden,false)
  $('returnLight').onclick()
  frame(target-9000)
  assert.equal($('chime').textContent,9)
  frame(target)
  assert.equal(radio.cue,'greeting')
  assert.equal($('speech').dataset.actor,'both')
  frame(target+15000)
  assert.ok(!lens.touring)
  assert.equal(story.personal,false)
})
test('37 midnight broadcasts, no countdown on the empty islands and a finite end',t=>{
  const {frame,lens,radio}=theatre(t)
  const score=schedule(stations)
  radio.begin()
  assert.equal(score.length,37)
  assert.equal(broadcast(score,START-180001),null)
  for(const group of score){
    const n=group.at
    for(const delta of [-180000,-120000,-30000,-9900,0,60000,120001]){
      const f=broadcast(score,n+delta)
      if(delta===-9900)assert.equal(f.count,10)
      if([-120000,0,60000].includes(delta))assert.ok(f.speech.lines[0].text.every(Boolean))
      frame(n+delta)
      assert.ok(lens.touring)
      assert.ok(Number.isFinite(lens.lon))
    }
  }
  assert.equal(broadcast(score,lastMidnight-1000).count,0)
  assert.equal(broadcast(score,lastMidnight).focus,islands)
  frame(lastMidnight)
  assert.equal(radio.cue,'air')
  frame(lastMidnight+26000)
  assert.equal(lens.touring,false)
  assert.equal(records.length,17)
  for(const block of Object.values(stationLines))for(const l of block)assert.ok(l.text.every(Boolean))
})

test('first-contact replay keeps the historical date and releases the camera on exit',t=>{
  const {story,radio,choose,advance,$,line,lens}=theatre(t)
  const past=stamp('2002-01-01')
  line.seek(past,lens.now)
  radio.begin()
  story.menu()
  choose('replay')
  assert.equal(lens.inStation,true)
  assert.equal(radio.cue,'opening')
  $('respond').onclick()
  advance()
  choose('where')
  assert.match($('speech').lastElementChild.textContent,/月球观测站/)
  advance()
  choose('origin')
  advance()
  advance()
  $('leaveMenu').onclick()
  assert.equal(line.read(lens.now),past)
  assert.equal(lens.inStation,false)
  assert.equal(radio.active,false)
})

test('window questions resume the film once, without restarting the arrival flow',t=>{
  const {radio,lens,choose,advance}=theatre(t)
  let resumed=0
  radio.windowQuestions(()=>resumed++)
  choose('who')
  advance()
  assert.equal(resumed,0)
  choose('earth')
  assert.equal(resumed,1)
  assert.equal(lens.inStation,false)
})

test('inspection runs to completion before a response and pause freezes dialogue',t=>{
  const {radio,$,lens,tick,advance,choose}=theatre(t,false)
  let starts=0,pans=0
  lens.sound={key(){},start(){starts++},station(){}}
  radio.connect(()=>pans++,true)
  assert.equal($('radio').onclick,undefined)
  assert.equal($('speech').onclick,undefined)
  for(let i=0;i<55;i++)tick()
  assert.equal($('speech').lastElementChild.textContent,'喂——有人看得到吗？')
  assert.equal($('respond').hidden,true)
  $('respond').onclick()
  assert.equal(starts,0)
  for(let i=0;i<12;i++)tick()
  assert.equal($('respond').hidden,false)
  $('respond').onclick()
  $('respond').onclick()
  assert.equal(starts,1)
  $('pauseLine').onclick()
  for(let i=0;i<140;i++)tick()
  assert.equal($('speech').lastElementChild.textContent,'')
  $('pauseLine').onclick()
  for(let i=0;i<70;i++)tick()
  assert.equal($('speech').lastElementChild.textContent,'太好了！')
  advance()
  choose('who')
  advance()
  assert.equal(pans,0)
  choose('earth')
  assert.equal(pans,1)
})

for(const choice of ['today','later']){
  test('last chance remains in the station log after '+choice,t=>{
    const app=unlocked(t)
    const {advance,story,radio,choose,lens,local,line,$}=app
    line.seek(stamp('2022-11-30'),lens.now)
    story.finishHistory()
    story.timeTick(lens.now,performance.now()+3600,false)
    assert.equal(radio.cue,'relay-third-1')
    assert.ok(line.live)
    advance()
    assert.ok(lens.inStation)
    advance()
    const options=$('answers').children.map(b=>b.dataset.choice)
    assert.deepEqual(options,['past','today','later'])
    choose(choice)
    advance()
    if(choice==='today'){
      advance()
      choose('here')
      advance()
    }
    assert.ok(!lens.inStation&&!story.inStory)
    assert.ok(!local.has('together.museum.relay11.used'))
    story.menu()
    choose('memory')
    advance()
    assert.ok(story.picking)
    $('cancelDay').onclick()
    advance()
    assert.ok(line.live&&!story.inStory)
  })
}

test('a midnight greeting in a historical scene is offered once, without moving its date',t=>{
  const {lens,story,line,frame}=theatre(t)
  lens.archive={open:true}
  line.seek(stamp('1986-01-01'),lens.now)
  frame(target-2000)
  frame(target+1000)
  assert.equal(story.takeGreeting(),true)
  assert.equal(story.takeGreeting(),false)
  assert.equal(date(line.read(lens.now)),'1986-01-01')
})

test('the invitation waits for a steady globe and declining it is final',t=>{
  const {lens,frame,radio,advance,choose,$}=theatre(t)
  lens.archive={next:0}
  radio.connect(()=>radio.begin())
  for(let ms=0;ms<15000;ms+=100)radio.tick(ms)
  $('respond').onclick()
  advance()
  choose('earth')
  lens.interacting=true
  frame(target-500000,100)
  lens.interacting=false
  frame(target-490000,10100)
  frame(target-488001,12099)
  assert.equal(radio.cue,'')
  frame(target-488000,12100)
  assert.equal(radio.cue,'relayInvite')
  advance()
  choose('explore')
  frame(target-400000,100100)
  assert.equal(radio.cue,'')
})
