// Copy only the public tree. Production Node keeps its own entry point.
// wrangler dev and deploy run this automatically. Pages calls it explicitly.
import {fileURLToPath} from 'node:url'
import {cp,readFile,writeFile,rm,lstat} from 'node:fs/promises'
const mode=process.argv[2]
if(!['preview','cloudflare'].includes(mode))throw Error('Choose preview or cloudflare')
const root=new URL('../public/',import.meta.url)
const output=new URL('../.build/'+mode+'/',import.meta.url)
const demo=new URL('motion-v4/demo.mp4',root)
const html=await readFile(new URL('index.html',root),'utf8')
if(!html.includes('data-mode="node"'))throw Error('Missing mode marker')
await rm(output,{recursive:true,force:true})
await cp(root,output,{recursive:true,filter:async file=>{
  const stat=await lstat(file)
  if(file===fileURLToPath(demo))return stat.isFile()
  return stat.isDirectory()||stat.isFile()&&/\.(mjs|js|css|woff2|bin|jpg|webp|txt|html)$/.test(file)
}})
await writeFile(new URL('index.html',output),html.replace('data-mode="node"','data-mode="'+mode+'"')
  .replace('<div class="entry">','<div class="entry" hidden>'))

if(mode==='cloudflare')await writeFile(new URL('_headers',output),`/*
  Content-Security-Policy: default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; object-src 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
`)
