// Host-only moderation. Each decision applies to just one field.
import {DatabaseSync} from 'node:sqlite'
import {openLights} from './lights.mjs'
import {fileURLToPath} from 'node:url'
const dir=new URL('../private/',import.meta.url)
openLights(fileURLToPath(dir)).close()
const db=new DatabaseSync(new URL('lights.sqlite',dir))
const [action,id,field='wish']=process.argv.slice(2)
if(!action){
  for(const row of db.prepare(`SELECT id,city,at,
    CASE WHEN approved=0 THEN wish END AS wish,
    CASE WHEN reviewed=0 THEN activity END AS activity FROM lamps
    WHERE (approved=0 AND wish<>'') OR (reviewed=0 AND activity<>'') ORDER BY seq LIMIT 100`).all())
    console.log(JSON.stringify(row))
}else if(['approve','reject'].includes(action)&&id&&['activity','wish'].includes(field)){
  const status=field==='activity'?'reviewed':'approved'
  const sql=action==='approve'?status+'=1':status+'=-1,'+field+"=''"
  console.log(db.prepare('UPDATE lamps SET '+sql+' WHERE id=? AND '+field+"<>''").run(id).changes)
}else throw Error('node tools/review.mjs [approve|reject ID [wish|activity]]')
db.close()
