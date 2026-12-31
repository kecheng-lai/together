import {english,tr} from './language.mjs?v=camp1'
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
  const earthPhase=Math.acos(Math.max(-1,Math.min(1,1-2*fraction)))
  // Lambert phase function for the sunlit portion of Earth seen from the Moon.
  const earthLight=Math.max(0,(Math.sin(earthPhase)+(Math.PI-earthPhase)*Math.cos(earthPhase))/Math.PI)
  return {...moon,light,towardEarth,earthLight,geocentric,fraction,name}
}

// The orbital diagram compresses the Earth–Moon distance only after computing
// light and orientation. A separate disk shows the actual geocentric phase.
export function lunarProjection(moon,view,diameter){
  const q=projectVector(moon.position,view.inertial)
  const scale=diameter*1.53/384400
  return {dx:q.x*scale,dy:-q.y*scale,front:q.z>0,size:diameter*.40}
}

// Small disks and the no-WebGL path use the same LROC image coordinates.
function disk(canvas,moon,frame,size,map){
  const n=Math.min(480,Math.max(44,Math.ceil(size*1.7)))
  if(canvas.width!==n||canvas.height!==n)canvas.width=canvas.height=n
  const c=canvas.getContext('2d'),img=c.createImageData(n,n),out=img.data
  const L=projectVector(moon.light,frame),E=projectVector(moon.towardEarth,frame)
  const m=moon.body
  const axis=i=>projectVector({x:m[i],y:m[i+1],z:m[i+2]},frame)
  const A=axis(0),B=axis(3),C=axis(6)
  for(let j=0,i=0;j<n;j++){
    const y=1-(2*j+1)/n
    for(let k=0;k<n;k++,i+=4){
      const x=(2*k+1)/n-1,r=x*x+y*y
      if(r>=1)continue
      const z=Math.sqrt(1-r),mu=Math.max(0,x*L.x+y*L.y+z*L.z)
      const u=A.x*x+A.y*y+A.z*z,v=B.x*x+B.y*y+B.z*z,w=C.x*x+C.y*y+C.z*z
      const col=Math.floor(512*(.5+Math.atan2(v,u)/(2*Math.PI)))%512
      const row=Math.min(255,Math.floor(256*(.5-Math.asin(Math.min(1,Math.max(-1,w)))/Math.PI)))
      const index=(row*512+col)*4
      const bounce=Math.sqrt(moon.earthLight*Math.max(0,x*E.x+y*E.y+z*E.z))
      const light=.016+1.08*Math.sqrt(mu*(.36+1.28/(mu+z)))
      out[i]=(map?.[index]??160)*(light+.091*bounce)
      out[i+1]=(map?.[index+1]??160)*(light+.122*bounce)
      out[i+2]=(map?.[index+2]??160)*(light+.171*bounce)
      out[i+3]=255*Math.min(1,(1-r)*n/3)
    }
  }
  c.putImageData(img,0,0)
}

const names={新月:'New moon',上弦月:'First quarter',满月:'Full moon',下弦月:'Last quarter',蛾眉月:'Waxing crescent',盈凸月:'Waxing gibbous',亏凸月:'Waning gibbous',残月:'Waning crescent'}
export function lunarScene(canvas,readout,lens){
  const $=id=>document.getElementById(id)
  const icon=readout.querySelector('canvas'),text=readout.querySelector('b')
  const target=$('moonTarget'),rock=$('moonRock')
  let map,loading,render
  const refresh=()=>lens.revision++
  const image=new Image()
  image.onload=()=>{
    const tmp=document.createElement('canvas')
    tmp.width=512;tmp.height=256
    const ctx=tmp.getContext('2d')
    ctx.drawImage(image,0,0)
    map=ctx.getImageData(0,0,512,256).data
    refresh()
  }
  image.src='lunar/color-512.webp'
  return (t,p,original,z,w,h,ms,changed)=>{
    const {view,px,py,diameter}=original
    lens.moonBasis=view.inertial
    if(z>=1.15&&!lens.lunar){
      canvas.hidden=rock.hidden=readout.hidden=target.hidden=true
      return
    }
    if(!changed&&!lens.lunar)return
    const moon=moonAt(t,p)
    let {dx,dy,size,front}=lunarProjection(moon,view,diameter)
    // Compress projected separation near Earth; leave the orbit and phase alone.
    const near=ease((z-.48)/.5)
    size*=1-.73*near
    const fit=Math.min(1,(w*.5-size*.58)/Math.abs(dx||1),(h*.5-size*.58-70)/Math.abs(dy||1))
    dx*=1-near*(1-fit)
    dy*=1-near*(1-fit)
    const disc={x:px+dx,y:py+dy,size,front,view:view.inertial}
    const close=lens.scope.locate(moon,original,disc,w,h,t,ms)
    if(close&&lens.archive?.active)lens.archive.moon(moon.body,close)
    if(!changed)return close
    if(close&&!loading&&rock.getContext('webgl2',{alpha:true,antialias:false})){
      loading=import('./lunar-gl.mjs?v=camp1').then(m=>m.lunarRenderer(rock,refresh))
        .then(draw=>{render=draw;refresh()}).catch(()=>{refresh()})
    }
    let gpu=false
    if(close&&render)try{gpu=render(moon,close,w,h)}catch{render=null}
    rock.hidden=!gpu
    const d=close??disc
    const visible=d.x+d.size/2>0&&d.x-d.size/2<w&&d.y+d.size/2>0&&d.y-d.size/2<h
    const hiddenByEarth=!front&&Math.hypot(dx,dy)<(diameter-size)/2
    canvas.hidden=gpu||!visible
    target.hidden=!!close||!visible||hiddenByEarth||z>1.05||lens.touring
    readout.hidden=z<.94||z>1.1||!!close
    if(!canvas.hidden){
      canvas.classList.toggle('front',d.front)
      Object.assign(canvas.style,{left:d.x+'px',top:d.y+'px',width:d.size+'px',opacity:1-ease((z-1)/.15)})
      disk(canvas,moon,d.view,d.size,map)
    }
    if(!target.hidden)Object.assign(target.style,{left:d.x+'px',top:d.y+'px',width:Math.max(42,d.size)+'px'})
    const info=tr(moon.name,names[moon.name])+' · '+Math.round(moon.fraction*100)+'%'
    lens.phase=info
    const distance=tr('距地球约 ','Distance ≈ ')+Math.round(moon.km).toLocaleString('en-US')+tr(' 公里',' km')
    if(!readout.hidden){
      disk(icon,moon,moon.geocentric,30,map)
      text.textContent=info
      readout.title=distance
    }
    if(close){
      $('lunarInfo').textContent=info+'  ·  '+distance
      $('lunarInfo').hidden=$('fromEarth').getAttribute('aria-pressed')!=='true'||close.rise>0
    }
    return close
  }
}
