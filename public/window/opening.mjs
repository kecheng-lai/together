// Only this entrance uses the station film. Once zoomed, the normal game
// owns the camera, time ruler, guides and all subsequent gestures.
import {tr} from '../language.mjs?v=camp1'
import {sidereal,wrap} from '../camera.mjs'

export function aimAtEarth(lens,time){
  lens.lon=wrap(123.49+sidereal(time))
  lens.lat=40.85
  lens.revision++
  lens.go(1)
}

const subtitles=[
  [0, '小Work','姐，慢一点。','Slow down, sis.'],
  [2.7,'小Chat','知道啦。','Okay!'],
  [7,'小Chat','看得到吗？','Can you see it?'],
  [9.65,'小Chat','你看。那就是你现在所在的地方。','Look. That’s where you are right now.']
]
export function windowLine(time,until=-1,instant=false){
  const index=subtitles.findLastIndex(([at])=>time>=at)
  if(index<0||time>=14)return null
  const [at,who,zh,en]=subtitles[index],text=tr(zh,en)
  const duration=index===3?3.2:1.2
  const count=instant||until===index?text.length:Math.ceil((time-at)/duration*text.length)
  return {index,who,copy:text.slice(0,count),full:count>=text.length,next:subtitles[index+1]?.[0]??14}
}

export function windowOpening({direct,enter,connect,sound}){
  const overlay=document.getElementById('arrival')
  overlay.dataset.phase='window'
  for(const child of overlay.children)child.hidden=true
  const host=document.createElement('div')
  overlay.append(host)
  const root=host.attachShadow({mode:'open'})
  root.innerHTML=`
    <style>
    :host{position:fixed;inset:0;display:grid;place-items:center;overflow:hidden;background:radial-gradient(ellipse at top,#203349,#050e1f 74%);color:#fff1db;touch-action:none}
    :host([hidden]){display:none}
    .screen{position:relative;width:min(100vw,56.25vh);width:min(100vw,56.25dvh);aspect-ratio:9/16;touch-action:none}
    video{display:block;width:100%;height:100%;pointer-events:none;transform-origin:50% 42%}
    button{cursor:pointer;color:inherit;border:0;background:transparent;font:inherit;touch-action:none;-webkit-tap-highlight-color:transparent}
    button:focus-visible{outline:2px solid #eed6ad;outline-offset:-2px}
    .action{position:absolute;inset:0;width:100%;height:100%;display:grid;justify-items:center;align-items:end;padding-bottom:11%}
    .action span:not(:empty){background:#101d32df;border:1px solid #edd5a687;font-size:clamp(16px,2.3vh,20px);letter-spacing:.22em;text-indent:.22em;padding:.8em 1.8em;border-radius:4em}
    .done .action{padding-bottom:4%}
    .done .action span:not(:empty){font-size:14px;border:none;background:transparent;color:#d8e3ee}
    .earth{position:absolute;left:20%;width:60%;top:25.1%;aspect-ratio:1;border-radius:100%}
    .hint{position:absolute;left:0;top:64%;width:100%;letter-spacing:.15em;font-size:clamp(14px,1.8vh,18px);padding:12px 0;color:#dceaf8;text-shadow:0 1px 6px #000}
    .caption{position:absolute;top:74%;width:96%;left:2%;text-align:center;pointer-events:none;font:clamp(16px,2.35vh,22px)/1.65 var(--serif);letter-spacing:.06em}
    .caption small{display:block;font:13px/2 Inter,var(--serif);color:#ffe2b8}
    .caption b{font-weight:400}
    .title{position:absolute;top:74%;width:100%;text-align:center;opacity:0;transition:opacity .8s;font:clamp(22px,3.6vh,36px)/1.5 var(--serif);letter-spacing:.36em;text-indent:.36em;color:#f1dfbd;pointer-events:none;z-index:1}
    .title small{display:block;font:10px/2 Inter,system-ui;letter-spacing:.2em}
    .show-title .title{opacity:1}
    .screen:not(.direct):has(video[hidden]):before{content:"";position:absolute;inset:0;background:center/cover url(window/inspect.webp)}
    video{position:relative;background:#050d1c}
    .screen:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(transparent 58%,#050d1c 68.5%);z-index:0}
    button,.caption,.loading{z-index:1}
    [hidden]{display:none!important}
    .pause{position:absolute;left:0;bottom:1%;padding:12px;font-size:13px}
    .turn{pointer-events:none;position:absolute;inset:0;width:100%;height:100%;z-index:2}
    .skip{position:absolute;bottom:1%;right:2%;font:14px/44px system-ui;color:#ccd8e5;padding:0 10px}
    .loading{pointer-events:none;position:absolute;top:65%;width:100%;text-align:center;font-size:15px;letter-spacing:.1em}
    </style>
    <div class="screen">
      <video playsinline webkit-playsinline preload="metadata" hidden></video>
      <button class="action"><span>接通观测站</span></button>
      <button class="earth" aria-label="放大地球，进入游戏" hidden></button>
      <button class="hint" hidden>轻触地球，或双指放大</button>
      <button class="pause" hidden>暂停</button>
      <div class="caption" hidden><small></small><b></b></div>
      <div class="title" aria-hidden="true">同 行<small>TOGETHER · 2027</small></div>
      <button class="skip">直接进入游戏</button>
      <div class="loading" role="status"></div>
    </div>`
  const $=selector=>root.querySelector(selector)
  const screen=$('.screen'),v=$('video'),action=$('.action'),label=$('span')
  const earth=$('.earth'),hint=$('.hint'),pause=$('.pause'),caption=$('.caption'),skip=$('.skip'),status=$('.loading')
  const cleanup=new AbortController(),opts={signal:cleanup.signal}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let phase='start',frame,leaving=false,revealed=-1,turn
  const mute=()=>{v.muted=sound.muted}
  const observer=new MutationObserver(mute)
  observer.observe(document.getElementById('sound'),{attributes:true,attributeFilter:['aria-pressed']})
  mute()
  function controls(){
    screen.classList.toggle('show-title',v.currentTime>=14&&!leaving)
    const ready=v.currentTime>=5.2
    earth.hidden=!ready||leaving
    hint.hidden=earth.hidden||!(phase==='end'||phase==='pause'||v.currentTime>=14.65)
    pause.hidden=phase!=='playing'
    screen.classList.toggle('done',phase==='end')
    skip.hidden=ready||leaving
  }
  function state(name,text,aria=text){
    phase=name
    label.textContent=text
    action.setAttribute('aria-label',aria)
    controls()
  }
  function subtitle(click=false){
    let line=windowLine(v.currentTime,revealed,reduced)
    caption.hidden=!line
    if(!line)return
    if(click){
      if(line.full){
        v.currentTime=line.next
        revealed=-1
        return
      }
      revealed=line.index
      line=windowLine(v.currentTime,revealed)
    }
    const b=caption.lastElementChild
    if(!click&&!reduced&&b.textContent.length<line.copy.length)sound.key()
    if(b.textContent!==line.copy)b.textContent=line.copy
    if(caption.firstElementChild.textContent!==line.who)caption.firstElementChild.textContent=line.who
  }
  function tick(){
    if(phase!=='playing'||leaving)return
    subtitle()
    controls()
    frame=requestAnimationFrame(tick)
  }
  function play(){
    state('playing','','显示整句或继续')
    cancelAnimationFrame(frame)
    v.play().catch(()=>{if(!leaving&&phase==='playing'){v.onplaying=null;turn?.remove();state(v.error?'error':'pause',v.error?'进入游戏':'继续')}})
    tick()
  }
  function pan(){
    sound.start()
    v.hidden=false
    if(v.error){state('error','进入游戏');return}
    // Hold the actual final pose while the window shot buffers.
    const canvas=document.querySelector('#stationView canvas')
    if(!reduced&&canvas.classList.contains('live')){
      screen.style.overflow='hidden'
      turn=document.createElement('canvas')
      turn.width=canvas.width;turn.height=canvas.height;turn.className='turn'
      turn.getContext('2d').drawImage(canvas,0,0)
      screen.append(turn)
      v.onplaying=()=>{
        v.onplaying=null
        const motion={duration:1080,easing:'cubic-bezier(.45,0,.22,1)'}
        v.animate([{transform:'translateX(72%)'},{transform:'none'}],motion)
        turn.animate([{transform:'none'},{transform:'translateX(-32%)',opacity:1,offset:.38},
          {transform:'translateX(-100%)',opacity:0}],motion).finished.then(()=>turn.remove())
      }
    }
    play()
  }
  action.onclick=()=>{
    if(leaving)return
    if(phase==='error')return depart()
    if(phase==='start'||phase==='end'){
      revealed=-1
      caption.hidden=true
      if(phase==='end'){v.currentTime=0;v.hidden=true}
      state('station','','接通观测站')
      connect(pan)
      return
    }
    if(phase==='playing'){subtitle(true);return}
    if(phase==='pause')play()
  }
  pause.onclick=()=>{state('pause','继续');v.pause()}
  v.onended=()=>state('end','再看一次')
  v.onerror=()=>{if(!leaving&&!v.hidden)state('error','进入游戏')}
  v.onpause=()=>{if(!leaving&&v.paused&&!v.ended&&phase==='playing')state('pause','继续')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')v.pause()},opts)

  async function depart(){
    if(leaving)return
    const fromWindow=!earth.hidden
    leaving=true
    cancelAnimationFrame(frame)
    v.pause()
    screen.style.overflow=''
    screen.classList.remove('show-title')
    observer.disconnect()
    for(const el of [action,pause,caption,skip,earth,hint])el.hidden=true
    const loading=setTimeout(()=>{status.textContent='正在接入航行…'},600)
    // Start the game's real camera behind the curtain. The film holds its
    // last frame while the ephemeris and clock become available.
    const width=screen.clientWidth
    const scale=.79*Math.min(innerWidth,innerHeight)/(.55*width)
    if(fromWindow&&!reduced){
      v.style.transition='transform 2.1s cubic-bezier(.43,0,.19,1)'
      v.style.transform='translateY(8%) scale('+scale+')'
    }
    try{
      await enter()
      clearTimeout(loading)
      status.textContent=''
      if(!reduced){
        overlay.style.transition='opacity .62s ease'
        overlay.style.opacity='0'
        await new Promise(resolve=>setTimeout(resolve,640))
      }
      cleanup.abort()
      overlay.remove()
      v.removeAttribute('src')
      v.load()
    }catch{
      clearTimeout(loading)
      status.textContent='暂时无法连接，请重试'
      action.hidden=false
      label.textContent='重新连接'
      action.setAttribute('aria-label','重新连接')
      action.onclick=()=>location.reload()
    }
  }
  skip.onclick=hint.onclick=depart
  earth.onclick=()=>{
    const line=windowLine(v.currentTime,revealed,reduced)
    if(phase==='playing'&&line&&!line.full)subtitle(true)
    else depart()
  }
  const fingers=new Map()
  let before=0
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)}
  host.addEventListener('pointerdown',event=>{
    if(earth.hidden)return
    fingers.set(event.pointerId,event)
    if(fingers.size===2)before=gap()
  })
  host.addEventListener('pointermove',event=>{
    if(!fingers.has(event.pointerId))return
    fingers.set(event.pointerId,event)
    if(fingers.size===2&&gap()>before+Math.max(6,before*.055))depart()
  })
  for(const name of ['pointerup','pointercancel'])window.addEventListener(name,event=>fingers.delete(event.pointerId),opts)
  host.addEventListener('wheel',e=>{
    e.preventDefault()
    e.stopPropagation()
    if(!earth.hidden&&e.deltaY<0)depart()
  },{passive:false})
  window.addEventListener('keydown',e=>{
    if(!earth.hidden&&['+','='].includes(e.key)){e.preventDefault();depart()}
  },opts)
  if(direct){screen.classList.add('direct');depart()}
  else v.src='window/opening.mp4?v=contact3'
}
