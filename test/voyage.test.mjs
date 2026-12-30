import {test} from 'node:test'
import assert from 'node:assert/strict'
import {START,END,position,newYear,schedule} from '../public/voyage.mjs'
import {stations} from '../public/stations.mjs'
import {cities} from '../public/cities.mjs'
import {localTime} from '../public/moments.mjs'
import {Timeline} from '../public/time.mjs'
import {TARGET_MS} from '../server.mjs'
const score=schedule(stations)
const names=g=>g.places.map(p=>p.city)
test('UTC interval, Auckland summer time and non-integral offsets',()=>{
  assert.equal(END-START,25*3600000)
  assert.equal(position(score,START-60000),null)
  assert.equal(position(score,START-1),null)
  assert.equal(position(score,START).place.city,'基里蒂马蒂岛')
  for(const [zone,time] of Object.entries({
    'Pacific/Chatham':'12-31T10:15','Pacific/Auckland':'12-31T11:00',
    'Australia/Adelaide':'12-31T13:30','Australia/Eucla':'12-31T15:15',
    'Asia/Kathmandu':'12-31T18:15','Asia/Kolkata':'12-31T18:30',
    'America/St_Johns':'01-01T03:30','Pacific/Marquesas':'01-01T09:30',
    'Pacific/Pago_Pago':'01-01T11:00','Pacific/Niue':'01-01T11:00'
  }))assert.equal(new Date(newYear(zone)).toISOString().slice(5,16),time,zone)
  assert.throws(()=>newYear('Missing/Place'),RangeError)
})
test('station and lamp coordinates match, local clocks roll over at the score cue',()=>{
  assert.equal(new Set(stations.map(p=>p.city)).size,stations.length)
  for(const p of stations){
    const lamp=cities.find(c=>c.city===p.city)
    assert.equal(lamp.lon,p.lon,p.city)
    assert.equal(lamp.lat,p.lat,p.city)
    assert.equal(lamp.en,p.en,p.city)
    const n=newYear(p.zone)
    assert.equal(localTime(p.city,n-1).clock,'23:59')
    assert.equal(localTime(p.city,n).clock,'00:00')
    assert.equal(localTime(p.city,n).date,'2027.01.01')
  }
})
test('groups light together and the camera visits each station before the next cue',()=>{
  assert.deepEqual(names(position(score,START+3600000).group),['奥克兰','汤加塔布岛'])
  assert.equal(TARGET_MS,newYear('Asia/Shanghai'))
  const {group}=position(score,TARGET_MS)
  assert.deepEqual(names(group),['成都','北京','新加坡'])
  assert.deepEqual(names(score.at(-1)),['帕果帕果','纽埃'])
  assert.equal(score.at(-1).at,END)
  assert.equal(position(score,END-1).place.city,'纽埃')
  assert.equal(position(score,END),null)
  for(const [i,g] of score.entries()){
    assert.ok(g.hold>=20000&&g.hold<=40000)
    assert.ok(g.until<=(score[i+1]?.start??END))
    for(const [j,p] of g.places.entries()){
      assert.equal(position(score,g.start+g.hold*j).place,p)
      assert.equal(position(score,g.start+g.hold*(j+1)-1).place,p)
    }
  }
})
test('late joins and replays are deterministic and browsing never moves the score',()=>{
  const line=new Timeline(0)
  for(let t=START;t<END;t+=29753){
    const p=position(score,t)
    assert.ok(p.progress>=0&&p.progress<1)
    assert.ok(Number.isFinite(p.fraction)&&p.fraction>=0&&p.fraction<=1)
    line.seek(t-86400000,t)
    assert.notEqual(line.read(t),t)
    assert.deepEqual(position(score,t),p)
  }
  assert.deepEqual(position(schedule(stations),TARGET_MS+33000),position(score,TARGET_MS+33000))
})
