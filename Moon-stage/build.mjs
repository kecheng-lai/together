// Produce a portable source-only performance. The same Canvas artists draw
// the cached layers on first launch instead of shipping duplicate PNGs.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'

const read=path=>readFile(new URL(path,import.meta.url),'utf8')
let html=await read('index.html')
html=html.replace('<html lang="zh-CN">','<html lang="zh-CN" data-offline>')
  .replace('<head>',`<head>
<meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline';style-src 'unsafe-inline'">`)
for(const [tag,src,href] of html.matchAll(/<script src="([^"]+)"><\/script>|<link rel="stylesheet" href="([^"]+)">/g)){
  const code=src?'script':'style'
  const body=await read(src||href)
  if(body.toLowerCase().includes('</'+code))throw Error('Unsafe closing tag in '+tag)
  html=html.replace(tag,()=>`<${code}>\n${body}</${code}>`)
}
const output=new URL('output/first-contact.html',import.meta.url)
await mkdir(new URL('.',output),{recursive:true})
await writeFile(output,html)
console.log(fileURLToPath(output))
