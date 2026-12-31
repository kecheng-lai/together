import * as T from '../three.module.min.js'
import {axes,ease} from '../camera.mjs'
import {worldAt} from '../world.mjs'
import {fragment,earthUniforms} from '../rendering/earth.mjs'
import {exhibits} from './collection.mjs'
import {instants} from './events.mjs'
import {shot} from './direction.mjs'
import {gate} from './actions.mjs?v=light1'

// Layout in fractions of frame height, relative to centre. The terrestrial
// image lives at infinity, behind all opaque geometry (including the Moon).
const skies={
 marble:[0,.025,.345,49,-21],rise:[.08,.195,.128,-23,12],
 apollo:[.357,.259,.052,-16,8],sputnik:[-.15,-1.07,.94,65,21],
 iss:[.12,-1.24,1.10,26,22],hubble:[-.25,-1.18,1.03,-61,11],
 webb:[-.33,.202,.037,111,25],dot:[.235,.19,.006,121,13]
}
async function map(name,limit,manager){
 const t=await new T.TextureLoader(manager).loadAsync(new URL('../'+name,import.meta.url).href)
 t.wrapS=T.RepeatWrapping
 if(t.image.width>limit){
   const c=document.createElement('canvas')
   c.width=limit;c.height=Math.round(limit*t.image.height/t.image.width)
   c.getContext('2d').drawImage(t.image,0,0,c.width,c.height)
   t.image=c
 }
 return {value:t}
}
export async function sky(scene,id,quality,sun,manager){
 if(!skies[id])return
 const [x,y,r,lon,lat]=skies[id]
 const drift=worldAt(instants[exhibits.findIndex(e=>e.id===id)]).cloud
 const textures=await Promise.all(['day.webp','night.jpg','clouds.webp'].map(n=>map(n,r<.14?1024:quality.texture,manager)))
 const u=earthUniforms(...textures)
 u.approach.value=.68
 u.extent.value.setScalar(2.24)
 u.rect={value:new T.Vector4()}
 const vertexShader=`varying vec2 v;
 uniform vec4 rect;
 void main(){v=uv;gl_Position=vec4(rect.xy+position.xy*rect.zw,.99999,1.);}`
 const material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:fragment,
   transparent:true,premultipliedAlpha:true,depthWrite:false,toneMapped:false})
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
 quad.frustumCulled=false
 quad.raycast=()=>{}
 quad.renderOrder=-100
 scene.add(quad)
 const vector=new T.Vector3(),reference=shot(id,gate,1)
 const ref=new T.Spherical().setFromVector3(vector.fromArray(reference.eye).sub(new T.Vector3(...reference.target)))
 const light=sun.position.clone().normalize()
 return (camera,controls,p,height,action)=>{
   const a=camera.aspect,scale=Math.min(1,a/.94)
   const dir=new T.Spherical().setFromVector3(vector.copy(camera.position).sub(controls.target))
   const yaw=dir.theta-ref.theta,pitch=dir.phi-ref.phi
   const primary=id==='marble'
   const zoom=primary?reference.distance/dir.radius:1
   const size=r*zoom*(r<.14?Math.min(1,a/.56):1)
   const arc=id==='rise'?.40*(1-ease(p/gate)):0
   const px=primary?0:(x-yaw*.48)*scale
   const py=primary?y:y-arc-pitch*.53
   quad.visible=primary||Math.abs(yaw)<1.85
   u.rect.value.set(2*px/a,2*py,2.24*size/a,2.24*size)
   u.side.value=Math.max(5,2.24*size*height)
   const rotate=primary?yaw*57.296+21*(1-ease(p/gate))-23*action:0
   u.frame.value.fromArray(axes({lon:lon+rotate,lat:Math.max(-89,Math.min(89,lat+pitch*57.296)),roll:id==='rise'?-18:0}))
   u.L.value.copy(light).applyQuaternion(camera.quaternion.clone().invert())
   u.drift.value=drift+p*.8
 }
}
