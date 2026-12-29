// Only rotationally symmetric bloom belongs on the static orbit layer.
// Directional rays live in the Sun's rotating frame in procedural.mjs.
const gaussian=x=>Math.exp(-x*x)
function smooth(x){
  x=Math.max(0,Math.min(1,x))
  return x*x*(3-2*x)
}

function texture(w,h,sample){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d'),image=c.createImageData(w,h)
  for(let y=0;y<h;y++){
    for(let x=0;x<w;x++){
      const i=4*(y*w+x)
      const [red,green,blue]=sample((x+.5)/w,(y+.5)/h)
      // Transparent black keeps the faint background stars visible.
      const alpha=Math.min(255,Math.max(red,green,blue))
      if(alpha<.5)continue
      image.data[i]=255*red/alpha
      image.data[i+1]=255*green/alpha
      image.data[i+2]=255*blue/alpha
      image.data[i+3]=alpha
    }
  }
  c.putImageData(image,0,0)
  return canvas
}

// Warm lens scatter surrounds the limb. Keep the disc clear so that the
// moving photosphere, rather than the fixed optics, supplies its highlights.
function fan(u,v){
  const x=(u-.5)*12,y=(v-.5)*12,r=Math.hypot(x,y)
  if(r>6)return [0,0,0]
  const glow=55*gaussian(r/3.48)*smooth(6-r)
  const gold=26*gaussian(r/2.04)
  const scatterLight=24*gaussian((r-1.46)/.83)
  const bloom=43*gaussian((r-1)/.81)
  const rim=smooth((r-.68)/.48)
  return [rim*(glow+gold+bloom+.28*scatterLight),
          rim*(.62*glow+.66*gold+.8*bloom+.64*scatterLight),
          rim*(.37*glow+.34*gold+.53*bloom+scatterLight)]
}

// Broad-band intensity peaks along one arm. Distances are in optical core
// radii. Blue and amber peaks are deliberately out of phase.
function spike(u,v){
  const r=u*20,d=(v-.5)*1.6
  const width=.064+.046*gaussian(r/3.5)
  const line=gaussian(d/width)+.18*gaussian(d/(width*2.1))
  const power=line*smooth((r-.45)/1.24)*smooth((20-r)/4)*(.97+.075*Math.cos(12*r))
  const white=108*gaussian((r-3.36)/1.23)+34*gaussian((r-6.4)/2.8)
  const warm=62*gaussian((r-2.55)/.28)+94*gaussian((r-4.1)/.53)
            +55*gaussian((r-6.4)/.55)+72*gaussian((r-10.7)/1.93)+23*gaussian((r-16.8)/2.1)
  const cool=16*gaussian((r-3.07)/.35)+11*gaussian((r-7.8)/.65)
  const flare=104*gaussian(d/.29)*gaussian((r-1.45)/.85)
  return [flare+power*(white+warm),.94*flare+power*(.92*white+.64*warm+.55*cool),
          .82*flare+power*(.76*white+.34*warm+cool)]
}

let halo
export function sunlight(c,x,y,r){
  halo??=texture(384,384,fan)
  c.save()
  c.translate(x,y)
  c.globalCompositeOperation='lighter'
  c.drawImage(halo,-6*r,-6*r,12*r,12*r)
  c.restore()
}

// One day on the ruler advances three seconds of solar animation. Keep
// elapsed playback separate so a seek in either direction is reversible.
export function solarClock(reduced=false){
  let origin,lastDate,lastFrame,played=0
  return (date,frame,dragging=false)=>{
    origin??=date
    if(!reduced && !dragging && Math.abs(date-lastDate)<=10000)played+=(frame-lastFrame)/1000
    lastDate=date
    lastFrame=frame
    return played+(date-origin)*3/86400000
  }
}

// Random access in both directions, including multi-year jumps. Jitter each
// start by at most 1/2 the allowed variation in the interval. A golden-angle
// step with ±12° jitter clears the preceding two sites by at least 61°.
function schedule(random,period,jitter,shift){
  const seed=Math.floor(random()*4294967296),offset=random()*360
  function noise(i){
    let x=(i^seed)>>>0
    x=Math.imul(x^(x>>>16),0x7feb352d)
    x=Math.imul(x^(x>>>15),0x846ca68b)
    return ((x^(x>>>16))>>>0)/2147483648-1
  }
  function start(i){
    return shift+period*i+jitter*noise(2*i)
  }
  function index(seconds){
    const i=Math.floor((seconds-shift+jitter)/period)
    return start(i)>seconds?i-1:i
  }
  const angle=i=>(offset+137.508*i+12*noise(2*i+1))%360*Math.PI/180
  return {start,index,angle}
}

// The two live arches always occupy adjacent slots. Each lasts 9–16s.
export function coronalLoops(random=Math.random){
  const slot=schedule(random,6.25,1.75,-2.75)
  return seconds=>{
    const last=slot.index(seconds),pair=[]
    for(let i=last-1;i<=last;i++){
      const start=slot.start(i),duration=slot.start(i+2)-start
      pair[i&1]={angle:slot.angle(i),duration,start,phase:(seconds-start)/duration}
    }
    return pair
  }
}

// A nine-second eruption every 15–45 seconds, with a quiet opening.
export function solarWeather(random=Math.random){
  const slot=schedule(random,30,7.5,0)
  // Leave at least 15 seconds before the first burst. At most two
  // consecutive intervals can be shorter than 25 seconds.
  let first=0
  while(slot.start(first+1)-slot.start(first)<25)first++
  const origin=slot.start(first)+10
  return seconds=>{
    const i=slot.index(seconds+origin),angle=slot.angle(i)
    const phase=(seconds+origin-slot.start(i))/9
    const flash=smooth((phase-.32)/.19)*(1-smooth((phase-.51)/.28))
    return {phase:phase<1?phase:-1,angle,flash}
  }
}

export function starBeams(sun){
  const arm=texture(640,80,spike)
  const strips=[24,-32].map(angle=>{
    const canvas=document.createElement('canvas')
    canvas.width=1400;canvas.height=80
    canvas.setAttribute('aria-hidden','true')
    canvas.style.cssText='position:absolute;pointer-events:none;mix-blend-mode:screen;'+
      'transform:translate(-50%,-50%) rotate('+angle+'deg)'
    sun.before(canvas)
    return canvas.getContext('2d')
  })
  function resize(x,y,r){
    for(const {canvas} of strips){
      Object.assign(canvas.style,{left:x+'px',top:y+'px',width:28*r+'px',height:1.6*r+'px'})
    }
  }
  function draw(seconds,flash){
    for(const [i,c] of strips.entries()){
      c.setTransform(50,0,0,50,700,40)
      c.clearRect(-14,-.8,28,1.6)
      for(let j=0;j<2;j++){
        const t=seconds+i*3+j*1.7
        const breath=Math.sin(t*.82)+.45*Math.sin(t*1.37)
        const length=9.7+1.7*j-1.1*i+.62*breath+.62*flash
        const width=1.056+.058*breath+.13*flash
        c.globalAlpha=.37-.085*i+.055*j+.036*breath+.16*flash
        c.drawImage(arm,0,-width/2,length,width)
        // Sweep a soft highlight along the existing spectral profile.
        const phase=t*.105-Math.floor(t*.105)
        const x=phase*length
        c.save()
        c.translate(x,0)
        c.scale(1.55,.066)
        const band=c.createRadialGradient(0,0,0,0,0,1)
        band.addColorStop(0,'rgba(255,226,178,.16)')
        band.addColorStop(1,'rgba(255,224,171,0)')
        c.globalCompositeOperation='lighter'
        c.globalAlpha=Math.sin(phase*Math.PI)**2
        c.fillStyle=band
        c.fillRect(-1,-1,2,2)
        c.restore()
        c.scale(-1,1)
      }
    }
  }
  return {resize,draw}
}
