import {DatabaseSync} from 'node:sqlite'
import {mkdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID,createHash} from 'node:crypto'
import {lampPlace} from './lamp-input.mjs'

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
  const migrate=name=>db.exec(readFileSync(new URL('../cloudflare/migrations/'+name+'.sql',import.meta.url),'utf8'))
  if(!db.prepare('PRAGMA table_info(lamps)').all().some(c=>c.name==='author'))migrate('0004_mail_author')
  migrate('0005_mail')
  const stories=db.prepare(`SELECT id,city,activity,at FROM lamps
    WHERE reviewed=1 AND activity<>'' ORDER BY seq DESC LIMIT 120`)
  const fields='id,city,lon,lat,CASE WHEN approved=1 THEN wish ELSE NULL END AS wish'
  const existing=db.prepare('SELECT '+fields+' FROM lamps WHERE nonce=?')
  const insert=db.prepare('INSERT INTO lamps(id,nonce,city,lon,lat,at,wish,activity,author) VALUES(?,?,?,?,?,?,?,?,?)')
  const recent=db.prepare('SELECT '+fields+' FROM lamps ORDER BY seq DESC LIMIT 20')
  const older=db.prepare('SELECT '+fields+' FROM lamps WHERE seq BETWEEN ? AND ?')
  const summary=db.prepare('SELECT city,lon,lat,count(*) AS count FROM lamps GROUP BY city,lon,lat')
  let snapshot,expires=0
  return {
    close:()=>db.close(),
    query(sql,...values){
      if(!sql.startsWith('SELECT'))snapshot=null
      return db.prepare(sql).all(...values)
    },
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
    add({city,wish,key,activity=''},at,author=null){
      const place=lampPlace({city,wish,key,activity})
      if(!place)return null
      const hash=createHash('sha256').update(key).digest('hex')
      const prior=existing.get(hash)
      if(prior)return {event:prior,repeated:true}
      insert.run(randomUUID(),hash,city,place.lon,place.lat,at,wish.trim(),activity.trim(),author)
      snapshot=null
      return {event:existing.get(hash),repeated:false}
    }
  }
}
