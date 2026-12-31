export const city={lon:104.06,lat:30.67}
const rad=Math.PI/180, day=86400000
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
export function ease(x){
  x=clamp(x)
  return x*x*(3-2*x)
}
export const wrap=x=>x-360*Math.floor((x+180)/360)
export const spin=t=>360.98564736629*t/day

// Camera axes are expressed in equatorial coordinates. The far camera is
// perpendicular to the orbit diagram, including its 19 degree screen roll.
const ob=23.43928*rad
export function sidereal(t){
  return wrap(280.46061837+spin(t-Date.UTC(2000,0,1,12)))
}
export function equatorial({x,y,z}){
  return {x,y:y*Math.cos(ob)-z*Math.sin(ob),z:y*Math.sin(ob)+z*Math.cos(ob)}
}
export function systemCamera(orientation){
  const s=Math.sin(orientation),c=Math.cos(orientation)
  const h=Math.sqrt(1-.4**2)
  const front=equatorial({x:s*h,y:-c*h,z:.4})
  const lat=Math.asin(front.z)
  return {lon:Math.atan2(front.y,front.x)/rad,lat:lat/rad,
    roll:19+Math.asin(s*Math.sin(ob)/Math.cos(lat))/rad}
}
export function sunPosition(t,p){
  const {x,y,z}=equatorial(p)
  return {lon:wrap(Math.atan2(-y,-x)/rad-sidereal(t)),lat:Math.atan2(-z,Math.hypot(x,y))/rad}
}

// Rows map a world vector into screen right, up and toward the observer.
// The same rows are the columns of the shader's inverse (orthonormal) map.
export function axes({lon,lat,roll=0}){
  const s=Math.sin(lon*rad),c=Math.cos(lon*rad),a=Math.sin(lat*rad),b=Math.cos(lat*rad)
  const u=Math.cos(roll*rad),v=Math.sin(roll*rad)
  return [-u*s-v*a*c,u*c-v*a*s,v*b, v*s-u*a*c,-v*c-u*a*s,u*b, b*c,b*s,a]
}
export function projectVector({x,y,z},m){
  return {x:m[0]*x+m[1]*y+m[2]*z,y:m[3]*x+m[4]*y+m[5]*z,z:m[6]*x+m[7]*y+m[8]*z}
}
export function projectPoint(point,view){
  const a=point.lat*rad,d=point.lon*rad,r=Math.cos(a)
  return projectVector({x:r*Math.cos(d),y:r*Math.sin(d),z:Math.sin(a)},view.frame??axes(view))
}

// Art direction for the orbit diagram only. Anchor the bright edge to
// the projected Sun → Earth ray, independently of the scrub camera.
// Physical sunlight remains authoritative for surface and lunar data.
export function globeLight(physical,orbitRay,z){
  if(!orbitRay||z>=.94)return physical
  const {x,y,z:depth}=orbitRay
  const radius=Math.hypot(x,y)
  if(!radius)return physical
  if(z<=.62){
    const r=Math.hypot(radius,depth)
    return {x:x/r,y:y/r,z:-depth/r}
  }
  const angle=Math.atan2(y,x)
  // Use a consistent half-turn at opposition rather than mixing opposite
  // vectors through zero. Keep the visible fraction of the disc intact.
  const k=ease((z-.62)/.32)
  const difference=Math.atan2(physical.y,physical.x)-angle
  const turn=Math.PI+Math.atan2(Math.sin(difference-Math.PI),Math.cos(difference-Math.PI))
  const elevation=Math.atan2(-depth,radius)
  const tilt=elevation+k*(Math.atan2(physical.z,Math.hypot(physical.x,physical.y))-elevation)
  return {x:Math.cos(tilt)*Math.cos(angle+k*turn),y:Math.cos(tilt)*Math.sin(angle+k*turn),z:Math.sin(tilt)}
}

export function observer(t,base,lens,offset=0){
  // Before the city flight, zoom alone never changes the camera direction.
  // Past the globe layer only an explicit Chengdu flight turns toward the
  // city; a plain zoom keeps the geographic centre under the crosshair.
  const k=ease((lens.z-.62)/.32),aim=ease((lens.z-1)/.32),cityFlight=!!lens.cityAim
  const ra=base.lon+wrap(lens.lon-base.lon)*k+offset
  const lat=base.lat+(lens.lat-base.lat)*k
  const angle=sidereal(t)
  const lon=wrap(ra-angle)
  const turn=cityFlight?lens.cityTurn??wrap(city.lon-lon):0
  const view={lon:wrap(lon+aim*turn),lat:lat+(cityFlight?city.lat-lat:0)*aim,
    roll:base.roll*(1-aim)}
  view.frame=axes(view)
  view.inertial=axes({...view,lon:view.lon+angle})
  return view
}
export function framing(w,h,z,diameter){
  const near=.79*Math.min(w,h), close=clamp(z-1)
  const globe=diameter*Math.pow(near/diameter,Math.min(1,z))
  const final=12742*Math.max(w,h)/116
  return globe*Math.pow(final/near,close*ease(close/.32))
}

export function cameraControls(active,cancelTimeline){
  const $=id=>document.getElementById(id)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const points=new Map()
  let target=0,flight,last,velocity=0,dragged=false,prevDistance=0,pinchPicked=false
  let vx=0,vy=0
  // Without a chosen city, zoom stops inside the globe layer. This magnifies
  // the spot under the crosshair without entering Chengdu's district view.
  const freeLimit=1.24
  const state={z:0,lon:0,lat:0,revision:0,limit:2,available:1,cityAim:false}
  function go(to){
    state.unfocus?.()
    // Going back out of Chengdu keeps the city aim until the globe is reached,
    // so the return flight unwinds the same path instead of jumping.
    if(to===2)state.cityAim=true
    to=Math.min(to,state.limit)
    target=to
    flight={from:state.z,to,start:performance.now(),duration:reduced?1:(to===2||state.z>1?5100:1950)*Math.sqrt(Math.abs(to-state.z)) + 1}
    vx=vy=velocity=0
  }
  state.go=to=>{points.clear();go(to)}
  state.freeze=()=>{points.clear();interrupt()}
  function back(){
    if(state.archive?.active)return state.archive.clear()
    if(state.unfocus?.())return
    if(state.lunar)return state.scope.exit()
    go(state.z>1.001?1:0)
  }
  $('back').onclick=back
  $('approach').onclick=()=>{if(!dragged)go(1)}
  $('locate').onclick=()=>go(2)
  $('pin').onclick=()=>{if(!dragged)go(2)}
  addEventListener('keydown',e=>{
    if(!active())return
    if(e.key==='Escape'){back();return}
    if(e.target.matches('input'))return
    if(['+','='].includes(e.key)&&state.archive?.approach())return
    if(state.lunar&&['+','='].includes(e.key))return state.scope.adjust(1.25)
    if(e.key==='+'||e.key==='=')go(state.z<.99?1:2)
    if(e.key==='-')back()
  })
  function interrupt(){
    state.unfocus?.()
    flight=null
    target=state.z
    velocity=vx=vy=0
  }
  function zoom(delta){
    if(delta>0&&state.archive?.approach())return
    if(delta<0&&state.archive?.selected)state.archive.clear()
    state.unfocus?.()
    if(flight)interrupt()
    const cap=state.cityAim?state.limit:Math.min(state.limit,freeLimit)
    let next=clamp(target+delta,0,cap)
    if((next-1)*(target-1)<0)next=1
    target=next
  }
  let markerWheel=-Infinity
  state.markerBurst=(ms,e)=>{
    if(e.deltaY>=0||ms-markerWheel>=190)return false
    markerWheel=ms
    return true
  }
  state.wheel=e=>{
    const pixels=e.deltaY*[1,16,480][e.deltaMode]
    if(state.lunar)return state.scope.adjust(Math.exp(clamp(-pixels/500,-.45,.45)))
    if(!pixels)return
    const ms=performance.now()
    if(pixels<0&&state.z<.94&&target===1)return
    if(pixels<0&&state.z>=.94&&state.z<=1.06){
      // One gesture chooses one place. The camera moves under a stationary
      // mouse, so do not re-pick every tick of the same trackpad burst.
      if(state.markerBurst(ms,e))return
      if((flight&&target===2)||(state.focus?.regional&&!state.focus.settled))return
      // The screen centre, not the pointer, chooses the nearest visible dot.
      if(state.pickMarker?.()){
        markerWheel=ms
        return
      }
      // No dot near the centre: keep magnifying that spot. Never fall back
      // to Chengdu or to some distant visible dot.
    }
    if(pixels>0&&state.focus?.regional){state.unfocus();return}
    zoom(clamp(-pixels/(e.ctrlKey?155:750),-.2,.2))
  }
  function distance(){
    const [a,b]=points.values()
    return Math.hypot(a.x-b.x,a.y-b.y)
  }
  // Clickable labels are also part of the drag surface. Delay releasing
  // the selected site until movement exceeds tap jitter.
  let suppressClick=false
  addEventListener('click',e=>{
    if(suppressClick&&e.detail&&e.target.closest('#labels,#landmark,#pin,#approach')){
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    suppressClick=false
  },true)
  state.pointer=e=>{
    if(state.lunar&&!e.target.closest('#landmark'))return !e.target.closest('footer')
    if(!active()||e.button!==0||e.target.closest('#moonTarget,#phase,footer,dialog,#locate,#back,#about,#letter'))return false
    const orbit=state.z<.01&&!flight&&target===0
    const pending=!!(state.archive?.selected||e.target.closest('#labels,#landmark'))
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,originX:e.clientX,originY:e.clientY,pending})
    if(points.size===1)dragged=suppressClick=false
    if(points.size===2){
      cancelTimeline()
      if(!state.archive?.selected)interrupt()
      dragged=true
      prevDistance=distance()
      pinchPicked=false
      return true
    }
    if(orbit)return !!e.target.closest('#approach,#landmark')
    if(pending)return true
    if(e.pointerType==='touch'&&e.target.closest('#pin'))$('pin').classList.add('touch')
    interrupt()
    return true
  }
  addEventListener('pointermove',e=>{
    const pt=points.get(e.pointerId)
    if(!pt||!active())return
    if(pt.pending&&points.size===1){
      if(Math.hypot(e.clientX-pt.originX,e.clientY-pt.originY)<6)return
      pt.pending=false
      dragged=suppressClick=true
      if(state.archive?.selected)state.archive.clear()
      interrupt()
    }
    const dx=e.clientX-pt.x,dy=e.clientY-pt.y
    pt.x=e.clientX;pt.y=e.clientY
    if(Math.abs(dx)+Math.abs(dy)>2)dragged=true
    if(points.size===2){
      const d=distance(),before=prevDistance
      prevDistance=d
      if(d>5&&before>5){
        const delta=Math.log(d/before)*.94
        // Pinch-in on the globe picks the dot nearest the screen centre just
        // like the wheel. One gesture picks once; otherwise keep zooming.
        if(delta>0&&!pinchPicked&&state.z>=.94&&state.z<=1.06&&
          !((flight&&target===2)||(state.focus?.regional&&!state.focus.settled))&&state.pickMarker?.()){
          pinchPicked=true
          return
        }
        zoom(delta)
      }
    }else if(state.z>=.94&&state.z<1.32&&points.size===1){
      const k=145/Math.min(innerWidth,innerHeight)
      const r=(state.roll??0)*rad
      vx=(-dx*Math.cos(r)-dy*Math.sin(r))*k
      vy=(dy*Math.cos(r)-dx*Math.sin(r))*k
      state.lon=wrap(state.lon+vx)
      state.lat=clamp(state.lat+vy,-89,89)
      state.revision++
    }
  })
  function end(e){
    points.delete(e.pointerId)
    if(!points.size)$('pin').classList.remove('touch')
  }
  addEventListener('pointerup',end)
  addEventListener('pointercancel',end)
  addEventListener('blur',()=>{points.clear();vx=vy=0})
  state.tick=(ms,t)=>{
    state.scope?.tick(ms)
    const dt=clamp((ms-(last??ms-16))/1000,0,.08)
    last=ms
    const before=state.z
    if(flight){
      const f=clamp((ms-flight.start)/flight.duration)
      state.z=flight.from+(flight.to-flight.from)*ease(f)
      if(f===1){state.z=target;flight=null}
    }else{
      const k=reduced?80:15
      const gap=state.z-target,v=velocity+k*gap
      state.z=target+(gap+v*dt)*Math.exp(-k*dt)
      velocity=(velocity-k*v*dt)*Math.exp(-k*dt)
      if(Math.abs(state.z-target)<.00025){state.z=target;velocity=0}
    }
    if(target>state.limit){target=state.limit;flight=null;velocity=0}
    if(state.z>state.available){
      state.z=state.available
      velocity=0
      if(flight){
        const remaining=flight.to-state.z
        flight.from=state.z
        flight.duration=reduced?1:Math.abs(remaining)*3500
        flight.start=ms
      }
    }
    if(before>0&&state.z===0&&state.base){
      state.lon=state.base.lon;state.lat=state.base.lat;vx=vy=0
    }
    if(!points.size&&Math.abs(vx)+Math.abs(vy)>.01){
      const damp=Math.exp(-dt*10)
      state.lon=wrap(state.lon+vx*5*(1-damp))
      state.lat=clamp(state.lat+vy*5*(1-damp),-89,89)
      vx*=damp;vy*=damp
      state.revision++
    }
    // Keep the same direction of travel at the ±180° seam, including
    // a time seek while the camera is halfway around the Earth.
    if(state.z>1&&state.z<1.32&&state.cityAim){
      const targetTurn=wrap(city.lon+sidereal(t)-state.lon)
      const old=state.cityTurn??targetTurn
      state.cityTurn=old+wrap(targetTurn-old)
    }else state.cityTurn=undefined
    // Once the globe is reached again, release Chengdu. An in-flight go(2)
    // is never cleared because its target is 2.
    if(state.cityAim&&state.z<=1&&!flight&&target<=1)state.cityAim=false
    if(before!==state.z){
      state.revision++
      const z=state.z
      $('approach').hidden=z>.02
      $('back').hidden=z<.02
      $('city').hidden=z<1.72
      $('city').style.opacity=ease((z-1.72)/.25)
      $('flight').classList.toggle('near',z>.42)
      $('flight').classList.toggle('local',z>1.32)
      $('flight').style.setProperty('--veil',ease((z-1.22)/.49))
      $('about').disabled=z>.35
    }
  }
  return state
}

// During a time scrub, compensate fast sidereal motion with the observer.
// Earth-fixed points, sunlight and the Moon still use one physical instant.
export function scrubCamera(){
  let previous,offset=0,release=0,wasTravelling=false
  return (lens,t,ms,dt)=>{
    const elapsed=wasTravelling?0:t-(previous??t)
    wasTravelling=!!lens.passage
    previous=t
    const before=offset
    if(lens.passage||lens.focus||lens.lunar||lens.z>1||lens.touring){
      offset=0
      release=0
    }else{
      const active=lens.scrubbing||lens.story?.returning
      const seconds=Math.min(64,dt)/1000
      if(active){
        // Use unwrapped elapsed time: a ten-day flick must not alias into
        // a backwards turn, even when frames are dropped.
        const rotation=spin(elapsed)
        const limit=32*seconds
        const excess=rotation-clamp(rotation,-limit,limit)
        offset=wrap(offset+excess)
        release=ms+150
      }
      if(lens.z>=.94&&offset){
        // Keep the new viewpoint at globe distance. No catch-up rotation.
        lens.lon=wrap(lens.lon+offset)
        lens.revision++
        offset=0
      }else if(!active&&ms>release&&offset){
        // The orbital overview has a fixed camera. Return by the short arc.
        const step=seconds*Math.min(68,4*Math.abs(offset)+1)
        offset-=clamp(offset,-step,step)
      }
    }
    if(before!==offset)lens.revision++
    return offset
  }
}
