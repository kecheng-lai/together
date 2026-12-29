// Local demonstration only. It reads two fictional examples, never private/.
import {createServer,TARGET_MS} from '../server.mjs'
import {fileURLToPath} from 'node:url'

const privateDir=fileURLToPath(new URL('../examples/',import.meta.url))
let start
const server=createServer({privateDir,rehearsal:true,now:()=>{
  start??=performance.now()
  return TARGET_MS-15000+Math.floor(performance.now()-start)
}})
server.prependListener('request',req=>{
  if(req.method==='GET' && req.url.split('?')[0]==='/')start=undefined
})
server.listen(8792,'127.0.0.1',()=>{
  console.log('本机彩排，首次输入姓名或匿名出发 15 秒后开始演出，演出结束后可拆样信。')
  console.log('http://127.0.0.1:8792/')
})
