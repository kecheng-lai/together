import {worldAt,flights} from './world.mjs'
import {ease,projectPoint,city,sunPosition} from './camera.mjs'

// Manually traced on plain-night at 580 × 580 (VIIRS + © OSM contributors).
// These are illustrative centerlines, no vehicle traces or live GPS.
const roads=[
 [235,265,248,244,261,236,295,234,315,235,332,249,343,268,345,298,337,317,319,335,288,340,267,334,246,320,234,296,235,265],
 [216,268,203,218,196,196,173,182,160,169,147,165,131,149,105,132],
 [247,302,207,292,184,290,163,296,132,313,106,320,76,333,40,330],
 [325,268,352,248,374,224,405,203,433,192,466,164,505,134],
 [342,301,368,302,404,309,442,323,477,337,516,357],
 [291,331,289,362,290,402,288,430,290,467,288,499],
 [254,333,233,363,212,392,194,407,176,415,143,420,124,429,96,443],
 [290,245,296,219,310,192,321,157,335,131,353,109,370,82],
 [250,260,269,251,298,250,315,259,327,282,326,304,307,319,278,322,255,309,245,290,250,260]
].map(coords=>{
  const points=[]
  for(let i=0;i<coords.length;i+=2){
    const x=coords[i],y=coords[i+1],prev=points.at(-1)
    points.push({x,y,s:prev?prev.s+Math.hypot(x-prev.x,y-prev.y):0,
      lon:city.lon+(x-290)*136/580*360/34470,lat:city.lat+(290-y)*136/580*180/20016})
  }
  return points
})
function traffic(c,r,view,w,h,world,strength,still){
  const {seconds,traffic}=world
  c.lineCap='round'
  for(const [i,path] of roads.entries()){
    const pts=path.map(pt=>projectPoint(pt,view))
    const length=path.at(-1).s
    // A long exposure on fast seeks suppresses temporal aliasing.
    if(still<1){
      c.globalAlpha=(1-still)*strength*traffic*.4
      c.strokeStyle='#ffd099';c.lineWidth=1.35
      c.beginPath()
      for(const p of pts)c.lineTo(w/2+r*p.x,h/2-r*p.y)
      c.stroke()
    }
    if(still<.01)continue
    for(let j=0;j<length/6;j++){
      const density=ease((traffic-(j*.382+i*.21)%1+.095)/.19)
      if(!density)continue
      const dir=j%2?1:-1
      const d=length*((i+j+1)*.618034)+dir*seconds*(1.4+.32*(j%6))
      let s=(d%length+length)%length
      const k=path.findIndex(pt=>pt.s>s)
      if(k<1)continue
      // A signal near the next junction compresses and releases headways.
      const segment=path[k].s-path[k-1].s
      let f=(s-path[k-1].s)/segment
      const red=ease(.5+.7*Math.sin(seconds*.46+i*3+k))
      f+=dir*.83*red*f*(1-f)
      const a=pts[k-1],b=pts[k],dx=b.x-a.x,dy=b.y-a.y
      const inv=dir/Math.max(1e-8,Math.hypot(dx,dy))
      const x=w/2+r*(a.x+dx*f)+dy*inv*.93,y=h/2-r*(a.y+dy*f)+dx*inv*.93
      const tail=inv*(3+2.5*traffic-red)
      c.globalAlpha=strength*still*density*ease(Math.min(length-s,s)/5)
      c.strokeStyle=dir>0?'#fff3cb':'#d8492b'
      c.lineWidth=1.45;c.beginPath();c.moveTo(x,y);c.lineTo(x-tail*dx,y+tail*dy);c.stroke()
      c.fillStyle=dir>0?'#fffee8':'#ff8d62';c.fillRect(x-.86,y-.86,1.72,1.72)
    }
  }
  const plane=flights(seconds)
  if(plane){
    const pos=projectPoint({lon:city.lon+plane.dx/96,lat:city.lat+plane.dy/111},view)
    const x=w/2+r*pos.x,y=h/2-r*pos.y
    c.globalAlpha=strength*still*ease(Math.min(plane.f,1-plane.f)*9)
    c.fillStyle='#f66b43';c.fillRect(x-2,y,1.6,1.6)
    c.fillStyle='#fffde4';c.beginPath();c.arc(x,y,.65+1.5*plane.pulse,0,Math.PI*2);c.fill()
  }
}
// Sample each real centreline by distance, so reversing the ruler also
// reverses movement. Long seeks collapse the cars into the road lighting.
function streetTraffic(c,roads,frame,world,alpha,w,h){
  if(alpha<.01)return
  c.lineCap='round'
  const {traffic,seconds}=world
  for(let i=0;i<roads.length;i++){
    const {length,rank,pts}=roads[i]
    const spacing=380-28*rank
    const first=(i*.61803398875)%1
    const dir=i%2?1:-1
    if(first>traffic*.85+.08)continue
    const shift=seconds*dir*(11+rank*1.3+first*5)
    const offset=((shift%spacing)+spacing+first*spacing)%spacing
    let j=1
    for(let d=offset;d<length;d+=spacing){
      while(j<pts.length-1&&pts[j].s<=d)j++
      const a=pts[j-1],b=pts[j],segment=b.s-a.s
      if(segment<1)continue
      const dx=(b.x-a.x)/segment,dy=(b.y-a.y)/segment
      const x=a.x+(d-a.s)*dx,y=a.y+(d-a.s)*dy
      const [u,v]=frame.project(x,y)
      if(u<0||v<0||u>w||v>h)continue
      const tail=dir*(11+rank*2)
      const [tx,ty]=frame.project(x-dx*tail,y-dy*tail)
      c.globalAlpha=alpha*ease(Math.min(d,length-d)/42)
      c.strokeStyle=dir>0?'#fff4d0':'#fc5231'
      c.lineWidth=1.25
      c.beginPath();c.moveTo(u,v);c.lineTo(tx,ty);c.stroke()
      c.fillStyle=dir>0?'#fff':'#ffb88d';c.fillRect(u-.7,v-.7,1.4,1.4)
    }
  }
}
// Merge projected public lights at screen scale. Never merge the private lamp.
function regionalLights(c,points,view,px,py,r,w,h,lens){
  const cells=new Set()
  for(const point of points){
    const dot=projectPoint(point,view)
    if(dot.z<=0)continue
    const [x,y]=lens.district?lens.district.project(dot.x*6371000,dot.y*6371000):[px+dot.x*r,py-dot.y*r]
    if(x<0||x>w||y<0||y>h)continue
    const key=Math.floor(y/10)*Math.ceil(w/10)+Math.floor(x/10)
    if(cells.has(key))continue
    cells.add(key)
    c.globalAlpha=ease(dot.z/.15)*.82
    const glow=c.createRadialGradient(x,y,0,x,y,9)
    glow.addColorStop(0,'#fffbd8')
    glow.addColorStop(.23,'#fac384aa')
    glow.addColorStop(1,'#ff882200')
    c.fillStyle=glow;c.fillRect(x-9,y-9,18,18)
  }
}

export function surface(canvas){
  const c=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let active=false,last=-100
  return ({w,h,px,py,diameter,view,z,t,p,ms,lens,changed})=>{
    const events=lens.moment?[lens.moment]:lens.beams||[]
    const beams=lens.localLight?[...events,lens.localLight]:events.slice()
    if(lens.storyBeam)beams.push(lens.storyBeam)
    if(lens.focus?.mail)beams.push({...lens.focus.p,local:true,steady:true,start:lens.focus.start})
    const regions=lens.regions||[]
    const cars=z>1.81&&!reduced
    if(!cars&&!beams.length&&!regions.length&&!active)return
    if(!changed&&ms-last<40)return
    last=ms
    const scale=Math.min(devicePixelRatio,2,1800/Math.max(w,h))
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    }
    c.setTransform(scale,0,0,scale,0,0)
    c.clearRect(0,0,w,h)
    active=cars||beams.length>0||regions.length>0
    if(!active)return
    const r=diameter/2
    c.save()
    if(cars){
      const night=ease((.12-projectPoint(city,sunPosition(t,p)).z)/.24)
      const f=lens.district,world=worldAt(t),k=f?.blend??0
      const strength=(.22+.78*night)*ease((z-1.81)/.16)
      if(k<1)traffic(c,r,view,w,h,world,strength*(1-k),lens.still??1)
      if(k>0)streetTraffic(c,lens.roads,f,world,strength*k*(lens.still??1),w,h)
    }
    c.beginPath();c.arc(px,py,r,0,Math.PI*2);c.clip()
    c.globalCompositeOperation='lighter'
    if(regions.length)regionalLights(c,regions,view,px,py,r,w,h,lens)
    for(const beam of beams){
      // A stable illustrative spot in the inner city, never a visitor location.
      let place=beam
      if(z>1.45&&beam.city==='成都'&&beam.id){
        const seed=parseInt(beam.id.slice(0,6),16)
        const local=lens.district
        const limit=local?Math.min(1,.35*Math.min(w,h)/local.scale/6800):1
        const radius=ease((z-1.45)/.45)*(1+seed%58/10)*limit
        place={lon:beam.lon+Math.cos(seed)*radius/96,lat:beam.lat+Math.sin(seed)*radius/111}
      }
      const dot=projectPoint(place,view)
      if(dot.z<=0)continue
      const [x,y]=lens.district&&(beam.local||beam.city==='成都')
        ?lens.district.project(dot.x*6371000,dot.y*6371000):[px+dot.x*r,py-dot.y*r]
      if(x< -65||y< -65||x>w+65||y>h+65)continue
      const age=(ms-beam.start)/1000
      if(age<0)continue
      const isMoment=beam===lens.moment
      const breath=beam.reduced?1:.86+.14*Math.cos(age*2.2)
      const power=isMoment?breath*ease(age/1.25)*ease((beam.duration/1000-age)/1.5):beam.steady?ease(age/2):(.16*ease(age/.8)+.84*ease((age-.8)/1.2))*(1-ease((age-2)/3))
      if(!power)continue
      const size=beam.local?12+18*ease(z):isMoment?(9+10*ease(z))*breath:(.28+.72*ease(z))*(beam.steady?12:14+18*ease((age-1.8)/2.4)+12*ease(z-1))
      c.globalAlpha=power*ease(dot.z/.15)*(isMoment?.95:.32+.68*ease(z))
      if(beam===lens.storyBeam&&age<3.7&&!beam.reduced){
        c.strokeStyle='#ffdd96'
        const pulse=(age-1.3)%1.2
        c.save()
        c.globalAlpha*=Math.max(0,1-pulse/1.2)
        c.beginPath();c.arc(x,y,10+Math.max(0,pulse)*26,0,Math.PI*2);c.stroke()
        c.restore()
      }
      if(beam.local){
        c.strokeStyle='#ffdf9c99'
        c.lineWidth=1
        c.beginPath();c.arc(x,y,7+ease(z)*4,0,Math.PI*2);c.stroke()
      }
      const glow=c.createRadialGradient(x,y,0,x,y,size)
      glow.addColorStop(0,'#fff9d9');glow.addColorStop(.12,'#ffcc84bc');glow.addColorStop(.38,'#ff973d48');glow.addColorStop(1,'#ff801000')
      c.fillStyle=glow;c.fillRect(x-size,y-size,2*size,2*size)
      c.fillStyle='#fffde9';c.beginPath();c.arc(x,y,.8+ease(z)*1.15,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
}
