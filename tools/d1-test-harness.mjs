// Test-only D1 adapter over an isolated node:sqlite database. It mirrors the
// parts of D1 the public Worker uses: batch is one transaction and statements
// expose first/all/run with D1-shaped result metadata.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const migrationsDir=fileURLToPath(new URL('../cloudflare/migrations/',import.meta.url))

export function applyMigrations(db){
  // D1 tracks applied migrations. ALTER TABLE must not run twice on reopen.
  db.exec('CREATE TABLE IF NOT EXISTS applied_migrations(name TEXT PRIMARY KEY)')
  for(const name of readdirSync(migrationsDir).filter(name=>name.endsWith('.sql')).sort()){
    if(db.prepare('SELECT 1 FROM applied_migrations WHERE name=?').get(name))continue
    db.exec(readFileSync(join(migrationsDir,name),'utf8'))
    db.prepare('INSERT INTO applied_migrations VALUES(?)').run(name)
  }
}

export function openD1(db,{failing=()=>false}={}){
  const check=()=>{if(failing())throw new Error('D1 unavailable')}
  function run(sql,values){
    check()
    const stmt=db.prepare(sql)
    if(/^\s*(?:SELECT|PRAGMA|WITH|EXPLAIN|VALUES)\b/i.test(sql)){
      const results=stmt.all(...values)
      return {results,success:true,meta:{changes:0,last_row_id:0}}
    }
    const info=stmt.run(...values)
    return {results:[],success:true,meta:{changes:Number(info.changes),last_row_id:Number(info.lastInsertRowid)}}
  }
  return {
    prepare(sql){
      check()
      let values=[]
      const statement={
        bind(...next){values=next;return statement},
        async first(column){
          const result=run(sql,values),row=result.results[0]??null
          return column===undefined||row===null?row:row[column]
        },
        async all(){return run(sql,values)},
        async run(){return run(sql,values)},
        _run(){return run(sql,values)}
      }
      return statement
    },
    async batch(statements){
      check()
      db.exec('BEGIN IMMEDIATE')
      try{
        const results=statements.map(statement=>statement._run())
        db.exec('COMMIT')
        return results
      }catch(error){
        try{db.exec('ROLLBACK')}catch{}
        throw error
      }
    }
  }
}

export function openTestDatabase(path=':memory:'){
  const db=new DatabaseSync(path)
  applyMigrations(db)
  return db
}
