import {createProceduralSun} from './procedural.mjs'
import {WebGLRenderer,OrthographicCamera,Scene,TextureLoader} from './three.module.min.js'
export async function star(canvas,lost){
 const r=new WebGLRenderer({canvas,antialias:false})
 canvas.addEventListener('webglcontextlost',lost,{once:true})
 let size=0
 const mobile=matchMedia('(pointer:coarse)').matches

 const camera=new OrthographicCamera(-4,4,4,-4,1,60)
 camera.position.z=40
 const sun=createProceduralSun({radius:1,style:'halpha'}),scene=new Scene()
 scene.add(sun.object)
 const mat=sun.object.children[0].children[0].material
 mat.uniforms.uMap={value:await new TextureLoader().loadAsync('sun.webp')}
 mat.uniforms.uHalpha.value=.31
 mat.uniforms.uExposure.value=1.28
 mat.uniforms.uGranFreq.value=24
 mat.uniforms.uLimb.value.setRGB(.16,.32,.48)
 sun.object.children[1].material.uniforms.uHalpha.value=.5
 return (s,ms=Date.UTC(2026,11,29))=>{
   const side=Math.round(Math.min(mobile?440:910,Math.max(328,canvas.clientWidth*Math.min(devicePixelRatio,2))))
   if(side!==size){size=side;r.setSize(side,side,false);mat.uniforms.uGranFreq.value=Math.min(28,side/26)}
   sun.update({year:2000+(ms-Date.UTC(2000,0,1,12))/31557600000,elapsed:s*1.24,camera})
   r.render(scene,camera)
 }
}
