// The calendar may cover thousands of days. The shot has only two exposures,
// both projected through exactly the same camera, including at the date line.
import {axes,ease,projectPoint,sidereal,sunPosition,wrap} from './camera.mjs'
import {worldAt} from './world.mjs'

const year=365.25636*86400000
const mix=(a,b,k)=>a+(b-a)*k
export function position(orbit,t){
  // Earlier dates repeat the orbital phase for illustration only.
  return orbit.at(t<orbit.min?t+Math.ceil((orbit.min-t)/year)*year:t)
}
function exposure(orbit,t){
  const p=position(orbit,t)
  return {t,p,sun:sunPosition(t,p),world:worldAt(t)}
}
export function pan(u,degrees){
  // A nearby marker can wait for the light. Allow almost the entire shot
  // for an event on the far side instead of whipping round at the end.
  const start=.38-.35*ease(Math.abs(degrees)/145)
  return ease((u-start)/(.97-start))
}
export function orbitArc(a,b,k){
  const start=Math.atan2(a.y,a.x),end=Math.atan2(b.y,b.x)
  const angle=start+k*Math.atan2(Math.sin(end-start),Math.cos(end-start))
  const r=mix(Math.hypot(a.x,a.y),Math.hypot(b.x,b.y),k)
  return {x:r*Math.cos(angle),y:r*Math.sin(angle),z:mix(a.z,b.z,k)}
}
export function passage(orbit){
  let shot,last
  return (clock,view,site,orbital)=>{
    if(!clock){shot=last=null;return null}
    const {key,from,to,u}=clock
    if(shot?.key!==key){
      // If reselected mid-wipe, finish revealing the dominant exposure
      // first. Never start the next shot at a random intervening midnight.
      const old=last?.wave
      const forward=old?.radius>=1
      const a=old?(forward?old.b:old.a):exposure(orbit,from)
      const b=exposure(orbit,to)
      const start=last?.view??view
      const end=site??orbital??start
      shot={key,a,b,start,end,site,old,forward,orbitStart:last?.p??a.p,
        scale:last?.scale??1,opacity:last?.opacity??1}
    }
    // The preview clock is rate-limited independently of the accelerating
    // calendar. Keep one fixed geographic pose until the pointer lifts.
    if(clock.holding){
      shot.a=shot.b=exposure(orbit,from)
      shot.orbitStart=shot.a.p
      shot.old=null
      shot.end=shot.start
    }
    const {a,b,start,end,old,forward,orbitStart}=shot
    const turn=wrap(end.lon-start.lon)
    const k=pan(u,turn)
    const camera={lon:wrap(start.lon+k*turn),lat:mix(start.lat,end.lat,k),roll:mix(start.roll,end.roll??start.roll,k)}
    const q=ease((u-.1)/.8)
    const p=orbitArc(orbitStart,b.p,q)
    const sample=q<.5?a:b
    camera.frame=axes(camera)
    camera.inertial=axes({...camera,lon:camera.lon+sidereal(sample.t)})
    const anchor=clock.anchor??shot.site??start
    const wave=old&&u<.15
      ?{...old,radius:mix(old.radius,forward?2.24:-.24,ease(u/.15)),glow:old.glow*(1-ease(u/.15))}
      :{a,b,anchor,radius:mix(-.24,2.24,ease((u-.15)/.72)),glow:(shot.site||clock.anchor)?ease(u/.11)*(1-ease((u-.72)/.14)):0}
    wave.origin=projectPoint(wave.anchor,camera)
    const scale=mix(mix(shot.scale,.905,ease(u/.32)),1,ease((u-.57)/.4))
    const opacity=shot.opacity*(1-ease(u/.12))+ease((u-.93)/.07)
    last={view:camera,p,sample,wave,scale,opacity}
    return last
  }
}
