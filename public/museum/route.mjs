import {exhibits} from './collection.mjs'
import {tr} from '../language.mjs?v=camp1'
import {instants as dates,fourth,space,atSite} from './events.mjs'
import {projectPoint,projectVector} from '../camera.mjs'
import {gallery} from './gallery.mjs'


const key='together.museum.visits.1'
export function nearestEvent(t,radius,now){
 let best=-1
 dates.forEach((at,i)=>{
   const d=Math.abs(t-at)
   if(at<=now&&d<=radius){best=i;radius=d}
 })
 return best
}
export function chronicle(lens,line,span){
 const $=id=>document.getElementById(id)
 const button=$('chronicle'),mark=$('landmark'),modal=$('museum'),seen=new Set()
 try{for(const date of JSON.parse(localStorage.getItem(key)||'[]'))seen.add(date)}catch{}
 let current,near=-1,waiting=false,start=0,oldText='',at=0
 const name=x=>tr(...x.title)
 function clear(){
   if(lens.focus?.archive)lens.unfocus?.()
   mark.hidden=true
   current=null
   $('flight').classList.remove('visiting')
 }
 function visit(i){
   clear()
   current=exhibits[i]
   at=dates[i]
   start=performance.now()
   $('flight').classList.add('visiting')
   lens.scope?.stop()
   lens.go(space.has(current.id)?0:1)
   waiting=current.lunar&&!space.has(current.id)
   if(!space.has(current.id)&&!waiting)lens.focus={p:current,tracking:true,archive:true,lon:lens.lon,lat:lens.lat,start}
   lens.revision++
 }
 function open(){
   if(!current||modal.open)return
   const item=current
   const anchor=(mark.hidden?button:mark).getBoundingClientRect()
   gallery(modal,item,()=>{lens.revision++;if(!mark.hidden)mark.focus({preventScroll:true})},()=>{
     seen.add(item.date)
     try{localStorage.setItem(key,JSON.stringify([...seen]))}catch{}
   },anchor,second=>{
     at=second?fourth:dates[exhibits.indexOf(item)]
     line.seek(at,lens.now)
   })
 }
 $('allDates').onclick=()=>lens.story.archive()
 mark.onclick=open
 button.onclick=()=>{
   if(current){
     if(mark.hidden&&lens.limit>0)return visit(exhibits.indexOf(current))
     return open()
   }
   if(near>=0)return lens.story.readTick(near)
   lens.story.archive()
 }
 function place(pt,x,y,size){
   if(!current||modal.open)return
   const left=x+pt.x*size/2,top=y-pt.y*size/2
   mark.hidden=pt.z<.06||left<24||left>innerWidth-24||top<35||top>innerHeight-80
   if(mark.hidden)return
   mark.style.left=left+'px'
   mark.style.top=top+'px'
   mark.style.setProperty('--shift',Math.max(-left+115,Math.min(0,innerWidth-left-115))+'px')
   const s=tr(...current.place)+'  ›'+'\n'+atSite(current,at===fourth)+(space.has(current.id)?tr(' · 方位示意',' · schematic'):'')
   if(mark.lastElementChild.textContent!==s)mark.lastElementChild.textContent=s
 }
 function earth(view,x,y,size){
   if(space.has(current.id))return
   if(!current.lunar&&lens.z>=.93)place(projectPoint(current,view),x,y,size)
   else mark.hidden=true
 }
 function moon(m,d){
   if(space.has(current.id))return
   if(!current.lunar||lens.moonFocus<.8||d.rise>.1){mark.hidden=true;return}
   // Transform the same selenographic axes used for the Moon texture back to the camera.
   const {x:u,y:v,z:w}=projectPoint(current,{frame:[1,0,0,0,1,0,0,0,1]})
   const axis=i=>u*m[i]+v*m[i+3]+w*m[i+6]
   const q=projectVector({x:axis(0),y:axis(1),z:axis(2)},d.view)
   place(q,d.x,d.y,d.size)
 }
 function tick(t){
   if(current&&!modal.open){
     const lostSurface=!space.has(current.id)&&(current.lunar?!waiting&&!lens.lunar:!lens.focus?.archive&&lens.limit>0)
     if(line.live||t!==at||lens.touring||lens.guides.active||lostSurface)clear()
     else if(space.has(current.id)){
       const nearMoon=current.id==='rise'
       const rect=$(nearMoon?'moon':'planet').getBoundingClientRect()
       // This is a locator, not a reconstructed spacecraft ephemeris.
       const low=current.id==='hubble'||current.id==='iss'
       const dx=low||nearMoon?Math.max(33,rect.width*.53):Math.min(innerWidth*.22,innerHeight*.27)
       const x=Math.max(70,Math.min(innerWidth-70,rect.left+rect.width/2+(rect.left<innerWidth/2?dx:-dx)))
       const y=Math.max(124,Math.min(innerHeight*.7,rect.top+rect.height/2-(low?12:42)))
       place({x:0,y:0,z:1},x,y,0)
     }
     else if(waiting&&!lens.lunar&&lens.z<=1.1&&lens.moonBasis){
       lens.scope.enter(true)
       waiting=!lens.lunar
     }
   }
   near=line.live?-1:nearestEvent(t,Math.max(86400000*.2,span()*.06),lens.now)
   $('allDates').hidden=!current&&near<0
   const item=current||exhibits[near]
   const label=item?name(item)+' · '+(current?(mark.hidden?tr('定位','Locate'):tr('走进现场','Enter')):tr('前往','Visit')):tr('编年史','Chronicle')
   if(label!==oldText){
     button.textContent=oldText=label
     button.classList.toggle('nearby',!!item)
   }
 }
 return {visit,earth,moon,tick,seen,nearest:(t,r)=>nearestEvent(t,r,lens.now),
   get active(){return !!current},get open(){return modal.open}}
}
