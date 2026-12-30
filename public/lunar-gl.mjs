import * as T from './three.module.min.js'
import {projectVector} from './camera.mjs'

// Orthographic rays in lunar radii. xy stores an east/north normal, z is
// elevation in 12 km units. Longitude zero is at the centre of the NASA map.
const fragment=`
varying vec2 v;
uniform vec2 size,center;
uniform float radius,closeUp,earthLight;
uniform mat3 toBody;
uniform vec3 sun,earth;
uniform sampler2D colorMap,terrain;
vec2 uv(vec3 n){
  return vec2(.5+atan(n.y,n.x)/6.283185307,.5+asin(clamp(n.z,-1.,1.))/3.141592654);
}
float heightAt(vec3 p){
  return (textureLod(terrain,uv(normalize(p)),0.).b*255.-128.)*(12./127./1737.4);
}
void main(){
  vec2 q=(v*size-center)/radius;
  float r2=dot(q,q);
  float aa=1.1/radius;
  if(r2>1.016+aa)discard;
  vec3 eye=toBody[2];
  vec3 tangent=toBody*vec3(q,0.);
  float z=sqrt(max(0.,1.-r2));
  float cover=1.-smoothstep(1.-aa,1.+aa,r2);
  // A bounded ray march on the limb prevents a perfectly round skyline.
  if(closeUp>.02 && r2>.72){
    float top=sqrt(max(0.,1.015-r2));
    float bottom=sqrt(max(0.,.985-r2));
    float stepZ=(top-bottom)/24.;
    float miss=1.;
    float sampleZ=top;
    for(int i=0;i<26;i++){
      vec3 pos=tangent+eye*sampleZ;
      miss=length(pos)-1.-heightAt(pos)*closeUp;
      if(miss<=0.)break;
      sampleZ-=stepZ;
    }
    if(miss>0.)discard;
    float a=sampleZ,b=sampleZ+stepZ;
    for(int i=0;i<4;i++){
      float mid=(a+b)*.5;
      vec3 pos=tangent+eye*mid;
      if(length(pos)>1.+heightAt(pos)*closeUp)b=mid;else a=mid;
    }
    z=a;
    cover=1.;
  }
  vec3 n=normalize(tangent+eye*z);
  vec2 coord=uv(n);
  vec2 dx=dFdx(coord),dy=dFdy(coord);
  dx.x-=round(dx.x);dy.x-=round(dy.x);
  vec3 albedo=textureGrad(colorMap,coord,dx,dy).rgb;
  albedo=mix(vec3(dot(albedo,vec3(.25,.65,.10))),albedo,.64);
  vec3 rock=textureGrad(terrain,coord,dx*.72,dy*.72).rgb;
  vec2 slope=(rock.rg*255.-128.)/127.;
  vec3 east=normalize(vec3(-n.y,n.x,0.));
  vec3 north=cross(n,east);
  vec3 N=normalize(n*sqrt(max(.01,1.-dot(slope,slope)))+(east*slope.x+north*slope.y)*1.28);
  float mu=dot(n,sun);
  float incidence=max(0.,dot(N,sun));
  float shadow=smoothstep(-.062,.018,mu);
  if(mu<.48 && shadow>0. && incidence>0.){
    vec3 origin=n*(1.+heightAt(n)+.000035);
    float d=.0012;
    // Test the solar ray against successively more distant ridgelines.
    for(int i=0;i<12;i++){
      vec3 point=origin+sun*d;
      float clearance=length(point)-1.-heightAt(point);
      shadow=min(shadow,smoothstep(-.022,.013,clearance/d));
      if(shadow<.003||length(point)>1.007)break;
      d*=1.48;
    }
  }
  float visible=max(.05,dot(eye,n));
  float scatter=mix(incidence,2.*incidence/(visible+incidence),.64);
  float direct=shadow*scatter;
  // Interreflected light in sunlit craters, separate from Earthshine.
  float fill=.082*smoothstep(.0,.35,mu)*(1.-smoothstep(.0,.09,direct));
  vec3 bounce=vec3(.091,.122,.171)*sqrt(earthLight*max(0.,dot(N,earth)));
  vec3 rgb=albedo*(vec3(.013+fill)+bounce+vec3(1.00,.994,.982)*sqrt(max(0.,direct)));
  gl_FragColor=vec4(rgb*(1.-.27*closeUp),cover);
}`

export async function lunarRenderer(canvas,refresh){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,powerPreference:'low-power'})
  const gl=renderer.getContext()
  const software=/SwiftShader|llvmpipe/i.test(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL??gl.RENDERER))
  const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<720||navigator.connection?.saveData
  const res=mobile||software||renderer.capabilities.maxTextureSize<4096?2048:4096
  const loader=new T.TextureLoader()
  const [colorMap,terrain]=await Promise.all(['color','terrain'].map(async name=>{
    const texture=await loader.loadAsync('lunar/'+name+'-'+res+'.webp')
    texture.wrapS=T.RepeatWrapping
    texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy())
    return texture
  }))
  const u={}
  for(const [key,value] of Object.entries({colorMap,terrain,size:new T.Vector2(),center:new T.Vector2(),
    toBody:new T.Matrix3(),sun:new T.Vector3(),earth:new T.Vector3(),radius:1,closeUp:0,earthLight:0}))u[key]={value}
  const material=new T.ShaderMaterial({uniforms:u,fragmentShader:fragment,transparent:true,
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}'})
  const scene=new T.Scene(),camera=new T.Camera()
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  let failed=false
  renderer.debug.onShaderError=()=>{failed=true;console.warn('Lunar shader unavailable')}
  canvas.addEventListener('webglcontextrestored',refresh)
  canvas.addEventListener('webglcontextlost',refresh)
  return (moon,{x,y,size,view,rise},w,h)=>{
    if(gl.isContextLost()||failed)return false
    const scale=Math.min(Math.max(1.3,devicePixelRatio), (software?1040:mobile?1320:2150)/Math.max(w,h))
    const width=Math.round(w*scale),height=Math.round(h*scale)
    if(canvas.width!==width||canvas.height!==height)renderer.setSize(width,height,false)
    const m=moon.body
    u.toBody.value.fromArray(view).premultiply(new T.Matrix3().set(...m))
    u.sun.value.copy(projectVector(moon.light,m))
    u.earth.value.copy(projectVector(moon.towardEarth,m))
    u.earthLight.value=moon.earthLight
    u.size.value.set(width,height)
    u.center.value.set(x*scale,(h-y)*scale)
    u.radius.value=size*.5*scale
    u.closeUp.value=rise
    renderer.render(scene,camera)
    return !failed
  }
}
