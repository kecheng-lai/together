import * as T from '../three.module.min.js'
import {GLTFLoader,OrbitControls,RoomEnvironment} from './addons.mjs'
import {tr} from '../language.mjs?v=camp1'
import {install} from './sets.mjs'

const V=T.Vector3
export function release(root){
 const resources=new Set()
 root.traverse(o=>{
   if(o.geometry)resources.add(o.geometry)
   for(const m of [o.material].flat())if(m){
     resources.add(m)
     for(const t of Object.values(m))if(t?.isTexture)resources.add(t)
   }
 })
 for(const r of resources){r.dispose();if(r.isTexture)r.image?.close?.()}
}
export async function stage(canvas,item,targets,read,caption,reduced){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.02,90)
 const controls=new OrbitControls(camera,canvas)
 const surface=['apollo','rise','go','chess','summer','attention','eliza','alex','chat','vostok','voyager','sputnik'].includes(item.id)
 controls.enablePan=false
 controls.minDistance=2.1
 controls.maxDistance=22
 controls.minPolarAngle=.08
 controls.maxPolarAngle=Math.PI*(surface?.48:.84)
 controls.enableDamping=!reduced
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.65))
 renderer.shadowMap.enabled=true
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=.93
 const room=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer)
 const env=pmrem.fromScene(room,.036)
 room.dispose()
 pmrem.dispose()
 scene.environment=env.texture
 scene.environmentIntensity=item.id==='apollo'?.19:.4
 const sun=new T.DirectionalLight(0xffedcf,3.4)
 sun.position.set(-6,5,3)
 sun.castShadow=true
 sun.shadow.mapSize.set(1024,1024)
 Object.assign(sun.shadow.camera,{left:-4,right:4,top:5,bottom:-4,near:.1,far:24})
 sun.shadow.normalBias=.009
 sun.shadow.bias=-.0004
 scene.add(sun,new T.HemisphereLight(0xd9e8ff,0x7b8494,.54))
 const rim=new T.DirectionalLight(0xaacbff,2.1)
 rim.position.set(3,3,-5)
 scene.add(rim)
 let arriving=!reduced,arrivalVector,arrivalTime
 let w=0,h=0,last=-1,dirty=true,disposed=false,animate
 const beacons=[],loader=new GLTFLoader()
 function dispose(){
   if(disposed)return
   disposed=true
   controls.dispose()
   release(scene)
   sun.shadow.dispose()
   env.dispose()
   renderer.dispose()
   renderer.forceContextLoss()
 }
 async function load(name){
   const {scene:root}=await loader.loadAsync(new URL(name+'.gltf',import.meta.url).href)
   if(disposed){release(root);throw Error('Gallery closed')}
   root.traverse(o=>{
     if(!o.isMesh)return
     o.castShadow=true;o.receiveShadow=true
     if(name==='eagle'&&o.material.name.startsWith('blinn1SG')){
       o.material.color.set(0xbd781f);o.material.metalness=.83;o.material.roughness=.38
     }
   })
   scene.add(root)
   return root
 }
 function spot(obj,pos,label,page=0){
   const btn=document.createElement('button'),span=document.createElement('span')
   span.textContent=label
   btn.setAttribute('aria-label',label)
   btn.append(span)
   btn.onclick=()=>read(page)
   targets.append(btn)
   beacons.push({obj,point:new V(...pos),btn})
 }
 function reset(){
   const polar=item.id==='go'||item.id==='chess'
   const aim=item.id==='vostok'?1.45:polar?-.26:item.id==='apollo'?.7:.87
   controls.target.set(0,aim,0)
   const dist=Math.max(polar?10.8:9.1,(polar?7.8:8.7)/camera.aspect)
   controls.maxDistance=dist*2.3
   const dir=polar?new V(0,1,.38):new V(.36,surface?.17:.43,1)
   arrivalVector=dir.normalize().multiplyScalar(dist)
   camera.position.copy(arrivalVector).add(controls.target)
   controls.update()
   dirty=true
 }
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight
   if(!w||!h)return
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   renderer.setSize(w,h,false)
   reset()
 }
 controls.addEventListener('start',()=>arriving=false)
 controls.addEventListener('change',()=>dirty=true)
 canvas.onkeydown=e=>{
   const offset=camera.position.clone().sub(controls.target)
   const orb=new T.Spherical().setFromVector3(offset)
   if(e.key==='ArrowLeft')orb.theta-=.14
   else if(e.key==='ArrowRight')orb.theta+=.14
   else if(e.key==='ArrowDown')orb.phi+=.1
   else if(e.key==='ArrowUp')orb.phi-=.1
   else if(['+','='].includes(e.key))orb.radius*=.86
   else if(e.key==='-')orb.radius/=.86
   else return
   e.preventDefault()
   camera.position.setFromSpherical(orb).add(controls.target)
   controls.update()
 }
 const ray=new T.Raycaster()
 function pick(e){
   const rect=canvas.getBoundingClientRect()
   ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera)
   return ray.intersectObjects(scene.children,true).find(x=>x.object.visible&&x.object.isMesh)
 }
 let press
 canvas.addEventListener('pointerdown',e=>{press=[e.clientX,e.clientY]})
 canvas.ondblclick=e=>{
   const hit=pick(e)
   if(!hit)return
   const offset=camera.position.clone().sub(controls.target).normalize().multiplyScalar(3.6)
   controls.target.copy(hit.point);camera.position.copy(offset.add(hit.point))
   controls.update()
 }
 try{
   animate=await install({scene,load,spot,caption,item,canvas,pick,read})
   canvas.onclick=e=>{
     if(!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5||e.detail>1)return
     const hit=pick(e)
     if(hit)animate.pick?.(hit)
   }
   resize()
 }catch(e){dispose();throw e}
 function draw(p){
   if(arriving&&arrivalVector){
     arrivalTime??=performance.now()
     const k=1-Math.min(1,(performance.now()-arrivalTime)/1500)
     const a=k*k*(3-2*k)
     const angle=new T.Spherical().setFromVector3(arrivalVector)
     angle.phi*=1-a*.78
     angle.radius*=1+.86*a
     camera.position.setFromSpherical(angle).add(controls.target)
     arriving=a>0
   }
   if(canvas.clientWidth!==w||canvas.clientHeight!==h)resize()
   controls.update()
   if(!w||!h||!dirty&&p===last)return
   last=p;dirty=false
   animate(p)
   renderer.render(scene,camera)
   for(const {obj,point,btn} of beacons){
     const q=obj.localToWorld(point.clone()).project(camera)
     btn.hidden=!obj.visible||Math.abs(q.x)>.96||Math.abs(q.y)>.83||q.z>1
     btn.style.left=(1+q.x)*w*.5+'px'
     btn.style.top=(1-q.y)*h*.5+'px'
   }
 }
 return {draw,dispose,reset,guide:()=>{animate.guide?.();dirty=true},setAction:fn=>{animate.action=fn},change:k=>{animate.change?.(k);dirty=true}}
}
