import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import worker from '../cloudflare/worker.mjs'
import {TARGET_MS} from '../server.mjs'

test('Cloudflare public edition: no identity/letter service, same unlock timestamp',async()=>{
  const get=path=>worker.fetch(new Request('https://example.org/api/'+path),{})
  assert.equal((await (await get('time')).json()).target,TARGET_MS)
  for(const path of ['identify','letter'])assert.equal((await get(path)).status,404)
})

test('D1 statements on isolated SQLite: server coordinates, idempotency, separate approvals',async t=>{
  const db=new DatabaseSync(':memory:')
  t.after(()=>db.close())
  db.exec(readFileSync(new URL('../cloudflare/migrations/0001_lamps.sql',import.meta.url),'utf8'))
  const limit=()=>({success:true})
  const env={READS:{limit},WRITES:{limit},DB:{
    prepare(sql){
      const stmt=db.prepare(sql)
      return {values:[],bind(...values){this.values=values;return this},execute(){
        if(sql.startsWith('INSERT'))return {meta:stmt.run(...this.values)}
        return {results:stmt.all(...this.values)}
      }}
    },batch:statements=>statements.map(s=>s.execute())
  }}
  const url='https://example.org/api/lights'
  const send=(data,origin='https://example.org')=>worker.fetch(new Request(url,data?{
    method:'POST',body:JSON.stringify(data),headers:{Origin:origin,'Content-Type':'application/json'}
  }:{}),env)
  const body={key:'0'.repeat(32),city:'纽埃',wish:'test-wish',activity:'test-activity'}
  for(const extra of [{lon:1},{approved:1},{activity:'<invalid>'},{key:123},{at:0}])
    assert.equal((await send({...body,...extra})).status,400)
  assert.equal((await send(body,'https://other.example')).status,403)
  assert.equal((await (await send(body)).json()).repeated,false)
  assert.equal((await (await send(body)).json()).repeated,true)
  const feed=await (await send()).json()
  assert.equal(feed.total,1)
  assert.equal(feed.events[0].lon,-169.92)
  assert.doesNotMatch(JSON.stringify(feed),/test-wish|test-activity|nonce/)
  db.exec('UPDATE lamps SET reviewed=1')
  await send(body)
  const approved=await (await send()).json()
  assert.equal(approved.stories[0].activity,body.activity)
  assert.equal(approved.events[0].wish,null)
  env.WRITES.limit=()=>({success:false})
  assert.equal((await send(body)).status,429)
})
