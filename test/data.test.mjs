import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Orbit} from '../public/orbit.mjs'
import {createServer,TARGET_MS} from '../server.mjs'
test('JPL Horizons DE441 交叉核对 DE440s 表',async()=>{
  const bytes=await readFile(new URL('../public/orbit.bin',import.meta.url))
  const orbit=new Orbit(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength))
  const end=orbit.at(TARGET_MS)
  assert.ok(Math.abs(end.s-orbit.at(TARGET_MS-365*86400000).s-939207272.701)<1)
  assert.ok(Math.abs(end.s-orbit.at(TARGET_MS-48*3600000).s-5232994.471)<1)
  assert.ok(Math.abs(end.speed-30.286796)<.001)
  assert.ok(Math.abs(end.x+24548695.701)<1)
})
test('显式 HTTPS 站点仅允许指定来源的浏览器读信',async t=>{
  const server=createServer({expectedOrigin:'https://example.test'})
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>server.close())
  const http=await import('node:http')
  const status=origin=>new Promise((resolve,reject)=>{
    http.get({host:'127.0.0.1',port:server.address().port,path:'/api/time',headers:{host:'example.test',origin}},res=>{
      res.resume();resolve(res.statusCode)
    }).on('error',reject)
  })
  assert.equal(await status('https://example.test'),200)
  assert.equal(await status('http://example.test'),403)
})
