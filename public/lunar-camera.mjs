// Camera rotations live in inertial equatorial coordinates, never in the
// Moon's body matrix. Local +z points from the scene towards the viewer.
import {ease,projectVector,sidereal} from './camera.mjs'
import {Matrix4,Quaternion,Vector3} from './three.module.min.js'

const axis=(frame,i)=>new Vector3().fromArray(frame,i)
const rotation=frame=>new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(axis(frame,0),axis(frame,3),axis(frame,6)))
const basis=q=>{
  const m=new Matrix4().makeRotationFromQuaternion(q).elements
  return [...m.slice(0,3),...m.slice(4,7),...m.slice(8,11)]
}
const mix=(a,b,k)=>a+(b-a)*k
const blend=(a,b,k)=>k<=0?a:k>=1?b:basis(rotation(a).slerp(rotation(b),k))
export function orbitView(frame,yaw,pitch){
  const turn=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),yaw)
  const tilt=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),pitch)
  return basis(rotation(frame).multiply(turn).multiply(tilt))
}
export function earthFrame(inertial,t){
  const angle=-sidereal(t)*Math.PI/180
  const c=Math.cos(angle),s=Math.sin(angle),frame=[]
  for(let i=0;i<9;i+=3){
    const [x,y,z]=inertial.slice(i,i+3)
    frame.push(c*x-s*y,s*x+c*y,z)
  }
  return {inertial,frame}
}

// Select a sunlit limb, then orbit across it. The Earth centre stays on its
// astronomical vector. Its angular altitude changes with the camera pitch.
export function limbView(moon,pitch){
  const earth=axis(moon.geocentric,6)
  const sun=new Vector3().copy(moon.light)
  const tangent=sun.addScaledVector(earth,-sun.dot(earth)).normalize()
  const normal=tangent.applyAxisAngle(earth,1.18)
  const right=new Vector3().crossVectors(earth,normal).normalize()
  const up=normal.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(earth,Math.sin(pitch))
  const back=new Vector3().crossVectors(right,up)
  return [...right.toArray(),...up.toArray(),...back.toArray()]
}

export function lunarControls(lens){
  const $=id=>document.getElementById(id)
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const pad=$('moonPad'),points=new Map()
  let distance=0,frame,from,start=0,span=1,geo=false,rising=false
  let amount=0,origin=0,direction=0,depart=0,zoom=1,rise=0,riseStart=0,riseFrom=0
  let previous=0,wanted=1
  let approach=false,landed=false,returning=false,returnStart=0,reversing=false,leave=0,seat=0
  let renderCamp,loading,flightTime=0
  const camp=$('outpost'),homeButton=$('earthHome'),skip=$('land')
  function prepare(){
    loading??=import('./outpost.mjs?v=camp1').then(m=>{
      renderCamp=m.outpost(camp)
      lens.revision++
    }).catch(()=>{loading=null})
  }
  function clearCamp(){
    landed=approach=false
    skip.hidden=homeButton.hidden=$('silence').hidden=camp.hidden=true
    lens.guides.event('leave')
    $('flight').classList.remove('surface')
    seat=0
  }
  function home(){
    if(!landed||returning)return
    returning=true
    reversing=false
    returnStart=performance.now()
    lens.guides.event('leave')
    homeButton.hidden=$('silence').hidden=true
    $('flight').classList.remove('surface')
    lens.go(1)
  }
  homeButton.onclick=home
  function cancel(){
    if(returning){
      if(!reversing){
        reversing=true
        returnStart=performance.now()+Math.min(4950,performance.now()-returnStart)
      }
    }else if(approach||rising&&!landed){
      lift(false)
    }
  }
  skip.onclick=()=>{
    lens.guides.skipFlight()
    if(!rising)lift(true)
    approach=false
    amount=rise=riseFrom=1
    direction=0
    $('flight').style.setProperty('--rise',1)
    lens.revision++
  }
  function select(earth){
    from=frame
    geo=earth
    start=performance.now()
    span=reduced?0:2100
    $('fromEarth').setAttribute('aria-pressed',String(geo))
    lens.revision++
  }
  function lift(value){
    if(value){
      if(approach)lens.guides.skipFlight()
      prepare()
      skip.hidden=false
      approach=false
    }else clearCamp()
    rising=value
    riseFrom=rise
    riseStart=performance.now()
    $('earthrise').setAttribute('aria-pressed',String(value))
    lens.revision++
  }
  function go(open){
    direction=open?1:-1
    origin=amount
    depart=performance.now()
    lens.lunar=true
    points.clear()
    $('flight').classList.add('lunar')
    $('flight').style.setProperty('--rise','0')
    $('back').hidden=false
    lens.revision++
  }
  function enter(earth){
    if(lens.touring||lens.lunar||lens.z>1.12)return
    lens.freeze()
    frame=lens.moonBasis
    if(!frame)return
    zoom=wanted=1
    rise=0
    lift(false)
    select(earth)
    go(true)
    if(!earth&&!lens.guides.muted){
      approach=true
      skip.hidden=false
      flightTime=performance.now()
      lens.guides.event('moon')
      prepare()
    }
  }
  function exit(){
    if(returning){cancel();return}
    if(approach){cancel();return}
    if(rising){lift(false);return}
    clearCamp()
    go(false)
  }
  $('moonTarget').onclick=()=>enter(false)
  $('phase').onclick=()=>enter(true)
  $('fromEarth').onclick=()=>{if(returning)return cancel();lift(false);select(true)}
  $('earthrise').onclick=()=>{if(returning)cancel();else lift(!rising)}
  function adjust(factor){
    if(factor>1&&lens.archive?.approach())return
    if(returning)return cancel()
    if(approach||rising&&!landed)cancel()
    if(rising){if(factor<1)lift(false);return}
    wanted=Math.max(.53,Math.min(2.4,wanted*factor))
    if(wanted<.6)exit()
    if(wanted>=2.4){wanted=1;lift(true)}
  }
  function gap(){
    const [a,b]=points.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  pad.onpointerdown=e=>{
    if(e.button||points.size>=2)return
    cancel()
    pad.setPointerCapture(e.pointerId)
    points.set(e.pointerId,{x:e.clientX,y:e.clientY,originY:e.clientY})
    if(points.size===2)distance=gap()
  }
  pad.onpointermove=e=>{
    const last=points.get(e.pointerId)
    if(!last)return
    const dx=e.clientX-last.x,dy=e.clientY-last.y
    last.x=e.clientX;last.y=e.clientY
    if(points.size===2){const d=gap();adjust(d/distance);distance=d;return}
    if(lens.archive?.selected&&last.y<last.originY-32){
      points.clear()
      return lens.archive.approach()
    }
    if(rising||!frame)return
    const k=2.9/Math.min(innerWidth,innerHeight)/zoom
    geo=false
    $('fromEarth').setAttribute('aria-pressed','false')
    frame=orbitView(frame,-dx*k,-dy*k)
    lens.revision++
  }
  pad.onlostpointercapture=e=>points.delete(e.pointerId)
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture
  function tick(ms){
    if(!lens.lunar)return
    const dt=Math.min(100,Math.max(0,ms-previous))
    previous=ms
    const last=amount,old=rise
    if(returning){
      leave=reduced?1:ease((ms-returnStart)/4950)
      lens.revision++
      if(reversing){
        leave=reduced?0:ease((returnStart-ms)/4950)
        if(!leave){
          returning=reversing=false
          $('silence').hidden=false
          $('flight').classList.add('surface')
          lens.guides.event('landed')
        }
      }else if(leave===1){
        returning=rising=lens.lunar=false
        amount=rise=leave=lens.moonFocus=0
        clearCamp()
        $('flight').classList.remove('lunar')
        $('earthrise').setAttribute('aria-pressed','false')
        return
      }
    }
    if(approach&&amount===1&&!lens.speaking&&ms-flightTime>500)lift(true)
    if(direction){
      const k=reduced?1:ease((ms-depart)/2150)
      amount=mix(origin,direction>0?1:0,k)
      if(k===1){
        direction=0
        if(!amount){
          lens.lunar=false
          $('flight').classList.remove('lunar')
          $('back').hidden=lens.z<.02
        }
      }
    }
    const travel=rising?10800:3100
    rise=mix(riseFrom,rising?1:0,reduced?1:ease((ms-riseStart)/travel))
    if(old!==rise)$('flight').style.setProperty('--rise',ease(rise/.58))
    if(rise===1&&rising&&!landed){
      landed=true
      skip.hidden=true
      $('silence').hidden=false
      $('flight').classList.add('surface')
      lens.guides.event('landed')
    }
    const goal=lens.seated?1:0
    if(seat!==goal){
      seat=reduced?goal:seat+Math.sign(goal-seat)*Math.min(Math.abs(goal-seat),dt/2450)
      lens.revision++
    }
    const diff=wanted-zoom
    if(Math.abs(diff)>.0001)zoom+=diff*(reduced?1:1-Math.exp(-dt/130))
    if(last!==amount||rise!==old||Math.abs(diff)>.0001||geo&&ms<start+span)lens.revision++
    lens.moonFocus=amount
  }
  function locate(moon,original,disc,w,h,t,ms){
    if(!lens.lunar)return null
    const short=Math.min(w,h),a=amount
    const fly=ease(rise/.53),climb=ease((rise-.34)/.55)
    const f=short*.205*384400/12742
    const pitch=Math.atan(mix(-.16*h-.13*short,.264*h,climb)/f)
    const horizon=limbView(moon,pitch)
    if(geo)frame=blend(from,moon.geocentric,span?ease((ms-start)/span):1)
    const view=blend(original.view.inertial,blend(frame,horizon,fly),a)
    const e=projectVector(axis(moon.geocentric,6),view)
    const size=mix(disc.size,mix(.67*short*zoom,9*short,Math.pow(fly,2)),a)
    const x=mix(disc.x,w/2,a),y=mix(disc.y,h*.48,a)+fly*a*(size/2+h*.12)
    const earthSize=mix(original.diameter,short*.205*384400/moon.km,a)
    const d=mix(short*1.68*moon.km/384400,f/Math.max(.2,-e.z),fly)
    const earth={view:earthFrame(view,t),diameter:earthSize,
      px:mix(original.px,w/2+d*e.x,a),py:mix(original.py,h*.5-d*e.y,a)}
    if(returning){
      const zoom=ease((leave-.09)/.91)
      earth.px=mix(earth.px,w/2,leave)
      earth.py=mix(earth.py,h/2,leave)
      earth.diameter=earthSize*Math.pow(original.diameter/earthSize,zoom)
      earth.view=earthFrame(blend(view,original.view.inertial,zoom),t)
    }
    homeButton.hidden=!landed||returning
    if(!homeButton.hidden)Object.assign(homeButton.style,{left:earth.px+'px',top:earth.py+'px',width:earthSize+'px'})
    camp.hidden=!(rising&&rise>.51&&renderCamp&&leave<.49)
    if(!camp.hidden){
      camp.style.opacity=ease((rise-.51)/.13)*(1-ease(leave/.49))
      camp.style.transform='translateY('+leave*116+'%)'
      renderCamp(ease((rise-.51)/.49),ease(seat),lens.pose,projectVector(moon.light,horizon))
    }
    return {x,y:y+h*leave*1.25,size,front:a>.6||disc.front,view,earth,
      opacity:1-ease((e.z-.15)/.45)*ease(a),rise:fly*a}
  }
  return {enter,exit,adjust,tick,locate,home,stop(){
    if(!lens.lunar)return
    returning=false
    leave=0
    lift(false)
    go(false)
  }}
}
