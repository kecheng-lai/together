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
