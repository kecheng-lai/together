import {zoomSpan} from './time.mjs?v=helm1'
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
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const ruler=$('ruler')
  function scan(ms){
    if(!drag?.edge||fingers.size!==1)return
    if(blocked()){endDrag();return}
    if(!drag.scan){
      if(ms-drag.down<320)return
      const t=line.read(now())
      if((drag.edge>0&&line.live)||(drag.edge<0&&t<=line.min))return
      lens.unfocus?.()
      lens.story.moved()
      lens.guides.event('time')
      drag.scan={last:ms,age:0,visual:t,span}
      ruler.classList.add(drag.edge<0?'earlier':'later')
    }
    const s=drag.scan
    const dt=Math.min(64,Math.max(0,ms-s.last))
    s.last=ms
    s.age+=dt
    // Widen the scale as the speed builds. Even at the fastest rate
    // the graduations pass at less than one screen per second.
    const seconds=s.age/1000
    s.span=Math.min(10*spans.year,span*Math.exp(.88*Math.max(0,seconds-1.5)))
    const speed=.04+.71*(1-Math.exp(-seconds/2.5))
    const n=now(),before=line.read(n)
    const t=Math.max(line.min,Math.min(n,Math.round(before+drag.edge*dt/1000*s.span*speed)))
    line.seek(t,n)
    // Bound the sky preview to one simulated hour per real second.
    if(!reduced)s.visual+=drag.edge*Math.min(Math.abs(t-before),dt*3600)
    s.live=t===n
  }
  function settle(ms=performance.now()){
    scan(ms)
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
      line.glideTo(t,now(),performance.now(),reduced)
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
  function home(){
    if(!ready()||blocked())return
    const fromSpan=line.displaySpan(drag?.scan?.span??span)
    const anchor=lens.archive.destination
    endDrag()
    lens.archive.clear()
    lens.unfocus?.()
    line.glideHome(now(),performance.now(),reduced,fromSpan,anchor)
    clearToast()
  }
  $('home').onclick=home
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
    if(e.key==='Home'){e.preventDefault();home()}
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
  let historyWheel
  function nearHistory(e,ms){
    const nav=$('historyNav').getBoundingClientRect()
    const x=e.clientX,y=e.clientY
    // The footer moves between overview and globe. Keep a wheel burst
    // anchored to its starting pointer even when the title moves away.
    const active=e.target.closest('#historyNav,#allDates')||
      (nav.width>0&&x>=nav.left-65&&x<=nav.right+65&&y>=nav.top-38&&y<=nav.bottom+16)||
      (historyWheel&&ms-historyWheel.ms<240&&Math.hypot(x-historyWheel.x,y-historyWheel.y)<42)
    historyWheel=active?{x,y,ms}:null
    return active
  }
  addEventListener('wheel',e=>{
    if(!entered()||blocked()||e.target.matches('input')||e.target.closest('#radio')||!ready())return
    e.preventDefault()
    if(fingers.size)return
    const ms=performance.now()
    if(!e.target.closest('#ruler')&&nearHistory(e,ms)){
      lens.archive.scroll(e.deltaX,e.deltaY,e.deltaMode,ms)
      return
    }
    if(!e.target.closest('#ruler')){
      // A deliberate wheel away from the title can take over the camera.
      // Ignore the inertia tail from the wheel that just chose a marker.
      if(line.gliding){
        if(lens.markerBurst?.(ms,e))return
        lens.archive.clear()
      }
      return lens.wheel(e)
    }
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
    if(line.gliding&&!lens.archive.active&&!e.target.closest('#home'))line.stopGlide()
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
        ruler.classList.remove('earlier','later')
        drag=null
        if(!line.live)seek(line.read(now()))
        return
      }
    }else if(lens.pointer(e)||e.target.closest('button,label,dialog'))return
    if(e.shiftKey)changeMode('year')
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,startX:e.clientX,startY:e.clientY,scale:fingers.has(e.pointerId)}
    if(drag.scale){
      const rect=$('scale').getBoundingClientRect()
      const fraction=(e.clientX-rect.left)/rect.width
      drag.edge=fraction<.4?-1:fraction>.6?1:0
      drag.down=performance.now()
    }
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
    if(drag.scan)return
    if(drag.edge){
      if(Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<6)return
      drag.edge=0
    }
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
    if(drag?.scan){
      const s=drag.scan
      drag=null
      ruler.classList.remove('earlier','later')
      const n=now()
      if(s.live)line.seek(n,n)
      if(e?.type==='pointerup'||e?.type==='pointercancel'||e?.type==='lostpointercapture')
        line.settleView(s.visual,n,performance.now(),s.span,reduced)
      return
    }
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
  ruler.addEventListener('lostpointercapture',e=>{if(fingers.has(e.pointerId))endDrag(e)})
  ruler.addEventListener('contextmenu',e=>e.preventDefault())
  for(const key of ['pointerup','pointercancel','blur'])addEventListener(key,endDrag)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)endDrag()})

  return {
    endDrag,settle,
    cancelDrag(){if(!fingers.size)drag=null},
    get passage(){
      const s=drag?.scan
      return s&&{key:s,from:s.visual,to:s.visual,holding:true,u:reduced?0:Math.min(.15,s.age/2500)}
    },
    get displaySpan(){return line.displaySpan(drag?.scan?.span??span)},
    get scrubbing(){return !!drag||pendingSnap||performance.now()<wheelUntil},
    get dragging(){return !!drag},
    get busy(){return !!drag||fingers.size>0},
    get span(){return span}
  }
}
