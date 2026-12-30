// Public edition. There is deliberately no recipient or letter binding here.
import {lampPlace} from '../tools/lamp-input.mjs'
const target=Date.parse('2026-12-31T16:00:00Z')
const fields='id,city,lon,lat,CASE WHEN approved=1 THEN wish ELSE NULL END AS wish'
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})
const fail=status=>json({error:'unavailable'},status)
async function add(request,db){
  if(!request.headers.get('Content-Type')?.match(/^application\/json(?:;|$)/i))return fail(415)
  if(!request.body)return fail(400)
  const reader=request.body.getReader()
  const bytes=new Uint8Array(4096)
  let length=0
  while(true){
    const {done,value}=await reader.read()
    if(done)break
    if(length+value.length>bytes.length){await reader.cancel();return fail(413)}
    bytes.set(value,length)
    length+=value.length
  }
  let data
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)))}
  catch{return fail(400)}
  const place=lampPlace(data)
  if(!place)return fail(400)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.key))
  const nonce=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  const [write,read]=await db.batch([
    db.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(nonce) DO NOTHING')
      .bind(crypto.randomUUID(),nonce,place.city,place.lon,place.lat,Date.now(),data.wish.trim(),(data.activity??'').trim()),
    db.prepare('SELECT '+fields+' FROM lamps WHERE nonce=?').bind(nonce)
  ])
  return json({event:read.results[0],repeated:!write.meta.changes})
}
let cached,until=0
async function feed(db){
  if(cached&&Date.now()<until)return json(cached)
  const [places,recent,older,stories]=(await db.batch([
    db.prepare('SELECT city,lon,lat,count(*) AS count FROM lamps GROUP BY city,lon,lat'),
    db.prepare('SELECT '+fields+' FROM lamps ORDER BY seq DESC LIMIT 20'),
    db.prepare('SELECT '+fields+' FROM lamps WHERE seq <= (SELECT max(seq)-20 FROM lamps) ORDER BY seq LIMIT 12'),
    db.prepare("SELECT id,city,activity,at FROM lamps WHERE reviewed=1 AND activity<>'' ORDER BY seq DESC LIMIT 120")
  ])).map(x=>x.results)
  cached={places,total:places.reduce((n,p)=>n+p.count,0),events:recent.concat(older),stories}
  until=Date.now()+3000
  return json(cached)
}
export default {
  async fetch(request,env){
    const {pathname,origin}=new URL(request.url)
    const read=request.method==='GET'
    const source=request.headers.get('Origin')
    if((source||!read)&&source!==origin)return fail(403)
    if(request.headers.get('Sec-Fetch-Site')==='cross-site')return fail(403)
    if(pathname==='/api/time')return read?json({now:Date.now(),target}):fail(405)
    if(pathname!=='/api/lights')return fail(404)
    if(!read&&request.method!=='POST')return fail(405)
    try{
      const key=request.headers.get('CF-Connecting-IP')??'local'
      if(!(await (read?env.READS:env.WRITES).limit({key})).success)return fail(429)
      if(read)return await feed(env.DB)
      const response=await add(request,env.DB)
      if(response.ok)until=0
      return response
    }catch{return fail(503)}
  }
}
