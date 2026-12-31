import test from 'node:test'
import assert from 'node:assert/strict'
import {stepTime,timeAtPointer} from '../public/timeline-input.mjs'
import {day,stamp} from '../public/logbook.mjs'

test('calendar steps preserve Beijing time at leap days and the year boundary',()=>{
  for(const n of [-1,1]){
    const t=stamp('2024-02-29')+5400000
    assert.equal(stepTime(t,n,'day'),t+n*day)
    assert.equal(stepTime(t,n,'year'),stamp((2024+n)+'-02-28')+5400000)
  }
  assert.equal(stepTime(stamp('2000-01-01'),-1,'year'),stamp('1999-01-01'))
})
test('ruler hit testing is relative to the canvas centre, in CSS pixels',()=>{
  const rect={left:24,width:360}
  for(const dx of [-180,-1,0,70,180])
    assert.equal(timeAtPointer(700,204+dx,rect,30),700+dx*30)
})
