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
function traffic(c,r,view,w,h,seconds,strength){
  for(const [i,path] of roads.entries()){
    const pts=path.map(pt=>projectPoint(pt,view))
    const length=path.at(-1).s
    for(let j=0;j<length/14;j++){
      const dir=j%2?1:-1
      const d=(length*((i+j+1)*.618034)+dir*seconds*(.65+.22*(j%6)))%length
      const s=(d+length)%length
      const k=path.findIndex(pt=>pt.s>s)
      if(k<1)continue
      const f=(s-path[k-1].s)/(path[k].s-path[k-1].s)
      const a=pts[k-1],b=pts[k],dx=b.x-a.x,dy=b.y-a.y
      const x=w/2+r*(a.x+dx*f),y=h/2-r*(a.y+dy*f)
      const tail=dir*2.9/Math.hypot(dx,dy)
      c.globalAlpha=strength*(.54+.39*Math.sin(j*73+i)**2)*ease(Math.min(length-s,s)/5)
      c.strokeStyle=dir>0?'#fff3ce':'#e55031'
      c.lineWidth=.94;c.beginPath();c.moveTo(x,y);c.lineTo(x-tail*dx,y+tail*dy);c.stroke()
    }
  }
}
export function surface(canvas){
  const c=canvas.getContext('2d')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let active=false,last=-100
  return ({w,h,px,py,diameter,view,z,t,p,ms,lens,changed})=>{
    const beams=lens.beams||[]
    const cars=z>1.81&&!reduced
    if(!cars&&!beams.length&&!active)return
    if(!changed&&ms-last<40)return
    last=ms
    const scale=Math.min(devicePixelRatio,2,1800/Math.max(w,h))
    if(canvas.width!==Math.round(w*scale)||canvas.height!==Math.round(h*scale)){
      canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale)
    }
    c.setTransform(scale,0,0,scale,0,0)
    c.clearRect(0,0,w,h)
    active=cars||beams.length>0
    if(!active)return
    const r=diameter/2
    c.save()
    if(cars){
      const night=ease((.12-projectPoint(city,sunPosition(t,p)).z)/.24)
      const hour=(t/3600000+8)%24
      traffic(c,r,view,w,h,ms/1000,night*ease((z-1.81)/.19)*(.4+.6*ease(Math.abs(hour-3)/4)))
    }
    c.beginPath();c.arc(px,py,r,0,Math.PI*2);c.clip()
    c.globalCompositeOperation='lighter'
    for(const beam of beams){
      // A stable illustrative spot in the inner city, never a visitor location.
      let place=beam
      if(z>1.45&&beam.city==='成都'&&beam.id){
        const seed=parseInt(beam.id.slice(0,6),16)
        const radius=ease((z-1.45)/.45)*(1+seed%58/10)
        place={lon:beam.lon+Math.cos(seed)*radius/96,lat:beam.lat+Math.sin(seed)*radius/111}
      }
      const dot=projectPoint(place,view)
      if(dot.z<=0)continue
      const x=px+dot.x*r,y=py-dot.y*r
      if(x< -65||y< -65||x>w+65||y>h+65)continue
      const age=(ms-beam.start)/1000
      if(age<0)continue
      const power=beam.steady?ease(age/2):(.16*ease(age/.8)+.84*ease((age-.8)/1.2))*(1-ease((age-2)/3))
      if(!power)continue
      const size=(.28+.72*ease(z))*(beam.steady?12:14+18*ease((age-1.8)/2.4)+12*ease(z-1))
      c.globalAlpha=power*ease(dot.z/.15)*(.32+.68*ease(z))
      const glow=c.createRadialGradient(x,y,0,x,y,size)
      glow.addColorStop(0,'#fff9d9');glow.addColorStop(.12,'#ffcc84bc');glow.addColorStop(.38,'#ff973d48');glow.addColorStop(1,'#ff801000')
      c.fillStyle=glow;c.fillRect(x-size,y-size,2*size,2*size)
      c.fillStyle='#fffde9';c.beginPath();c.arc(x,y,.8+ease(z)*1.15,0,Math.PI*2);c.fill()
    }
    c.restore()
  }
}
