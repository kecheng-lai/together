import {cityLabels} from './city-labels.mjs?v=helm1'
import {lunarControls} from './lunar-camera.mjs?v=contact3'
import {life} from './life.mjs?v=post1'
import {districtFrame} from './district.mjs'
import {passage} from './passage.mjs?v=helm1'
import {worldAt} from './world.mjs'
import {surface} from "./surface.mjs?v=radio27"
import {sunlight,starBeams,solarWeather} from './sunlight.mjs'
import {wrap,sidereal,city,ease,framing,projectPoint,axes,systemCamera,projectVector,equatorial,observer,scrubCamera} from './camera.mjs?v=helm1'
import {lunarScene} from './moon.mjs?v=museum1'
const tau=2*Math.PI,au=149597870.7
const $=id=>document.getElementById(id)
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

export function scene(orbit,met,lens){
  const moments=life(lens)
  const paint=surface($("trace"))
  const system=$('system'),pin=$('pin'),approach=$('approach')
  const sun=$('sun'),planet=$('planet'),starCanvas=$('star'),earth=$('earth')
  const beams=starBeams(sun),weather=solarWeather(()=>.41857)
  const ref=orbit.at(Date.UTC(2026,11,29,12))
  const orientation=Math.atan2(ref.y,ref.x)+.555
  const base=systemCamera(orientation),systemAxes=axes(base)
  Object.assign(lens,{base,lon:base.lon,lat:base.lat,roll:base.roll})
  lens.scope=lunarControls(lens)
  const labels=cityLabels(lens)
  const moon=lunarScene($('moon'),$('phase'),lens),locate=$('locate')
  let cx,cy,rx,size,drawStar,drawGlobe,w,h,revision
  let prev=0,previousT,prevEarth=0,lag=0
  // The camera is fixed in J2000. Only rotate and flatten the projection.
  function project(p){
    const q=projectVector(equatorial(p),systemAxes)
    return [cx+rx*q.x/au,cy-rx*q.y/au]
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
    w=$('space').clientWidth;h=$('space').clientHeight
    const portrait=w/h<.8
    size=Math.min(.965*w,.878*h)
    cx=.5*w;cy=portrait?h*.486:h*.518
    rx=size*.46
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
  let recoverStar,recoverGlobe
  function staticSun(){recoverStar=drawStar;drawStar=null;starCanvas.classList.add('flat');beams.draw(0,0)}
  function staticEarth(){
    recoverGlobe=drawGlobe;drawGlobe=null
    lens.go(0)
    $('trace').getContext('2d').clearRect(0,0,innerWidth,innerHeight)
    earth.classList.add('flat')
    lens.limit=lens.available=0
    approach.disabled=true
    pin.hidden=locate.hidden=true
  }
  if(starCanvas.getContext('webgl2',{alpha:true,antialias:false}))
    import('./star.mjs').then(m=>m.star(starCanvas,staticSun)).then(fn=>{drawStar=fn}).catch(staticSun)
  else staticSun()
  const renderer=earth.getContext('webgl2',{alpha:true,antialias:false})
    ?import('./globe.mjs?v=helm1').then(m=>m.globe(earth,staticEarth))
    :import('./canvas-earth.mjs?v=helm1').then(m=>m.canvasEarth(earth))
  renderer.then(fn=>{drawGlobe=fn;lens.revision++}).catch(staticEarth)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  // Three rebuilds its GL state on restore. Keep the original draw closures
  // and let it upload CPU-backed textures again, including during rehearsal.
  for(const canvas of [earth,starCanvas]){
    canvas.addEventListener('webglcontextlost',event=>event.preventDefault())
    canvas.addEventListener('webglcontextrestored',()=>{
      canvas.classList.remove('flat')
      if(canvas===earth){
        lens.limit=2;lens.available=1;approach.disabled=false
        drawGlobe=recoverGlobe;earth.style.transform=''
      }else drawStar=recoverStar
      setup()
    })
  }
  const steady=scrubCamera(),crossing=passage(orbit)
  let lastView,inPassage=false
  let lastWorld,previousMs=0,calm=1
  let step=matchMedia('(pointer:coarse)').matches?1000/20:1000/24
  return (t,p,meeting,ms,dragging=false)=>{
    if(meeting!==met){met=meeting;orbitPath()}
    const clock=lens.passage
    const orbital=lens.archive?.orbital||((!lens.archive?.active||lens.archive.preview)&&lens.z<.94)
    const end=clock&&orbital?observer(clock.to,base,{...lens,z:lens.archive?.orbital?0:lens.z}):null
    const shot=crossing(clock,lastView??observer(clock?.from??t,base,lens),lens.archive?.destination,end)
    const orbitRay=projectVector(equatorial(shot?.p??p),systemAxes)
    const x=cx+rx*orbitRay.x/au,y=cy-rx*orbitRay.y/au
    const world=shot?.sample.world??worldAt(t)
    const boundary=inPassage&&!shot
    if(shot||boundary){
      $('flight').classList.toggle('timePassage',!!shot)
      $('flight').style.setProperty('--exposure',shot?.opacity??1)
    }
    inPassage=!!shot
    const dt=Math.min(250,Math.max(1,ms-previousMs))
    const span=Math.abs(t-(lastWorld??t))
    const target=dragging?0:1-ease((span/dt-1)/60)
    calm+= (target-calm)*(target<calm?1:1-Math.exp(-dt/280))
    lens.still=reduced?0:calm
    lastWorld=t;previousMs=ms
    const seconds=world.solar
    const short=world.seconds
    labels.tick(ms,t)
    const offset=steady(lens,t,ms,dt)
    const moving=previousT===undefined||Math.abs(t-previousT)>10000||span>dt*2
    const ready=lens.blocksReady?ease((ms-lens.blocksReady)/1550):0
    const changed=!!shot||boundary||moving||revision!==lens.revision||ready!==lens.districtReady
    lens.districtReady=ready
    const {z}=lens,follow=ease(z)
    let view=shot?.view??observer(t,base,lens,offset)
    lastView=view
    if(shot&&z>=.94&&z<=1&&!orbital){
      // Store the displayed pose so that a finger can take over mid-shot.
      lens.lon=wrap(view.lon+sidereal(t))
      lens.lat=view.lat
    }
    lens.roll=view.roll
    const baseDiameter=labels.scale*framing(w,h,z,size*.145)*(shot?.scale??1)
    lens.district=z>1.57&&ready?districtFrame(w,h,baseDiameter,z,ready):null
    let diameter=lens.district?12742000*Math.max(w,h)/lens.district.span:baseDiameter
    let px=x+(w/2-x)*follow,py=y+(h/2-y)*follow
    const sample=shot?.sample??{t,p}
    const lunar=moon(sample.t,sample.p,{view,diameter,px,py},z,w,h,ms,changed&&shot?.opacity!==0)
    if(lunar)({view,px,py,diameter}=lunar.earth)
    if(!lunar&&lens.archive?.active)lens.archive.earth(view,px,py,diameter)
    const width=z>1?w:diameter/.9,height=z>1?h:width
    if(changed){
      revision=lens.revision
      previousT=t
      Object.assign(planet.style,{left:px+'px',top:py+'px',width:width+'px',height:height+'px'})
      if(!lunar&&!approach.hidden)Object.assign(approach.style,{left:px+'px',top:py+'px',width:diameter+'px'})
      const k=Math.min(diameter/(size*.145),7)
      system.style.transform=z?'matrix('+[k,0,0,k,px-k*x,py-k*y]+')':''
      system.style.opacity=1-ease((z-.32)/.30)
      planet.style.opacity=lunar?.opacity??1
      $('trace').style.opacity=lunar?.opacity??1
      if(lunar)system.style.opacity=Number(system.style.opacity)*(1-ease(lens.moonFocus*2))
      const dot=projectPoint(city,view)
      locate.hidden=z<.94||z>1.1||!drawGlobe||lens.limit<2
      pin.hidden=z<.75||z>1.22||dot.z<.055||!drawGlobe||lens.limit<2
      if(!pin.hidden)Object.assign(pin.style,{left:px+dot.x*diameter/2+'px',top:py-dot.y*diameter/2+'px',
        opacity:ease((z-.75)/.2)*(1-ease((z-1)/.22))*ease((dot.z-.055)/.12)})
    }
    // A seek must update all bodies in this frame, even with motion reduced.
    if(z<.62&&!(lens.moonFocus>.5)&&(!prev||changed||(!reduced&&ms-prev>=step-1))){
      if(ms-prev>85&&ms-prev<1000){if(++lag>15)step=83}else lag=Math.max(0,lag-1)
      if(drawStar)try{
        const event=weather(seconds)
        // Preserve short-lived solar activity when the ruler is at rest.
        const pulse=weather(short)
        const k=lens.still
        if(k>.5){
          Object.assign(event,pulse)
          event.flash*=2*k-1
        }else event.flash*=1-2*k
        drawStar(seconds,sample.t,event,short,k)
        beams.draw(seconds+.55*k*Math.sin(short*.63),event.flash)
      }catch{staticSun()}
      if(drawStar)prev=ms
    }
    const frame={w,h,px,py,diameter,view,z,t:sample.t,p:sample.p,ms,lens,changed}
    if(shot?.opacity!==0)labels.draw(frame)
    if(drawGlobe){
      lens.drawMail?.(frame)
      moments(frame)
      paint(frame)
    }else $('moment').hidden=true
    const cadence=drawGlobe?.cpu?1000:z>1.7?135:Math.max(67,step)
    if(drawGlobe&&(!prevEarth||changed||drawGlobe.loading()||(!reduced&&ms-prevEarth>=cadence))){
      try{drawGlobe(sample.t,sample.p,{lens,view,width,height,diameter,ms,orbitRay,wave:shot?.wave})}catch(error){console.error(error);staticEarth()}
      prevEarth=ms
    }
  }
}
