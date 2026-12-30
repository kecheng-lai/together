import {english,tr} from './language.mjs?v=camp1'
import {cityName} from './cities.mjs?v=camp1'
import {ease,projectPoint} from './camera.mjs'
import {chooseMoment} from './moments.mjs?v=camp1'

const $=id=>document.getElementById(id)
const rect=selector=>document.querySelector(selector).getBoundingClientRect()

// Try the open sky below the globe, then above it or to either side.
// Measure the actual text, including wrapped visitor messages and large fonts.
function place(box,{w,h,px,py,diameter,z}){
  const top=rect('main').bottom+9,bottom=rect('footer').top-10
  const earth={x:px,y:py,r:diameter/2+9}
  const bodies=[earth]
  if(!z)bodies.push({x:w/2,y:h*(w/h<.8?.486:.518),r:rect('#sun').width*.22})
  const moon=rect('#moon')
  if(moon.width)bodies.push({x:moon.x+moon.width/2,y:moon.y+moon.height/2,r:moon.width/2+3})
  const controls=['#phase','#locate','#back'].map(rect).filter(r=>r.width)
  const floor=Math.max(...bodies.slice(0,z?1:2).map(b=>b.y+b.r))
  const side=w/2-(z?earth.r:.455*h)
  const widths=[Math.min(w*.94,480),Math.min(w*.48,280),Math.min(w*.39,220)]
  if(side>202)widths.unshift(Math.min(420,side-36))
  for(const width of widths){
    box.style.width=width+'px'
    const {width:a,height:b}=box.getBoundingClientRect()
    const left=(w-a)/2
    const slots=[[left,Math.min(bottom-b,Math.max(floor+(bottom-floor-b)/2,h*.71-b/2))],
      [left,bottom-b],[left,top+6],[12,h/2-b/2],[w-a-12,h/2-b/2],
      [12,bottom-b],[w-a-12,bottom-b],[12,top+6],[w-a-12,top+6]]
    if(side>202&&a<=side-34){
      const inset=(side-a)/2
      slots.unshift([inset,h/2-b/2],[w-inset-a,h/2-b/2])
    }
    if(z)slots.push([left,earth.y-earth.r-b-1])
    for(const [x,y] of slots){
      if(y<top||y+b>bottom+.1||x<0||x+a>w)continue
      if(controls.some(r=>x+a>r.left&&x<r.right&&y+b>r.top&&y<r.bottom))continue
      if(bodies.some(p=>Math.hypot(Math.max(x-p.x,0,p.x-x-a),Math.max(y-p.y,0,p.y-y-b))<p.r))continue
      box.style.left=x+'px'
      box.style.top=y+'px'
      return true
    }
  }
  return false
}

export function life(lens){
  const box=$('moment'),label=box.querySelector('span'),clock=box.querySelector('time')
  const source=box.querySelector('small'),line=box.querySelector('p')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const recent=new Map()
  let next,lastT,lastMs,revision
  function stop(ms,delay){
    box.hidden=true
    if(lens.moment)$('flight').classList.remove('reading')
    lens.moment=null
    next=ms+delay
  }
  const interrupt=()=>stop(performance.now(),2400)
  for(const event of ['pointerdown','wheel','keydown','resize','pageshow'])
    addEventListener(event,interrupt,{passive:true})
  document.addEventListener('visibilitychange',interrupt)
  return frame=>{
    const {t,view,ms,z}=frame
    // A slow render can skew the RAF timestamp relative to the live clock.
    // A frame stall is not a time seek and must not erase the previous city.
    const drift=Math.abs((t-lastT)-(ms-lastMs))
    const seek=drift>5000||(!lens.live&&drift>150)
    const moving=revision!==lens.revision||seek
    lastT=t;lastMs=ms;revision=lens.revision
    if(drift>300000)recent.clear()
    if(lens.floating||moving||lens.busy||lens.showing||lens.beams.length||!$('update').hidden||
        (z!==0&&z!==1)||$('echo').classList.contains('visible')){
      stop(ms,2400)
      return
    }
    if(ms<next)return
    if(!lens.moment){
      for(const [key,until] of recent)if(ms>=until)recent.delete(key)
      const posts=z===1&&lens.live&&lens.mailFeed
      if(posts?.total>=50){next=ms+3000;return}
      const item=chooseMoment(t,view,posts?[]:lens.stories,recent)
      if(!item){next=ms+3500;return}
      const real=item.at!==undefined
      label.textContent=cityName(item.city,english)
      clock.textContent=(real?item.date+' ':'')+item.clock
      clock.dateTime=new Date(item.at??t).toISOString()
      source.textContent=real?tr('访客投稿','Visitor post'):tr('此刻的想象','Imagined')
      line.textContent=item.text
      box.hidden=false
      box.style.opacity=0
      if(!place(box,frame)){
        recent.set(item.id??item.city,ms+20000)
        stop(ms,1200)
        return
      }
      recent.set(item.id??item.city,ms+(real?120000:85000))
      $('flight').classList.add('reading')
      lens.moment={...item,start:ms,duration:Math.max(8000,4000+[...item.text].length*175),reduced}
    }
    const m=lens.moment,age=ms-m.start
    if(age>=m.duration||projectPoint(m,view).z<=.08||
       (m.id&&!lens.stories.some(s=>s.id===m.id))){
      stop(ms,6000)
      return
    }
    box.style.opacity=reduced?1:ease((age-750)/1100)*ease((m.duration-age-350)/1300)
  }
}
