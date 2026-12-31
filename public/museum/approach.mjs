import {sites,space,atSite} from './events.mjs'
import {tr} from '../language.mjs?v=camp1'

function terrain(ctx,grid){
 const image=ctx.createImageData(256,256)
 for(let i=0;i<grid.length;i++){
   const light=93+(grid[i]||0)*.37+((grid[i-1]||0)-(grid[i+1]||0))*5+((grid[i-256]||0)-(grid[i+256]||0))*3
   image.data.set([light*.94,light*.96,light,255],i*4)
 }
 ctx.putImageData(image,0,0)
}
function map(ctx,rows){
 ctx.fillStyle='#141f29'
 ctx.fillRect(0,0,1200,1200)
 ctx.translate(600,600)
 ctx.scale(1.8,1.8)
 for(const [kind,width,...pts] of rows.sort(([a],[b])=>a-b)){
   ctx.fillStyle=['#0a121f','#213536','#495568','#37475a'][kind]
   ctx.beginPath()
   for(let j=0;j<pts.length;j+=2)ctx.lineTo(pts[j],pts[j+1])
   if(kind===2){ctx.lineWidth=width;ctx.strokeStyle=width>4?'#ad8d66':'#536175';ctx.stroke()}
   else{
     if(kind===3){ctx.shadowOffsetX=3;ctx.shadowOffsetY=-3;ctx.shadowColor='#060912cc'}
     ctx.fill()
     if(kind===3){ctx.shadowColor='transparent';ctx.strokeStyle='#637186';ctx.lineWidth=.6;ctx.stroke()}
   }
 }
}
export function approach(box,item,anchor,reduced){
 const spaceLayer=document.getElementById('space')
 const layer=document.createElement('div')
 layer.className='flyover'
 const canvas=document.createElement('canvas'),note=document.createElement('span')
 layer.append(canvas,note);box.append(layer)
 const x=anchor.left+anchor.width/2,y=anchor.top+anchor.height/2
 const duration=reduced?0:space.has(item.id)?260:420
 const transform='translate('+(innerWidth/2-x)+'px,'+(innerHeight/2-y)+'px) scale(5.5)'
 const opt={duration:duration*.64,easing:'cubic-bezier(.45,.03,.48,1)',fill:'forwards'}
 spaceLayer.style.transformOrigin=x+'px '+y+'px'
 const zoom=spaceLayer.animate([{transform:'none'},{transform}],opt)
 const path=sites[item.id]||item.id
 const moon=path==='tranquility'
 const coordinates=space.has(item.id)?'':Math.abs(item.lat).toFixed(4)+'°'+(item.lat<0?'S':'N')+'　'+Math.abs(item.lon).toFixed(4)+'°'+(item.lon<0?'W':'E')
 const at=tr(...item.place)+'　·　'+atSite(item)
 note.textContent=at
 if(!reduced&&!space.has(item.id))fetch(new URL('./sites/'+path+'.bin',import.meta.url)).then(async r=>{
   if(!r.ok||!layer.isConnected)return
   const ctx=canvas.getContext('2d')
   canvas.width=canvas.height=moon?256:600
   if(!moon)ctx.scale(.5,.5)
   if(moon)terrain(ctx,new Uint8Array(await r.arrayBuffer()))
   else map(ctx,await r.json())
   note.textContent=at+'\n'+coordinates+'　·　'+(moon?'NASA / LROC':tr('现代定位图','Modern locator')+' © OpenStreetMap / OpenFreeMap')
 }).catch(()=>{})
 const arrival=layer.animate([{opacity:0},{offset:.24,opacity:0},{offset:.48,opacity:1},{opacity:1}],{duration,fill:'forwards'})
 canvas.animate([{transform:'scale(.7)'},{offset:.28,transform:'scale(.7)'},{transform:'scale(3)'}],{duration,fill:'forwards'})
 const ready=arrival.finished.catch(()=>{})
 function enter(){
   if(!layer.isConnected)return
   box.classList.remove('approaching')
   layer.remove()
   zoom.cancel()
 }
 function restore(){
   zoom.cancel()
   if(!reduced)spaceLayer.animate([{transform},{transform:'none'}],{duration:290,easing:'ease-out'}).finished.catch(()=>{}).then(()=>{
     if(!box.open)spaceLayer.style.transformOrigin=''
   })
   else spaceLayer.style.transformOrigin=''
 }
 return {ready,enter,restore}
}
