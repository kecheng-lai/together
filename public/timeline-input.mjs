import {zoomSpan} from './time.mjs?v=station2'
import {day,stamp} from './logbook.mjs?v=radio27'

const spans={day:3.5*day,year:365.25*day}
const beijingOffset=day/3

// Step in Beijing civil time. February 29 clamps to February 28.
export function stepTime(t,n,mode){
  if(mode==='day')return t+n*day
  const d=new Date(t+beijingOffset)
  const month=d.getUTCMonth()
  d.setUTCFullYear(d.getUTCFullYear()+n)
  if(d.getUTCMonth()!==month)d.setUTCDate(0)
  return d.getTime()-beijingOffset
}

export function timeAtPointer(t,x,rect,resolution){
  return t+(x-rect.left-rect.width/2)*resolution
}

// Own pointer capture and gesture state here. The frame loop only reads
// the display span and whether one or more pointers are still active.
export function timelineInput({line,lens,now,blocked,information,entered,ready,escapeTour,clearToast,invalidate}){
  const $=id=>document.getElementById(id)
  const fingers=new Map()
  let span=spans.day,mode='day',drag=null,pinch
  let pendingSnap=false,wheelUntil=0,departed=-1
  function settle(){
    if(!pendingSnap||drag||fingers.size)return
    if(line.live||blocked()||lens.archive.active){pendingSnap=false;return}
    const match=lens.archive.nearest(line.read(now()),resolution()*14)
    if(match>=0&&match!==departed&&lens.story.canVisit(match)){
      pendingSnap=false
      lens.story.readTick(match)
    }else if(!line.coasting)pendingSnap=false
  }
  function seek(t,animate=false){
    pendingSnap=false
    if(!ready())return
    if(lens.archive.active)lens.archive.clear()
    lens.story.moved()
    lens.guides.event('mastered')
    if(animate&&!lens.lunar&&lens.z<=1){
      lens.unfocus?.()
      line.glideTo(t,now(),performance.now(),matchMedia('(prefers-reduced-motion: reduce)').matches)
    }else line.seek(t,now())
  }
  function changeMode(m){
    if(mode===m)return
    mode=m
    span=spans[m]
    invalidate()
    if(!line.live&&ready())seek(line.read(now()))
  }
  $('ruler').ondblclick=()=>changeMode(mode==='day'?'year':'day')
  function step(n){
    if(!ready())return
    seek(stepTime(line.read(now()),n,mode))
  }
  $('home').onclick=()=>{line.home();clearToast()}
  $('picker').onchange=e=>{
    if(e.target.value){seek(stamp(e.target.value),true);e.target.blur()}
  }
  addEventListener('keydown',e=>{
    if(entered()&&!lens.story.modal&&lens.touring&&!document.querySelector('dialog').open&&!$('lantern').open&&!$('mailbox').open&&e.key==='Escape'){escapeTour();return}
    if(!entered()||blocked()||e.target.matches('input'))return
    if(e.key==='i'||e.key==='I')information()
    if(e.shiftKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))changeMode('year')
    if(e.key==='ArrowLeft')step(-1)
    if(e.key==='ArrowRight')step(1)
    if(e.key==='Home')line.home()
  })
  const resolution=()=>span/Math.max(1,$('scale').clientWidth)
  function magnify(ratio){
    span=zoomSpan(span,ratio)
    mode=span>105*day?'year':'day'
    invalidate()
  }
  function gap(){
    const [a,b]=fingers.values()
    return Math.max(6,Math.hypot(a.x-b.x,a.y-b.y))
  }
  addEventListener('wheel',e=>{
    if(!entered()||blocked()||e.target.matches('input')||e.target.closest('#radio')||!ready())return
    e.preventDefault()
    if(e.target.closest('#historyNav')){
      lens.archive.scroll(e.deltaX,e.deltaY)
      return
    }
    if(!e.target.closest('footer'))return lens.wheel(e)
    const px=(e.deltaY||e.deltaX)*[1,16,480][e.deltaMode]
    if(line.gliding)lens.archive.clear()
    if(e.ctrlKey||e.metaKey)return magnify(Math.exp(-.007*px))
    if(e.shiftKey)changeMode('year')
    if(px)wheelUntil=performance.now()+140
    if(px)seek(line.read(now())+Math.sign(px)*Math.min(60,Math.abs(px)*.38)*resolution())
  },{passive:false})
  addEventListener('pointerdown',e=>{
    if(!entered()||blocked()||e.button!==0||!ready()||e.target.closest("#allDates,#historyNav,#returnLight,#openMail,#floatingPosts,#update,#sound,#language,#follow,#radio,#call,#story,#silence,#land,#restore"))return
    pendingSnap=false
    if(line.gliding&&!lens.archive.active)line.stopGlide()
    if(e.target.closest('#ruler')||fingers.size){
      if(fingers.size>=2)return
      if(!fingers.size){
        departed=lens.archive.index
        if(lens.archive.selected)lens.archive.clear()
      }
      $('ruler').setPointerCapture?.(e.pointerId)
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      if(fingers.size===2){
        pinch=gap()
        drag=null
        if(!line.live)seek(line.read(now()))
        return
      }
    }else if(lens.pointer(e)||e.target.closest('button,label,dialog'))return
    if(e.shiftKey)changeMode('year')
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,startX:e.clientX,startY:e.clientY,scale:fingers.has(e.pointerId)}
    if(!line.live)seek(line.read(now()))
  })
  addEventListener('pointermove',e=>{
    const finger=fingers.get(e.pointerId)
    if(finger){
      finger.x=e.clientX;finger.y=e.clientY
      if(fingers.size===2){
        const d=gap()
        magnify(d/pinch)
        pinch=d
        return
      }
    }
    if(drag?.id!==e.pointerId||blocked())return
    const dx=drag.x-e.clientX,dy=drag.y-e.clientY
    const px=finger?dx:Math.abs(dx)>Math.abs(dy)?dx:dy
    if(px){
      lens.story.moved()
      line.move(px,now(),performance.now(),resolution())
      if(!line.live&&!drag.taught){drag.taught=true;lens.guides.event('time')}
    }
    drag.x=e.clientX;drag.y=e.clientY;drag.last=performance.now()
  })
  function endDrag(e){
    if(e?.pointerId!==undefined)fingers.delete(e.pointerId)
    else fingers.clear()
    if(e?.pointerId!==undefined&&drag?.id!==e.pointerId)return
    if(drag?.scale&&e?.type==='pointerup'&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5&&!blocked()){
      const rect=$('scale').getBoundingClientRect()
      const near=timeAtPointer(line.read(now()),e.clientX,rect,resolution())
      const match=lens.archive.nearest(near,resolution()*12)
      if(match>=0){
        drag=null
        lens.story.readTick(match)
        return
      }
    }
    const snap=drag?.scale&&e?.type==='pointerup'&&Math.abs(e.clientX-drag.startX)>=5
    if(drag&&!line.live&&(e?.type!=='pointerup'||performance.now()-drag.last>90))seek(line.read(now()))
    if(snap)line.limitCoast($('scale').clientWidth*.32)
    drag=null
    pendingSnap=!!snap
  }
  for(const key of ['pointerup','pointercancel','blur'])addEventListener(key,endDrag)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endDrag()})

  return {
    endDrag,settle,
    cancelDrag(){drag=null},
    get scrubbing(){return !!drag||pendingSnap||performance.now()<wheelUntil},
    get dragging(){return !!drag},
    get busy(){return !!drag||fingers.size>0},
    get span(){return span}
  }
}
