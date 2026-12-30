// Local metres, looking down -Z. The distant Earth and lunar limb remain
// in the astronomical renderer. This small landing site is a stage set.
import * as T from './three.module.min.js'
import {ease} from './camera.mjs'

function rover(scene){
  const body=new T.Group()
  scene.add(body)
  const white=0xe4dfd5,metal=0x87929d,tire=0x29282a,gold=0xb38748
  function part(geometry,color,x,y,z){
    const m=new T.Mesh(geometry,new T.MeshLambertMaterial({color,side:T.DoubleSide}))
    m.position.set(x,y,z)
    m.castShadow=m.receiveShadow=true
    body.add(m)
    return m
  }
  const box=(x,y,z,a,b,c,color)=>part(new T.BoxGeometry(a,b,c),color,x,y,z)
  const pole=(x,y,z,r,h,c)=>part(new T.CylinderGeometry(r,r,h,16),c,x,y,z)
  box(0,.53,0,2.15,.18,1.16,metal)
  box(-.16,.8,0,1.73,.44,1.05,white)
  for(const z of [-.536,.536]){
    for(let i=0;i<3;i++){
      const x=-.74+i*.55
      box(x,.81,z,.49,.33,.027,i===2?gold:metal)
      box(x,.81,z*1.035,.435,.28,.026,i===2?0xd9a958:white)
      for(let j=0;j<4;j++)box(x,.75+j*.04,z*1.07,.28,.013,.016,tire)
    }
    box(-.1,.58,z*1.2,2.04,.047,.046,gold)
  }
  box(.73,.82,0,.09,.32,.95,metal)
  for(const z of [-.39,.39])box(.79,.86,z,.05,.1,.14,white)
  box(.16,1.1,0,1.74,.13,1.36,white)
  for(const z of [-.536,.536]){
    for(let i=0;i<3;i++){
      const x=-.74+i*.55
      box(x,.81,z,.49,.33,.027,i===2?gold:metal)
      box(x,.81,z*1.035,.435,.28,.026,i===2?0xd9a958:white)
      for(let j=0;j<4;j++)box(x,.75+j*.04,z*1.07,.28,.013,.016,tire)
    }
    box(-.1,.58,z*1.2,2.04,.047,.046,gold)
  }
  box(.73,.82,0,.09,.32,.95,metal)
  for(const z of [-.39,.39])box(.79,.86,z,.05,.1,.14,white)
  box(.16,1.18,0,1.68,.035,1.31,0x293754)
  for(let i=-3;i<=3;i++)box(.16+i*.23,1.205,0,.015,.01,1.32,metal)
  box(-.76,1.19,0,.46,.34,.77,gold)
  for(const x of [-.82,0,.82])for(const s of [-1,1]){
    const z=s*.68
    pole(x,.29,z,.29,.24,tire).rotation.x=Math.PI/2
    pole(x,.29,z,.19,.25,metal).rotation.x=Math.PI/2
    pole(x,.29,z,.112,.27,gold).rotation.x=Math.PI/2
    box(x,.55,z,.67,.055,.34,white)
    for(let i=0;i<8;i++)box(x,.29,z,.04,.585,.235,0x474441).rotation.z=i*Math.PI/8
  }
  pole(-.75,1.77,0,.036,.95,white)
  box(-.75,2.24,0,.39,.16,.18,white)
  for(const x of [-.86,-.64])pole(x,2.24,.13,.073,.11,tire).rotation.x=Math.PI/2
  pole(.7,1.65,0,.032,.93,metal)
  const dish=part(new T.SphereGeometry(.54,32,10,0,Math.PI*2,2.26,.88),white,.7,2.45,0)
  dish.rotation.z=-.86
  pole(.7,2.45,0,.017,.48,white).rotation.z=-.86
  for(const x of [.86,1.05])pole(x,1.61,.42,.009,1.96,white)
  body.rotation.y=-.4
  return body
}
function landscape(scene,refresh){
  let seed=1138
  const rand=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296)
  const pits=[[-6,-6,3],[7,-8,4],[3.4,8,2.5],[-4,13,3.2],[0,-21,10]]
  function relief(x,z){
    const ridge=ease((-z-10)/32)
    let y=ridge*(3+1.2*Math.cos(x*.24+z*.18)+2*Math.sin(x*.16-z*.21)+.55*Math.sin(x*.88+z*.36))
    for(const [a,b,r] of pits){
      const d=Math.hypot(x-a,z-b)/r
      if(d<1.6)y+=r*(.095*Math.exp(-((d-1)**2)*24)-.18*ease(1-d))
    }
    return y
  }
  const terrain=new T.PlaneGeometry(120,94,360,292).rotateX(-Math.PI/2).translate(0,0,-19)
  const pos=terrain.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    pos.setY(i,relief(x,z)+(rand()-.5)*(.029+ease((-z-9)/32)*.39))
  }
  terrain.computeVertexNormals()
  const ground=new T.MeshLambertMaterial({color:0x928e8c})
  const map=new T.TextureLoader().load('lunar/color-512.webp',refresh)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(18,16)
  ground.map=map
  ground.bumpMap=map
  ground.bumpScale=.21
  const land=new T.Mesh(terrain,ground)
  land.receiveShadow=true
  scene.add(land)
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0x898688,flatShading:true}),1300)
  const obj=new T.Object3D()
  for(let i=0;i<rocks.count;i++){
    const x=(rand()-.5)*32,z=rand()*46-23
    const r=.012+rand()**6*(Math.abs(x)>2.1?.44:.082)
    obj.position.set(x,relief(x,z),z)
    obj.scale.set(1.3*r,r*(.3+.54*rand()),r)
    obj.rotation.set(rand()*.6,rand()*6,rand()*.4)
    obj.updateMatrix()
    rocks.setMatrixAt(i,obj.matrix)
  }
  rocks.castShadow=rocks.receiveShadow=true
  scene.add(rocks)
}
function stage(canvas,refresh){
  if(!canvas.getContext('webgl2',{alpha:true,antialias:true}))return
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.04,140)
  const sun=new T.DirectionalLight(0xffefd9,3.1)
  sun.position.set(-9,5,3)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-10,right:10,bottom:-10,top:10})
  sun.shadow.normalBias=.024
  renderer.shadowMap.enabled=true
  scene.add(sun,new T.HemisphereLight(0xb8d2ff,0x8d8392,.68))
  landscape(scene,refresh)
  const car=rover(scene)
  const item=new T.Mesh(new T.CylinderGeometry(.072,.065,.26,18),new T.MeshLambertMaterial({color:0xae483a}))
  item.position.set(-1.33,.13,.04)
  item.castShadow=true
  scene.add(item)
  const lid=new T.Mesh(new T.CylinderGeometry(.076,.076,.065,16),new T.MeshLambertMaterial({color:0xded4c0}))
  lid.position.set(-1.33,.29,.04)
  scene.add(lid)
  // Invisible volumes inside the suits cast a terrain-following shadow.
  const shadowMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false})
  for(const side of [-1,1]){
    for(const [x,y,r,h] of [[.89,.47,.33,.45],[.89,.91,.257,.259],[.62,.31,.26,.29],[.49,.14,.26,.12]]){
      const volume=new T.Mesh(new T.SphereGeometry(1,14,10),shadowMaterial)
      volume.scale.set(r,h,r*.85)
      volume.position.set(side*x,y,0)
      volume.castShadow=true
      scene.add(volume)
    }
  }
  return (w,h,f,x,y,z,light)=>{
    const scale=Math.min(devicePixelRatio,1550/Math.max(w,h))
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
    camera.position.set(x,y,z)
    camera.aspect=w/h
    camera.fov=360/Math.PI*Math.atan(.5*h/f)
    camera.updateProjectionMatrix()
    car.position.set(-Math.min(3.9,w/h*2.75+1),0,-3.9)
    sun.position.set(light.x,Math.max(.18,light.y),light.z).normalize().multiplyScalar(13)
    renderer.render(scene,camera)
  }
}
export function outpost(root){
  let draw,cache=''
  try{draw=stage(root.querySelector('canvas'),()=>{cache=''})}catch{}
  const people=root.querySelectorAll('i')
  for(const el of people)el.style.backgroundImage='url(lunar/crew.webp)'
  return (k,sit,pose,light)=>{
    const w=innerWidth,h=innerHeight
    const key=[w,h,k,sit,light.x.toFixed(3),light.y.toFixed(3)].join()
    const f=Math.min(h*1.05,w*1.16)
    const d=Math.max(3.04,Math.min(3.94,4*w/h))
    const x=2.7*(1-k),y=.87+1.18*(1-k)-.19*sit,z=d+19*(1-k)-(d-.48)*sit
    if(cache!==key){
      try{draw?.(w,h,f,x,y,z,light)}catch{draw=null}
      cache=key
      for(let i=0;i<2;i++){
        const el=people[i],a=f/z
        const size=1.25*a
        Object.assign(el.style,{left:w*.5+((i?1:-1)*.79-x)*a+'px',top:h*.5+y*a+'px',width:size+'px'})
      }
    }
    people[0].classList.toggle('turn',pose==='chat')
    people[1].classList.toggle('turn',pose==='work')
  }
}
