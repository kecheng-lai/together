// Host-only moderation. There is intentionally no public moderation endpoint.
import {DatabaseSync} from 'node:sqlite'
const db=new DatabaseSync(new URL('../private/lights.sqlite',import.meta.url))
const [action,id]=process.argv.slice(2)
if(!action){
  for(const row of db.prepare("SELECT id,city,wish FROM lamps WHERE approved=0 AND wish<>'' ORDER BY seq LIMIT 100").all())
    console.log(JSON.stringify(row))
}else if(['approve','reject'].includes(action)&&id){
  const sql=action==='approve'?'approved=1':"approved=-1,wish=''"
  console.log(db.prepare('UPDATE lamps SET '+sql+' WHERE id=?').run(id).changes)
}else throw Error('node tools/review.mjs [approve|reject ID]')
db.close()
