import * as T from './three.module.min.js'
import {unpackRoofs,unpackRoads} from './district.mjs'

const sky=`
uniform vec3 L;
uniform float hour,clock,amount;
uniform vec2 size;
uniform vec3 eye;
uniform sampler2D district;
float rand(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float mist(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(rand(i),rand(i+vec2(1,0)),f.x),
             mix(rand(i+vec2(0,1)),rand(i+1.),f.x),f.y);
}
// The source raster smooths the high end very heavily. Art-directed relief,
// not surveyed elevations. Use exactly the same remap on roof and shadow.
float relief(float m){return m+max(0.,m-17.)*1.65+max(0.,m-27.)*3.;}
float night(){return 1.-smoothstep(-.105,.065,L.z);}
float dusk(){return exp(-abs(L.z-.025)*10.);}
float occupancy(float kind,float seed){
  float h=mod(hour+24.+1.35*(seed-.5),24.);
  float asleep=1.-smoothstep(4.8,7.4,h)+smoothstep(21.,24.,h);
  float office=1.-smoothstep(18.,22.7,h)+smoothstep(22.7,24.,h)*.01;
  office*=smoothstep(6.,8.,h);
  if(kind<1.5)return .16+.76*(1.-asleep);
  if(kind<2.5)return .16+.61*office+.23*(1.-asleep);
  if(kind<3.5)return .08+.48*office+.1*(1.-asleep);
  if(kind<4.5)return .78;
  return .10+.53*office;
}
vec3 air(vec3 rgb,vec2 p){
  float depth=clamp(.48+p.y/10500.,0.,1.);
  vec2 drift=p*.00048+vec2(-.008,.004)*clock;
  float cloud=mist(drift)*.64+mist(drift*2.9)*.25+mist(drift*7.)*.11;
  float vapour=smoothstep(.48,.87,cloud);
  float sunrise=dusk();
  vec3 hue=mix(vec3(.68,.78,.88),vec3(.077,.13,.215),night());
  hue+=sunrise*vec3(.29,.098,.037);
  float haze=.02+.62*depth*depth+.24*vapour;
  vec3 reflected=vec3(.95,.5,.18)*night()*vapour*.085;
  return mix(rgb,hue,haze)+reflected;
}
`
export const streetVertex=`
varying vec2 screen;
void main(){screen=uv-.5;gl_Position=vec4(position.xy,0.,1.);}`
export const streetFragment=sky+`
varying vec2 screen;
uniform sampler2D ground;
void main(){
  vec2 xy=screen*size;
  float y=xy.y/(eye.y-xy.y*eye.x/eye.z);
  vec2 p=vec2(xy.x*(1.+y*eye.x/eye.z),y);
  float edge=1.-smoothstep(8120.,8960.,max(abs(p.x),abs(p.y)));
  vec2 st=.5+p/18000.;
  vec3 base=texture2D(ground,st).rgb;
  vec3 map=texture2D(district,st).rgb;
  vec3 pool=textureLod(district,st,3.).rgb;
  float z=relief(map.r*150.);
  float seed=rand(floor(p/16.));
  float k=floor(map.b*6.071+.5);
  float light=occupancy(k,rand(floor(p/100.)));
  float n=night(),tw=dusk();
  float style=dot(base,vec3(.24,.64,.12));
  float ao=1.-clamp((pool.r-map.r)*2.5,0.,.34);
  float shade=0.;
  if(L.z>-.085){
    vec2 dir=L.xy/max(.03,length(L.xy));
    float slope=max(.045,L.z/max(.03,length(L.xy)));
    for(int i=0;i<10;i++){
      float d=9.+float(i)*(5.+float(i)*1.45);
      float obstacle=relief(textureLod(district,st+dir*d/18000.,0.).r*150.);
      shade=max(shade,smoothstep(1.,12.,obstacle-z-d*slope)*(1.-.002*d));
    }
  }
  float sun=1.-shade;
  vec3 day=mix(vec3(style),base,.63)*vec3(.96,1.045,1.13);
  day=(day*1.07+.04)*ao*(.56+sun*.54);
  day=mix(day,day*vec3(1.24,.87,.71)+sun*vec3(.18,.053,.005),tw);
  float lamp=pow(map.g,1.35)*(.71+.23*light);
  float windowLight=smoothstep(.48,.98,seed)*(1.-smoothstep(light*.71,light*.71+.25,rand(floor(p/24.)+7.)));
  vec3 lampColor=mix(vec3(1.,.51,.21),vec3(1.,.86,.63),seed*.72);
  vec3 lamps=lampColor*(lamp*(.7+seed*.43)+.44*pool.g);
  vec3 windows=mix(vec3(1.,.69,.34),vec3(.51,.77,1.),step(1.5,k)*.84);
  lamps+=windows*windowLight*smoothstep(.02,.18,map.b)*.75;
  vec3 dark=vec3(.018,.042,.092)+style*vec3(.12,.16,.22)+pool.g*vec3(.10,.07,.04);
  vec3 rgb=mix(day,dark,n)+lamps*pow(n,.72);
  float radiance=textureLod(district,st,5.).g;
  rgb+=n*vec3(.42,.192,.055)*radiance;
  gl_FragColor=vec4(air(rgb,p),amount*edge);
}`
export const roofVertex=sky+`
attribute vec2 category;
varying vec3 site;
varying vec2 data;
void main(){
  vec3 p=position;
  p.z=relief(p.z)*amount;
  site=p;data=category;
  float depth=eye.x*p.y-eye.y*p.z;
  float w=1.+depth/eye.z;
  gl_Position=vec4(2.*vec2(p.x,eye.y*p.y+eye.x*p.z)/size,depth/eye.z,w);
}`
export const roofFragment=sky+`
varying vec3 site;
varying vec2 data;
void main(){
  vec3 normal=normalize(cross(dFdx(site),dFdy(site)));
  float roof=step(.7,normal.z);
  float seed=data.y/251.;
  float sun=clamp(dot(normal,L),0.,1.);
  float n=night(),tw=dusk();
  vec3 wall=mix(vec3(.32,.38,.46),vec3(.50,.51,.53),seed);
  float line=step(.76,fract(site.z/7.));
  float textureNoise=rand(floor(site.xy/9.));
  vec3 day=wall*(.53+sun*.93)+roof*(.03+textureNoise*.115);
  day*=1.-.16*line*(1.-roof);
  day+=tw*(vec3(.51,.19,.045)*sun-vec3(.01,.067,.083));
  float pane=rand(floor(vec2(dot(site.xy,vec2(-normal.y,normal.x))/8.,site.z/6.))+seed);
  float on=occupancy(data.x,seed);
  float glow=smoothstep(1.-on*.61,1.17-on*.61,pane);
  vec3 warm=mix(vec3(1.,.53,.21),vec3(1.,.88,.59),seed);
  vec3 light=mix(warm,vec3(.61,.81,1.),step(1.5,data.x)*step(.42,seed));
  vec3 dark=vec3(.026,.055,.098)+vec3(.036,.048,.066)*seed;
  dark+=light*(1.-roof)*(.05+glow*.96);
  dark+=roof*vec3(.16,.10,.051)*step(.89,seed);
  gl_FragColor=vec4(air(mix(day,dark,n),site.xy),amount);
}`

export async function cityBlocks(renderer,compact,load){
  async function binary(name){
    const r=await fetch('chengdu/'+name+'.bin')
    if(!r.ok)throw Error(name+' unavailable')
    return r.arrayBuffer()
  }
  const [ground,district,raw,roads]=await Promise.all([
    load('chengdu/ground.webp',2048,false),load('chengdu/district.webp',2048,false),
    binary('roofs'),binary('avenues').then(unpackRoads)])
  const {position,kind,index}=unpackRoofs(raw,compact?6200:Infinity)
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.BufferAttribute(position,3))
  geom.setAttribute('category',new T.BufferAttribute(kind,2))
  geom.setIndex(new T.BufferAttribute(index,1))
  const uniforms={ground,district,L:{value:new T.Vector3()},hour:{value:0},clock:{value:0},
    amount:{value:0},size:{value:new T.Vector2()},eye:{value:new T.Vector3()}}
  const camera=new T.Camera(),scene=new T.Scene()
  function add(geometry,vertexShader,fragmentShader,order){
    const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,
      transparent:true,depthWrite:order===1,depthTest:order===1,side:T.DoubleSide})
    material.forceSinglePass=true
    const mesh=new T.Mesh(geometry,material)
    mesh.frustumCulled=false;mesh.renderOrder=order
    scene.add(mesh)
  }
  add(new T.PlaneGeometry(2,2),streetVertex,streetFragment,0)
  add(geom,roofVertex,roofFragment,1)
  renderer.initTexture(ground.value)
  renderer.initTexture(district.value)
  if(renderer.extensions.has('KHR_parallel_shader_compile'))await renderer.compileAsync(scene,camera)
  else renderer.compile(scene,camera)
  return {roads,draw(frame,width,height,sun,world){
    const {sin,cos,scale,focus,blend}=frame
    uniforms.amount.value=blend
    uniforms.size.value.set(width/scale,height/scale)
    uniforms.eye.value.set(sin,cos,focus)
    uniforms.L.value.copy(sun)
    uniforms.hour.value=world.hour
    uniforms.clock.value=world.seconds
    renderer.autoClear=false
    try{
      renderer.clearDepth()
      renderer.render(scene,camera)
    }finally{renderer.autoClear=true}
  }}
}
