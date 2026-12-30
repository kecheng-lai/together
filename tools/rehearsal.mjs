// Loopback only. A fixed cue survives navigation and is shared across tabs.
import {createServer,TARGET_MS} from '../server.mjs'
import {fileURLToPath} from 'node:url'
import {parseArgs} from 'node:util'
import {createInterface} from 'node:readline'

const {values:{at,port}}=parseArgs({options:{at:{type:'string'},port:{type:'string',default:'8792'}}})
const privateDir=fileURLToPath(new URL('../examples/',import.meta.url))
let start,cue=TARGET_MS-15000,pinned=false
function setCue(value){
  const time=Date.parse(value)
  if(!/Z$/.test(value)||!Number.isFinite(time)||time<Date.UTC(2026,10,1)||time>=Date.UTC(2027,0,3))return false
  cue=time
  start=undefined
  pinned=true
  console.log('UTC',new Date(cue).toISOString())
  return true
}
if(at!==undefined&&!setCue(at))throw Error('Use UTC e.g. --at 2026-12-31T09:59:00Z')
const server=createServer({privateDir,rehearsal:true,now:()=>{
  start??=performance.now()
  return cue+Math.floor(performance.now()-start)
}})
server.prependListener('request',req=>{
  if(!pinned&&req.method==='GET'&&req.url.split('?')[0]==='/')start=undefined
})
server.listen(Number(port),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/')
  console.log('输入 UTC 时间后重新校时。默认从北京时间零点前 15 秒开始。')
  createInterface({input:process.stdin}).on('line',value=>{
    if(!setCue(value.trim()))console.log('例如 2026-12-31T10:15:00Z')
  })
})
