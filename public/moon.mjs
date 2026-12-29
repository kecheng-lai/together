// All distances in km, time in UTC ms. Dominant periodic terms of Meeus,
// Astronomical Algorithms ch. 47. Angles of date -> approximate J2000 ecliptic.
import {axes,ease,equatorial,projectVector,wrap} from './camera.mjs'
const rad=Math.PI/180
const sin=x=>Math.sin(x*rad),cos=x=>Math.cos(x*rad)
const unit=({x,y,z})=>{
  const d=Math.hypot(x,y,z)
  return {x:x/d,y:y/d,z:z/d}
}
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z
const cross=(a,b)=>({x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x})

export function lunarOrbit(t){
  const days=(t-Date.UTC(2000,0,1,12)+69000)/86400000
  const T=days/36525,tt=T*T
  const L=218.3164477+481267.88123421*T-.0015786*tt
  const D=297.8501921+445267.1114034*T-.0018819*tt
  const M=357.5291092+35999.0502909*T-.0001536*tt
  const m=134.9633964+477198.8675055*T+.0087414*tt
  const F=93.272095+483202.0175233*T-.0036539*tt
  const E=1-.002516*T
  const lon=wrap(L-1.397*T+6.288774*sin(m)+1.274027*sin(2*D-m)+.658314*sin(2*D)
    +.213618*sin(2*m)-.185116*E*sin(M)-.114332*sin(2*F)+.058793*sin(2*D-2*m)
    +.057066*E*sin(2*D-M-m)+.053322*sin(2*D+m)+.045758*E*sin(2*D-M)
    -.040923*E*sin(M-m)-.03472*sin(D)-.030383*E*sin(M+m)+.015327*sin(2*D-2*F)
    -.012528*sin(m+2*F)+.01098*sin(m-2*F)+.010675*sin(4*D-m)+.010034*sin(3*m))
  const lat=5.128122*sin(F)+.280602*sin(m+F)+.277693*sin(m-F)+.173237*sin(2*D-F)
    +.055413*sin(2*D-m+F)+.046271*sin(2*D-m-F)+.032573*sin(2*D+F)
    +.017198*sin(2*m+F)+.009266*sin(2*D+m-F)+.008822*sin(2*m-F)
    +.008216*E*sin(2*D-M-F)+.004324*sin(2*D-2*m-F)
  const km=385000.56-20905.355*cos(m)-3699.111*cos(2*D-m)-2955.968*cos(2*D)
    -569.925*cos(2*m)+48.888*E*cos(M)-3.149*cos(2*F)+246.158*cos(2*D-2*m)
    -152.138*E*cos(2*D-M-m)-170.733*cos(2*D+m)-204.586*E*cos(2*D-M)
    -129.62*E*cos(M-m)+108.743*cos(D)+104.755*E*cos(M+m)
  const position=equatorial({x:km*cos(lat)*cos(lon),y:km*cos(lat)*sin(lon),z:km*sin(lat)})
  // Mean synchronous spin, independent of instantaneous orbital speed.
  // IAU WGCCRE lunar pole and prime meridian, leading periodic corrections.
  const e1=125.045-.0529921*days,e2=250.089-.1059842*days,e3=260.008+13.0120009*days
  const ra=269.9949+.0031*T-3.8787*sin(e1)-.1204*sin(e2)+.07*sin(e3)
  const dec=66.5392+.013*T+1.5419*cos(e1)+.0239*cos(e2)-.0278*cos(e3)
  const W=38.3213+13.17635815*days+3.561*sin(e1)+.1208*sin(e2)-.0642*sin(e3)
  const body=axes({lon:ra,lat:dec,roll:W})
  return {lon,lat,km,position,body}
}

export function moonAt(t,p){
  const moon=lunarOrbit(t)
  const {x,y,z}=moon.position,earth=equatorial(p)
  const light=unit({x:-earth.x-x,y:-earth.y-y,z:-earth.z-z})
  const towardEarth=unit({x:-x,y:-y,z:-z})
  const right=unit(cross({x:0,y:0,z:1},towardEarth))
  const up=cross(towardEarth,right)
  const geocentric=[right.x,right.y,right.z,up.x,up.y,up.z,towardEarth.x,towardEarth.y,towardEarth.z]
  const fraction=(1+dot(towardEarth,light))/2
  const phase=(moon.lon-Math.atan2(-p.y,-p.x)/rad+720)%360
  const quarter=Math.round(phase/90)
  const name=Math.abs(phase-90*quarter)<3
    ?['新月','上弦月','满月','下弦月'][quarter%4]
    :['蛾眉月','盈凸月','亏凸月','残月'][Math.floor(phase/90)]
  return {...moon,light,geocentric,fraction,name}
}

// The orbital diagram compresses the Earth–Moon distance only after computing
// light and orientation. A separate disk shows the actual geocentric phase.
export function lunarProjection(moon,view,diameter){
  const q=projectVector(moon.position,view.inertial)
  const scale=diameter*1.35/384400
  return {dx:q.x*scale,dy:-q.y*scale,front:q.z>0,size:diameter*1737.4/6371}
}

// Small disks share an orthographic ray/sphere intersection. The dark maria
// are stylized albedo features in body coordinates, never screen-space masks.
function disk(canvas,moon,frame,size){
  const n=Math.min(176,Math.max(36,Math.ceil(size*2)))
  if(canvas.width!==n||canvas.height!==n)canvas.width=canvas.height=n
  const c=canvas.getContext('2d'),img=c.createImageData(n,n),out=img.data
  const L=projectVector(moon.light,frame)
  const m=moon.body
  const axis=i=>projectVector({x:m[i],y:m[i+1],z:m[i+2]},frame)
  const A=axis(0),B=axis(3),C=axis(6)
  for(let j=0,i=0;j<n;j++){
    const y=1-(2*j+1)/n
    for(let k=0;k<n;k++,i+=4){
      const x=(2*k+1)/n-1,r=x*x+y*y
      if(r>=1)continue
      const z=Math.sqrt(1-r),mu=x*L.x+y*L.y+z*L.z
      const u=A.x*x+A.y*y+A.z*z,v=B.x*x+B.y*y+B.z*z,w=C.x*x+C.y*y+C.z*z
      const rough=Math.sin(34*u+53*v)*Math.cos(48*w-17*v)
      const maria=Math.sin(9*v+2*w)*Math.cos(8*w-u)+.42*Math.sin(21*v+14*w)+.18*rough
      const reflectance=.97-.30*ease((maria+.08)*1.65)*ease((u+.3)*2)+.085*rough
      const direct=Math.max(0,mu)
      const light=reflectance*(19+218*Math.sqrt(direct/(.42+.58*(direct+z)/2)))
      out[i]=light;out[i+1]=light*.985+2;out[i+2]=light*.9+9
      out[i+3]=255*Math.min(1,(1-r)*n/3)
    }
  }
  c.putImageData(img,0,0)
}

export function lunarScene(canvas,readout){
  const icon=readout.querySelector('canvas'),text=readout.querySelector('span')
  return (t,p,view,px,py,diameter,z)=>{
    canvas.hidden=z>=1.15
    readout.hidden=z<.94||z>1.1
    if(canvas.hidden&&readout.hidden)return
    const moon=moonAt(t,p)
    const {dx,dy,size,front}=lunarProjection(moon,view,diameter)
    const x=px+dx,y=py+dy
    canvas.classList.toggle('front',front)
    Object.assign(canvas.style,{left:x+'px',top:y+'px',width:size+'px',opacity:1-ease((z-1)/.15)})
    if(x+size/2>0&&x-size/2<innerWidth&&y+size/2>0&&y-size/2<innerHeight)
      disk(canvas,moon,view.inertial,size)
    if(!readout.hidden){
      disk(icon,moon,moon.geocentric,30)
      const info=moon.name+' · '+Math.round(moon.fraction*100)+'%'
      if(text.textContent!==info)text.textContent=info
      readout.title='地心月相 · 地月距离约 '+Math.round(moon.km).toLocaleString('zh-CN')+' 公里'
    }
  }
}
