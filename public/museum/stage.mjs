import * as T from '../three.module.min.js'
import {GLTFLoader,OrbitControls} from './addons.mjs'
import {tr} from '../language.mjs?v=camp1'
import {install} from './sets.mjs?v=order1'
import {profile,shot} from './direction.mjs'
import {ease} from '../camera.mjs'
import {sky} from './sky.mjs'
import {illuminate,treat} from './light.mjs'

const V=T.Vector3
export function release(root){
 const resources=new Set()
 root.traverse(o=>{
   if(o.isInstancedMesh)resources.add(o)
   if(o.geometry)resources.add(o.geometry)
   for(const m of [o.material].flat())if(m){
     resources.add(m)
     for(const u of Object.values(m.uniforms||{}))if(u.value?.isTexture)resources.add(u.value)
     for(const t of Object.values(m))if(t?.isTexture)resources.add(t)
   }
 })
 for(const r of resources){r.dispose();if(r.isTexture)r.image?.close?.()}
}
// Keep at most the next scene's glTF assets. Hand off ownership on entry
// so disposing the scene can close its ImageBitmaps without affecting replays.
const models={
 summer:['lamp','notebook'],eliza:['lamp'],alex:['lamp','chip'],attention:['lamp'],chat:['lamp'],
 vostok:['rocket','pad'],apollo:['eagle','suit'],voyager:['voyager'],dot:['voyager'],
 chess:['chess'],hubble:['hubble'],iss:['iss'],webb:['webb']
}
const pending=new Map()
const loader=new GLTFLoader()
const loadRoot=name=>loader.loadAsync(new URL(name+'.gltf',import.meta.url).href).then(g=>g.scene)
export function prefetch(id){
 const wanted=models[id]??[]
 for(const [name,request] of pending){
   if(wanted.includes(name))continue
   pending.delete(name)
   request.then(release,()=>{})
 }
 if(/2g|3g/.test(navigator.connection?.effectiveType))return
 for(const name of wanted){
   if(pending.has(name))continue
   const request=loadRoot(name)
   pending.set(name,request)
   request.catch(()=>{if(pending.get(name)===request)pending.delete(name)})
 }
}
export async function stage(canvas,item,targets,read,caption,reduced){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(34,1,.02,90)
 const controls=new OrbitControls(camera,canvas)
 const surface=profile(item.id)!=='orbit'
 controls.enablePan=false
 controls.minDistance=.54
 controls.maxDistance=48
 controls.minPolarAngle=.04
 controls.maxPolarAngle=Math.PI*(surface?.495:.98)
 controls.enableDamping=!reduced
 const lights=illuminate(renderer,scene,item.id)
 let automatic=true,planet,action=0,transition
 function change(value){
   dirty=true
   transition=undefined
   if(!reduced&&value===1&&['webb','voyager','iss','marble','attention'].includes(item.id)){
     transition=performance.now()
   }else{
     action=value
     animate.change?.(action)
   }
 }
 let w=0,h=0,last=-1,dirty=true,disposed=false,animate
 const beacons=[]
 function dispose(){
   if(disposed)return
   disposed=true
   controls.dispose()
   release(scene)
   lights.dispose()
   renderer.dispose()
   renderer.forceContextLoss()
 }
 async function load(name){
   const request=pending.get(name)??loadRoot(name)
   pending.delete(name)
   const root=await request
   if(disposed){release(root);throw Error('Gallery closed')}
   root.traverse(o=>{
     if(!o.isMesh)return
     o.castShadow=true;o.receiveShadow=true
     for(const m of [o.material].flat())treat(name,m)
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
 function compose(p){
   const view=shot(item.id,p,camera.aspect,reduced)
   controls.maxDistance=Math.max(18,view.distance*2.5)
   controls.target.fromArray(view.target)
   camera.position.fromArray(view.eye)
   controls.update()
   dirty=true
 }
 function reset(){
   automatic=true
   controls.enableDamping=false
   controls.update()
   controls.enableDamping=!reduced
   compose(Math.max(0,last))
 }
 function resize(){
   w=canvas.clientWidth;h=canvas.clientHeight
   if(!w||!h)return
   camera.aspect=w/h
   camera.updateProjectionMatrix()
   renderer.setPixelRatio(Math.min(devicePixelRatio,lights.tier.limit/Math.max(w,h)))
   renderer.setSize(w,h,false)
   if(automatic)compose(Math.max(0,last))
   dirty=true
 }
 controls.addEventListener('start',()=>automatic=false)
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
   automatic=false
   e.preventDefault()
   camera.position.setFromSpherical(orb).add(controls.target)
   controls.update()
 }
 const ray=new T.Raycaster()
 function visible(obj){
   for(let o=obj;o;o=o.parent)if(!o.visible)return false
   return true
 }
 function pick(e){
   const rect=canvas.getBoundingClientRect()
   ray.setFromCamera(new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2),camera)
   return ray.intersectObjects(scene.children,true).find(x=>x.object.isMesh&&visible(x.object))
 }
 let press
 canvas.addEventListener('pointerdown',e=>{press=[e.clientX,e.clientY]})
 canvas.ondblclick=e=>{
   const hit=pick(e)
   if(!hit)return
   automatic=false
   const offset=camera.position.clone().sub(controls.target).normalize().multiplyScalar(3.6)
   controls.target.copy(hit.point);camera.position.copy(offset.add(hit.point))
   controls.update()
 }
 try{
   // Settle both builders before disposing a failed scene. They own objects
   // in the same scene and can complete in either order.
   const [background,objects]=await Promise.allSettled([
     sky(scene,item.id,lights.tier,lights.sun),
     install({scene,load,spot,caption,item,canvas,pick,read,tier:lights.tier,reduced})
   ])
   if(objects.status==='rejected')throw objects.reason
   if(background.status==='rejected')throw background.reason
   animate=objects.value
   planet=background.value
   canvas.onclick=e=>{
     if(!press||Math.hypot(e.clientX-press[0],e.clientY-press[1])>5||e.detail>1)return
     const hit=pick(e)
     if(hit)animate.pick?.(hit)
   }
   resize()
   // Let the browser keep handling input while the GPU compiles the shaders.
   if(renderer.extensions.has('KHR_parallel_shader_compile')&&renderer.compileAsync)
     await renderer.compileAsync(scene,camera)
 }catch(e){dispose();throw e}
 function draw(p){
   if(transition!==undefined){
     action=ease((performance.now()-transition)/780)
     animate.change?.(action)
     dirty=true
     if(action===1)transition=undefined
   }
   if(canvas.clientWidth!==w||canvas.clientHeight!==h)resize()
   if(automatic&&last!==p)compose(p)
   else controls.update()
   if(!w||!h||!dirty&&p===last)return
   last=p;dirty=false
   animate(p)
   planet?.(camera,controls,p,canvas.height,action)
   renderer.render(scene,camera)
   for(const {obj,point,btn} of beacons){
     const q=obj.localToWorld(point.clone()).project(camera)
     btn.hidden=!obj.visible||Math.abs(q.x)>.96||Math.abs(q.y)>.83||q.z>1
     btn.style.left=(1+q.x)*w*.5+'px'
     btn.style.top=(1-q.y)*h*.5+'px'
   }
 }
 return {draw,dispose,reset,guide:()=>{animate.guide?.();dirty=true},setAction:fn=>{animate.action=fn},change}
}
