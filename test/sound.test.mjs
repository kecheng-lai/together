import test from 'node:test'
import assert from 'node:assert/strict'
import {soundtrack} from '../public/sound.mjs'

test('one looping recording spans answer, station, film, mute and Earth',async t=>{
  const listeners={},played=[],music={duration:115}
  const button={getAttribute(k){return this[k]},setAttribute(k,v){this[k]=v}}
  let fetched=0,context
  class Node {
    gain={setTargetAtTime(){}}
    frequency={}
    connect(to){return to}
    start(){played.push(this)}
  }
  class Context {
    constructor(){context=this}
    state='running'
    currentTime=1
    sampleRate=8000
    createBuffer(n,size){return {getChannelData:()=>new Float32Array(size)}}
    createBufferSource(){return new Node()}
    createBiquadFilter(){return new Node()}
    createGain(){return new Node()}
    decodeAudioData(){return music}
    async suspend(){this.state='suspended'}
    async resume(){this.state='running'}
  }
  const oldFetch=globalThis.fetch
  t.after(()=>{delete globalThis.document;delete globalThis.window;globalThis.fetch=oldFetch})
  globalThis.window={AudioContext:Context}
  globalThis.document={addEventListener(k,fn){listeners[k]=fn}}
  globalThis.fetch=async url=>{
    fetched++
    assert.match(url.pathname,/window\/contact.mp3$/)
    return {ok:true,arrayBuffer:()=>new ArrayBuffer(1)}
  }
  const s=soundtrack(button)
  listeners.pointerdown()
  await new Promise(r=>setImmediate(r))
  assert.equal(played.length,1) // Room tone only.
  s.station(true)
  s.start()
  await new Promise(r=>setImmediate(r))
  s.key();s.key()
  assert.equal(played.length,3)
  button.onclick()
  assert.ok(s.muted)
  context.currentTime++
  s.key()
  assert.equal(played.length,3)
  button.onclick()
  s.station(false);s.start();s.start()
  document.hidden=true;listeners.visibilitychange()
  assert.equal(context.state,'suspended')
  document.hidden=false;listeners.visibilitychange()
  await new Promise(r=>setImmediate(r))
  assert.equal(context.state,'running')
  assert.equal(fetched,1)
  const tracks=played.filter(x=>x.buffer===music)
  assert.equal(tracks.length,1)
  assert.equal(tracks[0].loop,true)
  assert.ok(tracks[0].loopEnd>113&&tracks[0].loopEnd<115)
})
