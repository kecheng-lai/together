import * as T from '../three.module.min.js'
import {profile,quality} from './direction.mjs'

export function finish(color,metalness=.05,roughness=.65){
 return new T.MeshStandardMaterial({color,metalness,roughness})
}
// Environment reflections have a broad horizon and a narrow warm sun.
// Indoor highlights come from the window, never a studio lightbox in space.
function reflections(interior,dim){
 const w=128,h=64,data=new Uint16Array(w*h*4)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=x/w,v=y/h
   const band=Math.exp(-(((v-.41)*10)**2))*(dim?.26:1)
   const window=interior&&v>.46&&v<.73&&u>.13&&u<.39&&u*24%1>.10
   const key=window?3:12*Math.exp(-(((u-.89)*28)**2+((v-.72)*14)**2))
   const blue=(.025+band*.74+v*.18)*(interior?.42:1)
   const rgb=[blue*.34+key,blue*.62+key*.83,blue+key*.60,1]
   for(let i=0;i<4;i++)data[(y*w+x)*4+i]=T.DataUtils.toHalfFloat(rgb[i])
 }
 const env=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 env.mapping=T.EquirectangularReflectionMapping
 env.needsUpdate=true
 return env
}
export function illuminate(renderer,scene,id){
 const kind=profile(id),room=kind==='study'||kind==='board'||id==='voyager'
 const lunar=kind==='lunar',orbit=kind==='orbit'
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 const tier=quality({coarse:matchMedia('(pointer:coarse)').matches,
   software:!!ext&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)),
   saveData:navigator.connection?.saveData,textureSize:renderer.capabilities.maxTextureSize,memory:navigator.deviceMemory})
 renderer.shadowMap.enabled=!!tier.shadow&&id!=='marble'
 renderer.shadowMap.type=T.PCFSoftShadowMap
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=room?1.03:.96
 const env=reflections(room,lunar)
 scene.environment=env
 scene.environmentIntensity=room?.31:lunar?.15:.69
 const key=room?0xffdaa0:0xffeed7
 const sun=new T.DirectionalLight(key,room?(kind==='board'?2.4:id==='summer'?1.45:.65):lunar?4.05:3.85)
 sun.position.set(...(id==='marble'?[-1,1,8]:room?[-4,6,-2]:lunar?[-7,2.9,2]:[-6,4,3]))
 sun.castShadow=renderer.shadowMap.enabled
 if(sun.castShadow){
   sun.shadow.mapSize.set(tier.shadow,tier.shadow)
   Object.assign(sun.shadow.camera,{left:-4,right:4,top:id==='vostok'?9:5,bottom:-4,near:.1,far:25})
   sun.shadow.normalBias=.005
   sun.shadow.bias=-.00025
 }
 const fill=new T.HemisphereLight(0xb7d9ff,orbit?0x567ec6:0x7b7676,lunar?.28:room?.51:.54)
 const rim=new T.DirectionalLight(0x8dbffe,lunar?.22:orbit?1.48:.7)
 rim.position.set(3,orbit?-1:3,-4)
 scene.add(sun,fill,rim)
 return {tier,sun,dispose(){env.dispose();sun.shadow.dispose()}}
}

export function treat(name,m){
 if(name==='eagle'&&m.name.startsWith('blinn1SG')){
   m.color.set(0xc8822c);m.metalness=.72;m.roughness=.4
 }else if(name==='webb'){
   if(/TopReflector/.test(m.name)){
     m.color.set(0xffbe49);m.metalness=.79;m.roughness=.26
     // Trace the gaps in the original 18-segment hexagonal lattice.
     m.onBeforeCompile=shader=>{
       shader.vertexShader='varying vec3 mirrorPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',
         '#include <begin_vertex>\n mirrorPoint=position*32767.;')
       shader.fragmentShader='varying vec3 mirrorPoint;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
         #include <color_fragment>
         if(mirrorPoint.z>4350.&&mirrorPoint.z<6000.){
           vec2 p=(mirrorPoint.xy-vec2(-40.,2840.))/3900.;
           vec2 cell=vec2(1.73205,1.);
           vec2 a=mod(p+.5*cell,cell)-.5*cell;
           vec2 b=mod(p,cell)-.5*cell;
           vec2 local=dot(a,a)<dot(b,b)?a:b;
           vec2 centre=p-local;
           float edge=max(abs(local.y),dot(abs(local),vec2(.866025,.5)));
           float seam=smoothstep(.46,.5,edge);
           float variation=.94+.22*sin(dot(centre,vec2(12.3,7.1)));
           diffuseColor.rgb*=variation*(1.-.73*seam);
         }`)
     }
   }else if(/FoilLayer/.test(m.name)){
     m.color.set(0x9daec8);m.metalness=.58;m.roughness=.39
   }
 }else if(name==='hubble'||name==='voyager'){
   m.metalness=.36;m.roughness=.45
 }else if(name==='chess'){
   m.metalness=.04;m.roughness=.38
 }
}

// Radial falloff also supplies inexpensive grounding with shadow maps off.
export function softSpot(parent,x,y,z,size,color=0x05080e,halo=false){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'#fff');g.addColorStop(.38,halo?'#ffffff55':'#ffffffbd');g.addColorStop(1,'#ffffff00')
 ctx.fillStyle=g;ctx.fillRect(0,0,64,64)
 const props={map:new T.CanvasTexture(c),color,depthWrite:false,transparent:true,toneMapped:false}
 const obj=halo?new T.Sprite(new T.SpriteMaterial({...props,blending:T.AdditiveBlending})):
   new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({...props,opacity:.76}))
 if(!halo)obj.rotation.x=-Math.PI/2
 obj.scale.setScalar(size);obj.position.set(x,y,z);obj.raycast=()=>{}
 parent.add(obj)
 return obj
}
