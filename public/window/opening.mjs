// Only this entrance uses the station film. Once zoomed, the normal game
// owns the camera, time ruler, guides and all subsequent gestures.
import {sidereal,wrap} from '../camera.mjs'

export function aimAtEarth(lens,time){
  lens.lon=wrap(123.49+sidereal(time))
  lens.lat=40.85
  lens.revision++
  lens.go(1)
}

export function windowOpening({direct,enter,questions}){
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
    .mute{position:absolute;bottom:1%;left:2%;padding:13px}
    svg{height:20px;width:20px;fill:none;stroke:currentColor;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}
    .mute[aria-pressed=true] .on,.mute[aria-pressed=false] .off,[hidden]{display:none!important}
    .skip{position:absolute;bottom:1%;right:2%;font:14px/44px system-ui;color:#ccd8e5;padding:0 10px}
    .loading{position:absolute;top:65%;width:100%;text-align:center;font-size:15px;letter-spacing:.1em}
    </style>
    <div class="screen">
      <video playsinline webkit-playsinline preload="metadata" poster="window/start.jpg"></video>
      <button class="action"><span>接通观测站</span></button>
      <button class="earth" aria-label="放大地球，进入游戏" hidden></button>
      <button class="hint" hidden>轻触地球，或双指放大</button>
      <button class="mute" aria-label="静音" aria-pressed="false"><svg viewBox="0 0 24 24"><path d="M3 9H7L12 5V19L7 15H3Z"/><path class="on" d="M16 9Q19 12 16 15M19 6Q25 12 19 18"/><path class="off" d="M16 10L21 15M16 15L21 10"/></svg></button>
      <button class="skip">直接进入游戏</button>
      <div class="loading" role="status"></div>
    </div>`
  const $=selector=>root.querySelector(selector)
  const screen=$('.screen'),v=$('video'),action=$('.action'),label=$('span')
  const earth=$('.earth'),hint=$('.hint'),mute=$('.mute'),skip=$('.skip'),status=$('.loading')
  const cleanup=new AbortController(),opts={signal:cleanup.signal}
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let asked=false
  let phase='start',answered=false,frame,leaving=false
  function controls(){
    const ready=answered&&v.currentTime>=27.2
    earth.hidden=!ready||leaving
    hint.hidden=earth.hidden||!(phase==='end'||phase==='pause'||v.currentTime>=36.65)
    screen.classList.toggle('done',phase==='end')
    skip.hidden=ready||leaving
  }
  function state(name,text,aria=text){
    phase=name
    label.textContent=text
    action.setAttribute('aria-label',aria)
    controls()
  }
  function seekIfBuffered(time){
    // A host without byte-range support may rewind an unseekable video to zero.
    const ranges=v.seekable
    for(let i=0;i<ranges.length;i++){
      if(ranges.start(i)<=time&&ranges.end(i)>=time){v.currentTime=time;break}
    }
  }
  function tick(){
    if(phase!=='playing'||leaving)return
    if(!answered&&v.currentTime>=9.25){
      state('waiting','','看得到！')
      v.pause()
      seekIfBuffered(9.25)
      return
    }
    // The two-shot has settled. Hand the scene to the live actors before
    // the film turns towards the window. Keep the video gesture-resumable.
    if(answered&&!asked&&questions&&v.currentTime>=15.92){
      asked=true
      state('questions','','提问')
      v.pause()
      host.hidden=true
      questions(()=>{
        host.hidden=false
        if(!leaving)play()
      })
      return
    }
    if(!earth.hidden||v.currentTime>=27.2)controls()
    frame=requestAnimationFrame(tick)
  }
  function play(){
    state('playing','','暂停')
    cancelAnimationFrame(frame)
    v.play().catch(()=>{if(!leaving&&phase==='playing')state('pause','继续')})
    tick()
  }
  action.onclick=()=>{
    if(leaving)return
    if(phase==='error')return depart()
    if(!answered&&(phase==='waiting'||v.currentTime>=8.08)){
      answered=true
      seekIfBuffered(9.48)
    }else if(phase==='playing'){
      state('pause','继续')
      v.pause()
      return
    }else if(phase==='end'){
      asked=false
      answered=false
      v.currentTime=0
    }
    play()
  }
  mute.onclick=()=>{
    v.muted=!v.muted
    mute.setAttribute('aria-pressed',String(v.muted))
    mute.setAttribute('aria-label',v.muted?'打开声音':'静音')
  }
  v.onended=()=>state('end','再看一次')
  v.onerror=()=>{if(!leaving)state('error','进入游戏')}
  v.onpause=()=>{if(!leaving&&v.paused&&!v.ended&&phase==='playing')state('pause','继续')}
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&phase==='playing')v.pause()},opts)

  async function depart(){
    if(leaving)return
    const fromWindow=!earth.hidden
    leaving=true
    cancelAnimationFrame(frame)
    v.pause()
    for(const el of [action,mute,skip,earth,hint])el.hidden=true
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
  skip.onclick=hint.onclick=earth.onclick=depart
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
  if(direct){v.hidden=true;depart()}
  else v.src='window/opening.mp4'
}
