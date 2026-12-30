import {MailError, visitor, readMail, writeMail} from '../tools/mail.mjs'
import {presenceChange, summary, purge} from '../tools/presence.mjs'
// Public edition. There is deliberately no recipient or letter binding here.
import {lampPlace} from '../tools/lamp-input.mjs'
const target=Date.parse('2026-12-31T16:00:00Z')
const MAX_BODY_BYTES=4096
const CACHE_MS=3000
const STALE_MS=60000
const fields='id,city,lon,lat,CASE WHEN approved=1 THEN wish ELSE NULL END AS wish'
const errorNames={
  400:'bad_request',403:'forbidden',404:'not_found',405:'method_not_allowed',
  413:'payload_too_large',415:'unsupported_media_type',429:'slow_down',503:'unavailable'
}
const json=(value,status=200,extra={})=>Response.json(value,{status,headers:{
  'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra
}})
const fail=(status,extra={})=>json({error:errorNames[status]??'error'},status,extra)

function isJsonContentType(header){
  if(typeof header!=='string')return false
  const [mediaType,...parameters]=header.split(';')
  if(mediaType.trim().toLowerCase()!=='application/json')return false
  for(const parameter of parameters){
    const index=parameter.indexOf('=')
    if(index===-1)continue
    const key=parameter.slice(0,index).trim().toLowerCase()
    if(key!=='charset')continue
    const value=parameter.slice(index+1).trim().replace(/^"|"$/g,'').toLowerCase()
    if(value!=='utf-8'&&value!=='utf8')return false
  }
  return true
}

async function readJson(request){
  if(!isJsonContentType(request.headers.get('Content-Type')))return {error:415}
  const declared=request.headers.get('Content-Length')
  if(declared!==null&&/^\d+$/.test(declared)&&Number(declared)>MAX_BODY_BYTES)return {error:413}
  if(!request.body)return {error:400}
  const reader=request.body.getReader()
  const bytes=new Uint8Array(MAX_BODY_BYTES)
  let length=0
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      if(length+value.length>MAX_BODY_BYTES){
        await reader.cancel().catch(()=>{})
        return {error:413}
      }
      bytes.set(value,length)
      length+=value.length
    }
  }catch{return {error:400}}
  let data
  try{data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)))}
  catch{return {error:400}}
  return {data}
}

async function add(request,db,now,author){
  const parsed=await readJson(request)
  if(parsed.error)return fail(parsed.error)
  const data=parsed.data
  const place=lampPlace(data)
  if(!place)return fail(400)
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data.key))
  const nonce=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
  // D1 batch is one transaction. The unique nonce decides the winner; the
  // following SELECT returns the stored record for both new and repeated keys.
  const [write,read]=await db.batch([
    db.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity,author) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(nonce) DO NOTHING')
      .bind(crypto.randomUUID(),nonce,place.city,place.lon,place.lat,now(),data.wish.trim(),(data.activity??'').trim(),data.wish.trim()||data.activity?.trim()?author:null),
    db.prepare('SELECT '+fields+' FROM lamps WHERE nonce=?').bind(nonce)
  ])
  const event=read.results[0]
  if(!event)throw new Error('Missing lamp confirmation')
  return json({event,repeated:!write.meta.changes})
}

// One batch is one D1 read transaction, so the summary, recent events, history
// sample and stories describe the same snapshot even while another visitor
// writes. OFFSET uses SQLite's random() over the rows older than the latest 20;
// total still comes from the full summary and is not truncated by either LIMIT.
async function readFeed(db){
  const [places,recent,older,stories]=(await db.batch([
    db.prepare('SELECT city,lon,lat,count(*) AS count FROM lamps GROUP BY city,lon,lat'),
    db.prepare('SELECT '+fields+' FROM lamps ORDER BY seq DESC LIMIT 20'),
    db.prepare('SELECT '+fields+' FROM lamps WHERE seq < (SELECT min(seq) FROM (SELECT seq FROM lamps ORDER BY seq DESC LIMIT 20)) ORDER BY seq LIMIT 12 OFFSET (abs(random()) % max(1, (SELECT count(*) FROM lamps) - 31))'),
    db.prepare("SELECT id,city,activity,at FROM lamps WHERE reviewed=1 AND activity<>'' ORDER BY seq DESC LIMIT 120")
  ])).map(x=>x.results)
  return {places,total:places.reduce((n,p)=>n+p.count,0),events:recent.concat(older),stories}
}

export function createWorker({now=Date.now}={}){
  // Each isolate gets its own snapshot. A small D1 revision row (bumped by the
  // migration triggers in the same transaction as every lamp change) lets any
  // isolate detect writes and moderation by other isolates on its next read.
  let cached=null
  async function feed(db){
    const t=now()
    let version=null
    try{
      const row=await db.prepare('SELECT version FROM feed_meta WHERE id=1').first()
      version=row?.version??null
    }catch{
      // Old deployment without 0002 can still read directly. During a D1 outage,
      // serve only a recently verified snapshot; never invent counts.
      if(cached&&t<=cached.staleUntil)return json(cached.body)
      return json(await readFeed(db))
    }
    if(version!==null&&cached&&cached.version===version&&t<cached.until)return json(cached.body)
    let body
    try{body=await readFeed(db)}
    catch(error){
      if(cached&&t<=cached.staleUntil)return json(cached.body)
      throw error
    }
    if(version!==null)cached={version,body,until:t+CACHE_MS,staleUntil:t+STALE_MS}
    return json(body)
  }
  return {async scheduled(_event,env){
    await env.DB.prepare(purge).bind(now()).run()
  }, async fetch(request,env){
    const {pathname,origin,protocol,searchParams}=new URL(request.url)
    const read=request.method==='GET'
    const source=request.headers.get('Origin')
    if((source||!read)&&source!==origin)return fail(403)
    const fetchSite=request.headers.get('Sec-Fetch-Site')
    if(fetchSite&&fetchSite!=='same-origin'&&fetchSite!=='none')return fail(403)
    if(pathname==='/api/time')return read?json({now:now(),target}):fail(405,{Allow:'GET'})
    if(!['/api/lights','/api/presence','/api/mail'].includes(pathname))return fail(404)
    if(!read&&request.method!=='POST')return fail(405,{Allow:'GET, POST'})
    try{
      const bucket=read?env?.READS:env?.WRITES
      if(!bucket||typeof bucket.limit!=='function')return fail(503)
      const key=request.headers.get('CF-Connecting-IP')??'local'
      if(!(await bucket.limit({key})).success)return fail(429,{'Retry-After':'60'})
      const loadShard=async index=>{
        const asset=await env.ASSETS.fetch(new URL('/places/'+index+'.bin',origin).href)
        if(!asset.ok)throw Error('Place index unavailable')
        return asset.body
      }
      const identity=issue=>visitor(request.headers.get('Cookie'),protocol==='https:',issue)
      if(pathname==='/api/mail'){
        const {author,cookie}=await identity(read)
        const query=async(sql,...args)=>{
          const stmt=env.DB.prepare(sql)
          return (await (args.length?stmt.bind(...args):stmt).all()).results
        }
        if(read)return json(await readMail(query,author,searchParams),200,cookie?{'Set-Cookie':cookie}:{})
        const parsed=await readJson(request)
        if(parsed.error)return fail(parsed.error)
        return json(await writeMail(query,author,parsed.data,now(),loadShard))
      }
      if(pathname==='/api/presence'){
        const time=now()
        if(read){
          const result=await env.DB.prepare(summary).bind(time,time).all()
          return json({places:result.results})
        }
        const parsed=await readJson(request)
        if(parsed.error)return fail(parsed.error)
        const change=await presenceChange(parsed.data,time,loadShard)
        if(!change)return fail(400)
        await env.DB.prepare(change.sql).bind(...change.args).run()
        return json({ok:true})
      }
      if(read)return await feed(env.DB)
      const response=await add(request,env.DB,now,(await identity(false)).author)
      if(response.ok)cached=null
      return response
    }catch(error){return fail(error instanceof MailError?error.status:503)}
  }}
}

export default createWorker()
