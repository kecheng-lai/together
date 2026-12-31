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

test('all five memory endings close only the chosen day and never store drafts or the addressee',t=>{
  const {story,line,lens,choose,$,session,local}=theatre(t)
  for(let i=0;i<memories.length;i++){
    const d=date(lens.now-(i+1)*day)
    for(const send of [false,true]){
      story.menu();choose('memory');choose('page'+i)
      const fields=$('paperBody').children
      if(fields.length>1)fields[0].value='PRIVATE'
      fields.at(-1).value=d
      fields.at(-1).oninput()
      assert.equal($('paperDone').disabled,false)
      $('paperDone').onclick()
      const pad=$('paperBody').children.at(-1)
      assert.equal($('paperDone').disabled,true)
      pad.value='PRIVATE';pad.oninput()
      $(send?'paperDone':'paperCancel').onclick()
      assert.equal(pad.value,'')
      assert.equal(story.closed.has(d),send)
      assert.equal(story.returning,send)
      story.timeTick(lens.now,performance.now()+5000,false)
      assert.equal(line.live,send)
    }
  }
  assert.equal(story.closed.size,5)
  assert.doesNotMatch(JSON.stringify([...session,...local]),/PRIVATE/)
  const end=stamp(date(lens.now))
  assert.equal(nextOpen(end-day,1,story.closed,line.min,lens.now),end)
  assert.equal(nextOpen(end-day,-1,story.closed,line.min,lens.now),end-5*day-1)
})
test('local midnight never closes a draft or enters the tour, greeting waits for return',t=>{
  const {radio,frame,story,line,choose,$,advance,lens}=theatre(t)
  radio.begin()
  story.lit({city:'成都'})
  frame(target-300000)
  assert.equal(radio.cue,'ready')
  advance()
  choose('again');advance();choose('page2')
  $('paperDone').onclick()
  const pad=$('paperBody').children.at(-1)
  pad.value='unsent'
  frame(target+1)
  assert.ok($('paper').open)
  assert.equal(pad.value,'unsent')
  assert.equal(line.live,false)
  assert.ok(!lens.touring)
  $('paperCancel').onclick()
  assert.equal(radio.cue,'saved')
  assert.equal(story.closed.size,0)
  assert.ok(line.live)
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
