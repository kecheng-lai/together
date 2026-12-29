import {DatabaseSync} from 'node:sqlite'
import {mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {cities} from '../public/cities.mjs'

export function openLights(dir){
  if(dir)mkdirSync(dir,{recursive:true,mode:0o700})
  const db=new DatabaseSync(dir?join(dir,'lights.sqlite'):':memory:')
  db.exec(`PRAGMA busy_timeout=2000;
    CREATE TABLE IF NOT EXISTS lamps(
      seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL, nonce TEXT UNIQUE NOT NULL,
      city TEXT NOT NULL, lon REAL NOT NULL, lat REAL NOT NULL, at INTEGER NOT NULL,
      wish TEXT NOT NULL, approved INTEGER NOT NULL DEFAULT 0);
    CREATE INDEX IF NOT EXISTS places ON lamps(city);`)
  // Upgrade pre-activity databases in place. Existing wish approvals never grant
  // permission to publish another field.
  if(!db.prepare('PRAGMA table_info(lamps)').all().some(c=>c.name==='activity')){
    db.exec(`BEGIN;
      ALTER TABLE lamps ADD COLUMN activity TEXT NOT NULL DEFAULT '';
      ALTER TABLE lamps ADD COLUMN reviewed INTEGER NOT NULL DEFAULT 0;
      COMMIT;`)
  }
  db.exec('CREATE INDEX IF NOT EXISTS published ON lamps(seq) WHERE reviewed=1')
  const stories=db.prepare(`SELECT id,city,activity,at FROM lamps
    WHERE reviewed=1 AND activity<>'' ORDER BY seq DESC LIMIT 120`)
  const fields='id,city,lon,lat,CASE WHEN approved=1 THEN wish ELSE NULL END AS wish'
  const existing=db.prepare('SELECT '+fields+' FROM lamps WHERE nonce=?')
  const insert=db.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity) VALUES(?,?,?,?,?,?,?,?)')
  const recent=db.prepare('SELECT '+fields+' FROM lamps ORDER BY seq DESC LIMIT 20')
  const older=db.prepare('SELECT '+fields+' FROM lamps WHERE seq BETWEEN ? AND ?')
  const summary=db.prepare('SELECT city,lon,lat,count(*) AS count FROM lamps GROUP BY city,lon,lat')
  let snapshot,expires=0
  return {
    close:()=>db.close(),
    feed(){
      if(snapshot&&performance.now()<expires)return snapshot
      const places=summary.all()
      const total=places.reduce((n,p)=>n+p.count,0)
      const events=recent.all()
      if(total>20){
        const start=1+Math.floor(Math.random()*Math.max(1,total-31))
        events.push(...older.all(start,Math.min(start+11,total-20)))
      }
      expires=performance.now()+3000
      return snapshot={places,total,events,stories:stories.all()}
    },
    add({city,wish,key,activity=''},at){
      const place=cities.find(p=>p.city===city)
      if(!place||!/^[0-9a-f]{32}$/.test(key)||[...wish].length>42||[...activity].length>42||
        /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069<>]/u.test(wish+activity))return null
      const hash=createHash('sha256').update(key).digest('hex')
      const prior=existing.get(hash)
      if(prior)return {event:prior,repeated:true}
      insert.run(randomUUID(),hash,city,place.lon,place.lat,at,wish.trim(),activity.trim())
      snapshot=null
      return {event:existing.get(hash),repeated:false}
    }
  }
}
