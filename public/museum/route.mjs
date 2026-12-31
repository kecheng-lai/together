import {exhibits} from './collection.mjs'
import {tr} from '../language.mjs?v=camp1'
import {instants as dates,fourth,space,atSite} from './events.mjs'
import {projectPoint,projectVector,sidereal,wrap} from '../camera.mjs'
import {gallery,warm} from './gallery.mjs?v=relay12'
import {sequence} from './sequence.mjs?v=relay12'


const years=dates.map(t=>new Date(t+28800000).getUTCFullYear())
export function nearestEvent(t,radius,now,allowed=()=>true){
 let best=-1
 dates.forEach((at,i)=>{
   const d=Math.abs(t-at)
   if(at<=now&&d<=radius&&allowed(i)){best=i;radius=d}
 })
 return best
}
export function adjacentEvent(t,direction,now,allowed=()=>true){
 const candidates=dates.map((time,i)=>({time,i}))
   .filter(({time,i})=>time<=now&&(time-t)*direction>0&&allowed(i))
 candidates.sort((a,b)=>direction*(a.time-b.time))
 return candidates[0]?.i??-1
}

export function chronicle(lens,line,span){
 const $=id=>document.getElementById(id)
 const button=$('chronicle'),mark=$('landmark'),modal=$('museum')
 const path=sequence(()=>lens.now,i=>lens.story.locked(i))
 const {seen,opened,allows}=path
 addEventListener('storage',e=>{
   if(e.key?.startsWith('together.museum.')){path.merge();lens.revision++}
 })
 const middle=()=>lens.z>=.94&&lens.z<=1.06&&!lens.lunar&&!lens.touring
 // While a new chapter is available, keep the globe, ruler and gestures
 // on that chapter. The list is the explicit way to replay past scenes.
 function visible(i){
   const next=middle()?path.next():-1
   return next<0?allows(i):i===next
 }
 let warmed=-1
 function prepare(i){
   if(i<0||warmed===i)return
   warmed=i
   warm(exhibits[i].id)
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let dismissed=-1,lastWheel=-Infinity,lastStep=-Infinity,direction=0,wheelSum=0,preview=false
 let pending=null,held=null
 let current,near=-1,waiting=false,start=0,oldText='',at=0
 const name=x=>tr(...x.title)
 function clear(){
   pending=held=null
   if(current)dismissed=exhibits.indexOf(current)
   else if(near>=0)dismissed=near
   near=-1
   line.stopGlide()
   lens.revision++
   if(lens.focus?.archive)lens.unfocus?.()
   mark.hidden=true
   current=null
   preview=false
   $('flight').classList.remove('visiting')
 }
 function visit(i,browse=false){
   if(pending||!allows(i)||modal.open)return
   const fromSpan=line.displaySpan(span())
   clear()
   dismissed=-1
   current=exhibits[i]
   at=dates[i]
   start=performance.now()
   const groundLon=wrap(lens.lon-sidereal(line.read(lens.now)))
   line.glideTo(at,lens.now,start,reduced,fromSpan)
   $('flight').classList.add('visiting')
   // Scrolling the title is for browsing at the current camera distance.
   // A click or a separate approach gesture can then change layers.
   const ground=!space.has(current.id)&&!current.lunar
   preview=browse&&(!ground||lens.z<.94||lens.z>1||lens.lunar)
   if(browse)lens.freeze()
   else{
     lens.scope?.stop()
     lens.go(space.has(current.id)?0:1)
   }
   waiting=!preview&&current.lunar&&!space.has(current.id)
   if(ground&&!preview)lens.focus={p:current,tracking:true,archive:true,browse,lon:lens.lon,lat:lens.lat,start,groundLon,clock:line.gliding?line:null}
   lens.revision++
 }
 // One trip for the invitation, marker, title and archive. Never restore
 // the departure date on exit. A preview alone does not count as a visit.
 function enter(i,anchor=button){
   if(pending||modal.open||!allows(i))return
   const rect=anchor.getBoundingClientRect()
   prepare(i)
   visit(i)
   pending={i,rect}
   if(!line.gliding)arrive()
 }
 function arrive(){
   const {i,rect}=pending
   clear()
   if(!path.enter(i))return
   held=dates[i]
   line.seek(held,lens.now)
   let finale=false
   gallery(modal,exhibits[i],onward=>{
     lens.revision++
     button.focus({preventScroll:true})
     if(finale)lens.story.finishHistory()
     else if(onward&&path.next()>=0)lens.story.openTick(path.next(),button)
     else if(space.has(exhibits[i].id))lens.go(1)
   },()=>{
     const before=seen.size
     path.complete(i)
     finale=before<exhibits.length&&seen.size===exhibits.length
     return finale?'finale':path.next()>=0?'next':'end'
   },rect,second=>{
     held=second?fourth:dates[i]
     line.seek(held,lens.now)
   },lens,()=>prepare(path.following(i)))
   lens.revision++
 }
 function open(){
   if(!current||modal.open)return
   const i=exhibits.indexOf(current)
   if(!allows(i))return
   enter(i,mark.hidden?button:mark)
 }
 $('allDates').onclick=()=>{clear();lens.story.archive()}
 mark.onclick=open
 button.onclick=()=>{
   if(current)return open()
   const i=middle()?path.next():near
   if(i>=0)return lens.story.openTick(i,button)
   lens.story.archive()
 }
 // Keep the same gesture available for Earth, lunar and orbital events.
 // The first zoom selects a nearby bookmark. Further zoom enters its scene.
 function approach(){
   if(modal.open)return true
   if(current){if(!line.gliding)open();return true}
   if(near<0)return false
   lens.story.readTick(near)
   return true
 }
 function adjacent(direction,browse=false){
   if(!Number.isFinite(lens.now))return
   const i=adjacentEvent(current?at:line.read(lens.now),direction,lens.now,visible)
   if(i>=0)lens.story.readTick(i,browse)
 }
 function scroll(dx,dy,mode=0,ms=performance.now()){
   const delta=(Math.abs(dx)>Math.abs(dy)?dx:dy)*([1,16,480][mode]??1)
   if(!delta)return
   const fresh=ms-lastWheel>185||Math.sign(delta)!==direction
   if(fresh)wheelSum=0
   direction=Math.sign(delta)
   lastWheel=ms
   wheelSum+=Math.abs(delta)
   // Keep trackpad momentum out of the gallery. Discrete wheel notches
   // can repeat without waiting for the three-second journey to finish.
   if(wheelSum<12||(!fresh&&(ms-lastStep<105||wheelSum<60)))return
   wheelSum=0
   lastStep=ms
   adjacent(direction,true)
 }
 const nav=$('historyNav')
 $('earlier').onclick=()=>adjacent(-1)
 $('later').onclick=()=>adjacent(1)
 let swipe,ignoreClick=false
 nav.onpointerdown=e=>{
   if(e.button!==0)return
   ignoreClick=false
   swipe={id:e.pointerId,x:e.clientX,y:e.clientY}
   e.target.setPointerCapture?.(e.pointerId)
 }
 nav.onpointercancel=()=>{swipe=null}
 nav.onpointerup=e=>{
   if(swipe?.id!==e.pointerId)return
   const x=e.clientX-swipe.x,y=e.clientY-swipe.y
   swipe=null
   if(Math.max(Math.abs(x),Math.abs(y))<14)return
   ignoreClick=true
   if(Math.abs(x)>Math.abs(y))adjacent(x>0?-1:1)
   else if(y<0)approach()
 }
 nav.addEventListener('click',e=>{
   if(ignoreClick&&e.detail){e.stopPropagation();e.preventDefault()}
   ignoreClick=false
 },true)
 function place(pt,x,y,size){
   if(!current||modal.open||line.gliding||preview)return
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
   if(line.gliding||space.has(current.id))return
   if(!current.lunar&&lens.z>=.93)place(projectPoint(current,view),x,y,size)
   else mark.hidden=true
 }
 function moon(m,d){
   if(line.gliding||space.has(current.id))return
   if(!current.lunar||lens.moonFocus<.8||d.rise>.1){mark.hidden=true;return}
   // Transform the same selenographic axes used for the Moon texture back to the camera.
   const {x:u,y:v,z:w}=projectPoint(current,{frame:[1,0,0,0,1,0,0,0,1]})
   const axis=i=>u*m[i]+v*m[i+3]+w*m[i+6]
   const q=projectVector({x:axis(0),y:axis(1),z:axis(2)},d.view)
   place(q,d.x,d.y,d.size)
 }
 function tick(t){
   if(pending){
     if(!line.gliding){
       if(t===at)arrive()
       else clear()
     }
     return
   }
   if(!modal.open&&held!==null&&(line.live||t!==held))held=null
   if(current&&!modal.open){
     const lostSurface=!preview&&!space.has(current.id)&&(current.lunar?!waiting&&!lens.lunar:!lens.focus?.archive&&lens.limit>0)
     if(line.live||(!line.gliding&&t!==at)||lens.touring||lens.guides.active||lostSurface)clear()
     else if(line.gliding||preview)mark.hidden=true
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
   const next=path.next()
   const mid=middle()&&!current
   if(mid&&!modal.open)prepare(next)
   near=line.live||line.gliding||lens.passage?.holding?-1:nearestEvent(t,Math.max(86400000*.2,span()*.06),lens.now,visible)
   if(near!==dismissed)dismissed=-1
   if(near===dismissed||mid&&near!==next)near=-1
   const when=current?at:t
   const single=middle()&&next>=0
   $('earlier').hidden=$('later').hidden=single
   $('earlier').disabled=single||!dates.some((t,i)=>t<when&&allows(i))
   $('later').disabled=single||!dates.some((t,i)=>t>when&&allows(i))
   $('allDates').hidden=mid?next<0:!current&&near<0
   const item=current||exhibits[mid?next:near]
   const label=mid?(item?years[next]+' · '+name(item):tr('回看编年史','Revisit history')):
     item?name(item)+' · '+(current?tr('走进现场','Enter'):tr('前往','Visit')):tr('滑动编年史','Swipe history')
   if(label!==oldText){
     button.title=label
     button.setAttribute('aria-label',label)
     nav.setAttribute('aria-label',tr('历史事件','History'))
     $('earlier').setAttribute('aria-label',tr('上一个历史事件','Previous event'))
     $('later').setAttribute('aria-label',tr('下一个历史事件','Next event'))
     button.textContent=oldText=label
     button.classList.toggle('nearby',!!item)
   }
 }
 return {visit,enter,earth,moon,tick,seen,opened,allows,visible,approach,clear,scroll,
   get finished(){return seen.size===exhibits.length},
   get pending(){return !!pending},
   get holding(){return held!==null},
   get next(){return path.next()},
   get index(){return current?exhibits.indexOf(current):near},
   get selected(){return !!current||near>=0},nearest:(t,r)=>nearestEvent(t,r,lens.now,visible),
   get preview(){return preview},
   get destination(){return !preview&&current&&!current.lunar&&!space.has(current.id)?current:null},
   get orbital(){return !preview&&!!current&&space.has(current.id)},
   get active(){return !!current},get open(){return modal.open}}
}
