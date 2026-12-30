import {english,tr} from './language.mjs?v=camp1'
const $=id=>document.getElementById(id)
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))

// Opening artwork. Project the night map onto a spherical limb before dawn.
function skyArtwork(){
  const canvas=$('sky'),ctx=canvas.getContext('2d',{alpha:false})
  let map=null,resizeTimer
  function paint(){
    const dpr=Math.min(1.8,devicePixelRatio,2200/Math.max(1,canvas.clientWidth))
    const w=canvas.width=Math.round(canvas.clientWidth*dpr)
    const h=canvas.height=Math.round(canvas.clientHeight*dpr)
    if(!w||!h)return
    let seed=811
    const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    const r=Math.max(w*1.12,h*.84), cx=w*.46, cy=h*.814+r
    const xSun=w*.66, ySun=cy-Math.sqrt(r*r-(xSun-cx)**2)
    const horizon=ctx.createRadialGradient(cx,cy,r-1,cx,cy,r+h*.49)
    for(const [t,v] of [[0,'#93c8ff'],[.008,'#436ca3'],[.025,'#183460'],[.08,'#0c1a35'],[.27,'#050b18'],[.66,'#010309'],[1,'#010206']])horizon.addColorStop(t,v)
    ctx.fillStyle=horizon;ctx.fillRect(0,0,w,h)
    for(let j=0;j<w*h/(820*dpr*dpr);j++){
      const x=rnd()*w,y=rnd()*h,p=rnd()**6
      ctx.globalAlpha=.12+p*.7
      ctx.fillStyle=rnd()<.18?'#f5d5ac':'#d6e5ff'
      ctx.beginPath();ctx.arc(x,y,(.28+rnd()*.41+p*.3)*dpr,0,Math.PI*2);ctx.fill()
      if(p>.966){
        ctx.globalAlpha=.23
        ctx.fillRect(x-3*dpr,y-.3*dpr,6*dpr,.6*dpr)
        ctx.fillRect(x-.3*dpr,y-3*dpr,.6*dpr,6*dpr)
      }
    }
    ctx.globalAlpha=1
    const start=Math.floor(cy-r),pixels=ctx.getImageData(0,start,w,h-start)
    const tilt=-.75,co=Math.cos(tilt),si=Math.sin(tilt)
    for(let y=start;y<h;y++){
      const ny=(cy-y)/r
      for(let x=0;x<w;x++){
        const nx=(x-cx)/r,z2=1-nx*nx-ny*ny
        if(z2<0)continue
        const z=Math.sqrt(z2),k=((y-start)*w+x)*4
        const lat=Math.asin(ny*co+z*si),lon=1.96+Math.atan2(nx,z*co-ny*si)
        const col=Math.floor((lon/(2*Math.PI)+.5)*2048)%2048
        const row=Math.floor((.5-lat/Math.PI)*1024)
        const index=4*(row*2048+col)
        const intensity=map?Math.max(0,map[index]-22)/233:0
        const lights=Math.pow(intensity,1.28)*(.6+.4*rnd())*Math.exp(-z*1.32)
        const atmosphere=Math.exp(-z*14)
        pixels.data[k]=2+lights*330+atmosphere*72
        pixels.data[k+1]=4+lights*225+atmosphere*146
        pixels.data[k+2]=9+lights*123+atmosphere*216
      }
    }
    ctx.putImageData(pixels,0,start)
    ctx.globalCompositeOperation='lighter'
    function glow(radius,stretch,color){
      ctx.save();ctx.translate(xSun,ySun);ctx.rotate(Math.asin((xSun-cx)/r));ctx.scale(1,stretch)
      const g=ctx.createRadialGradient(0,0,0,0,0,radius)
      g.addColorStop(0,color);g.addColorStop(.22,color+'66');g.addColorStop(1,color+'00')
      ctx.fillStyle=g;ctx.fillRect(-radius,-radius,2*radius,2*radius);ctx.restore()
    }
    const radius=Math.min(w*.45,h*.33)
    glow(radius,.44,'#774435');glow(radius*.7,.062,'#bc6130')
    glow(radius*.22,.52,'#ffc678');glow(radius*.08,.21,'#fff8e6')
    ctx.globalCompositeOperation='source-over'
  }
  const photo=new Image()
  photo.onload=()=>{
    const texture=document.createElement('canvas')
    texture.width=2048;texture.height=1024
    const c=texture.getContext('2d')
    c.drawImage(photo,0,0,2048,1024)
    map=c.getImageData(0,0,2048,1024).data
    paint()
  }
  photo.crossOrigin='anonymous' // Share the same-origin image request with Three.js.
  photo.src='night.jpg'
  paint()
  function resize(){clearTimeout(resizeTimer);resizeTimer=setTimeout(paint,100)}
  addEventListener('resize',resize)
  return ()=>{
    photo.onload=null;map=null;canvas.width=canvas.height=0
    removeEventListener('resize',resize);clearTimeout(resizeTimer)
  }
}

export function arrival(identify,onDepart,connect){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const overlay=$('arrival'), form=$('who'), input=$('visitor'), hello=$('hello')
  const credits=$('credits'),skip=$('skipCredits'),cards=[...credits.children]
  const holds=[2350,3000,3800,2450]
  let busy=false,frame,index=0,elapsed=0,previous
  function ask(){
    if(overlay.dataset.phase!=='credit')return
    cancelAnimationFrame(frame)
    document.removeEventListener('visibilitychange',pause)
    overlay.dataset.phase='ask'
    credits.hidden=skip.hidden=true
    if(connect)connect(()=>form.hidden=false)
    else form.hidden=false
  }
  function show(i){
    if(i>=cards.length)return ask()
    index=i
    elapsed=0
    previous=undefined
    cards.forEach((card,j)=>card.hidden=i!==j)
    credits.setAttribute('aria-label',cards[i].textContent.trim()+tr('。轻触进入下一幕','. Tap for next scene'))
    cards[i].style.opacity=reduced?1:0
  }
  function pause(){previous=undefined}
  // Count visible frames only. A stalled renderer or a background WebView
  // cannot advance a whole card while nobody can see it.
  function play(ms){
    if(!document.hidden){
      elapsed+=Math.min(100,ms-(previous??ms))
      previous=ms
      const remaining=holds[index]-elapsed
      if(remaining<=0)show(index+1)
      else if(!reduced)cards[index].style.opacity=Math.min(1,elapsed/460,remaining/490)
    }
    if(overlay.dataset.phase==='credit')frame=requestAnimationFrame(play)
  }
  credits.onclick=()=>{if(elapsed>300)show(index+1)}
  skip.onclick=ask
  document.addEventListener('visibilitychange',pause)
  show(0)
  frame=requestAnimationFrame(play)
  let cleanup
  try{cleanup=skyArtwork()}catch{ /* the form works without canvas */ }

  async function begin(anonymous){
    if(busy)return
    busy=true
    const name=anonymous?'':input.value.trim()
    form.setAttribute('aria-busy','true')
    $('notice').textContent=''
    input.readOnly=true
    input.blur()
    try{
      await identify(name)
    }catch(error){
      busy=false
      form.removeAttribute('aria-busy')
      input.readOnly=false
      $('notice').textContent=error.message==='429'?
        tr('尝试太频繁了，请稍后再试。','Please wait before trying again.'):error.message==='400'?
        tr('请检查名字中是否有特殊控制字符。','Please check your name for control characters.'):tr('暂时无法连接，请稍后重试。','Connection lost. Please retry.')
      return
    }
    form.hidden=true
    input.value=''
    hello.querySelector('p').textContent=name?tr('很高兴见到你，'+name+'。','Welcome, '+name+'.'):tr('很高兴见到你。','Welcome.')
    if(name){hello.hidden=false;await wait(reduced?950:2150)}
    overlay.classList.add('depart')
    const flight=$('flight')
    flight.removeAttribute('inert')
    flight.removeAttribute('aria-hidden')
    flight.classList.add('entering')
    onDepart()
    await wait(reduced?0:2000)
    cleanup?.();overlay.remove()
    flight.classList.remove('entering')
  }
  form.onsubmit=e=>{e.preventDefault();begin(false)}
  $('anonymous').onclick=()=>begin(true)
}
