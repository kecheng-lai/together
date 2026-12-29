import {sunlight,starBeams,solarWeather,solarClock} from './sunlight.mjs'
const tau=2*Math.PI,au=149597870.7
const $=id=>document.getElementById(id)
const tilt=19*Math.PI/180,co=Math.cos(tilt),si=Math.sin(tilt)
const sunDiameter=.10 // fraction of the composition, independent of planet size

function plane(canvas){
  const dpr=Math.min(devicePixelRatio,2.5)
  const w=canvas.clientWidth,h=canvas.clientHeight
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  const c=canvas.getContext('2d')
  c.setTransform(dpr,0,0,dpr,0,0)
  return {c,w,h}
}
function stars(){
  const {c,w,h}=plane($('stars'))
  let seed=719
  function rng(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<w*h/3200;i++){
    const x=rng()*w,y=rng()*h,b=rng()**3
    c.fillStyle=rng()<.56?'#f6dab1':'#c3d9f3'
    c.globalAlpha=.12+.56*b
    c.beginPath();c.arc(x,y,.22+.45*b,0,tau);c.fill()
  }
}

export function scene(orbit,met){
  const sun=$('sun'),planet=$('planet'),starCanvas=$('star'),earth=$('earth')
  const beams=starBeams(sun),weather=solarWeather()
  const ref=orbit.at(Date.UTC(2026,11,29,12))
  const view=Math.atan2(ref.y,ref.x)+.555
  const ca=Math.cos(view),sa=Math.sin(view)
  let cx,cy,rx,ry,size,drawStar,drawGlobe
  let prev=0,previousT,prevEarth=0,lag=0
  // The camera is fixed in J2000. Only rotate and flatten the projection.
  function project({x,y}){
    const X=rx*(x*ca+y*sa)/au,Y=ry*(x*sa-y*ca)/au
    return [cx+X*co-Y*si,cy+X*si+Y*co]
  }
  function orbitPath(){
    const {c}=plane($('track'))
    const g=c.createLinearGradient(cx,cy-rx*.52,cx,cy+rx*.52)
    g.addColorStop(0,'rgba(181,184,191,.32)')
    g.addColorStop(.5,'rgba(199,200,201,.47)')
    g.addColorStop(1,'rgba(218,218,215,.65)')
    c.strokeStyle=g;c.lineWidth=devicePixelRatio>1?.57:.77
    c.beginPath()
    for(let j=0;j<720;j++){
      const p=orbit.at(Date.UTC(2026,0,1)+j/720*365.256*86400000)
      c.lineTo(...project(p))
    }
    c.closePath();c.stroke()
    sunlight(c,cx,cy,size*sunDiameter/2)
    if(met){
      const [x,y]=project(orbit.at(met))
      c.fillStyle='#ffdfac';c.beginPath();c.arc(x,y,2.5,0,tau);c.fill()
    }
  }
  function setup(){
    stars()
    const w=$('space').clientWidth,h=$('space').clientHeight
    const portrait=w/h<.8
    size=Math.min(.965*w,.878*h)
    cx=.5*w;cy=portrait?h*.486:h*.518
    rx=size*.46;ry=rx*.40
    sun.style.cssText='left:'+cx+'px;top:'+cy+'px;width:'+(size*sunDiameter*4)+'px'
    beams.resize(cx,cy,size*sunDiameter/2)
    planet.style.width=size*.145/.9+'px'
    // A paused date still needs a new projection and fresh canvas sizes.
    previousT=undefined
    prev=prevEarth=0
    orbitPath()
  }
  setup()
  addEventListener('resize',setup)
  document.fonts.ready.then(setup)
  function staticSun(){drawStar=null;starCanvas.classList.add('flat');beams.draw(0,0)}
  function staticEarth(){drawGlobe=null;earth.classList.add('flat')}
  import('./star.mjs').then(m=>m.star(starCanvas,staticSun)).then(fn=>{drawStar=fn}).catch(staticSun)
  import('./globe.mjs').then(m=>m.globe(earth,staticEarth)).then(fn=>{drawGlobe=fn}).catch(staticEarth)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const clock=solarClock(reduced)
  let step=matchMedia('(pointer:coarse)').matches?1000/20:1000/24
  return (t,p,meeting,ms,dragging=false)=>{
    if(meeting!==met){met=meeting;orbitPath()}
    const [x,y]=project(p),dx=cx-x,dy=y-cy,d=Math.hypot(dx,dy)
    const seconds=clock(t,ms,dragging)
    const moving=previousT===undefined||Math.abs(t-previousT)>10000
    if(moving){
      previousT=t
      planet.style.left=x.toFixed(3)+'px';planet.style.top=y.toFixed(3)+'px'
    }
    if(earth.classList.contains('flat'))earth.style.transform='rotate('+(Math.atan2(-dy,dx)*180/Math.PI+147)+'deg)'
    // A seek must update both bodies in this frame, even with motion reduced.
    if(!prev||moving||(!reduced&&ms-prev>=step-1)){
      if(ms-prev>85&&ms-prev<1000){if(++lag>15)step=83}else lag=Math.max(0,lag-1)
      if(drawStar)try{
        const event=weather(seconds)
        drawStar(seconds,t,event)
        beams.draw(seconds,event.flash)
      }catch{staticSun()}
      if(drawStar)prev=ms
    }
    if(drawGlobe&&(!prevEarth||moving||(!reduced&&ms-prevEarth>=Math.max(67,step)))){
      try{drawGlobe(t,dx/d,dy/d,p,seconds)}catch{staticEarth()}
      prevEarth=ms
    }
  }
}
