// WebGL2 port of DSH's Earth look-dev model: analytically projected sphere,
// NASA Blue/Black Marble and independent Solar System Scope cloud texture.
// Day/night blending and view-angle haze follow the Three.js Earth example.
import * as T from './three.module.min.js'
const fragment=`
varying vec2 v;
uniform sampler2D land,lights,cloud;
uniform mat3 frame;
uniform float drift,side;
uniform vec3 L;
const float PI=3.14159265;
vec2 uvMap(vec3 n) {
  return vec2(atan(n.y,n.x)/(2.*PI)+.5,.5+asin(clamp(n.z,-1.,1.))/PI);
}
vec3 encode(vec3 c){
  return pow(max(vec3(0.),1.-exp(-c*1.12)),vec3(.45455));
}
void main(){
  vec2 q=(v-.5)/.45;
  float b=length(q);
  if(b>1.11)discard;
  float z=sqrt(max(0.,1.-b*b));
  vec3 N=vec3(q,z);
  float ndl=dot(N,L),aa=clamp(.5+(1.-b)*.45*side,0.,1.);
  vec4 air=vec4(0.);
  if(aa<1.){
    float k=max(dot(q/b,L.xy),0.),h=max(0.,b-1.);
    float density=exp(-h/.009)+.053*exp(-h/.023);
    float glow=density*smoothstep(-.02,.6,k)*(.24+.81*pow(k,6.));
    float mie=.55*exp(-h/.007)*pow(k,10.);
    vec3 c=encode(vec3(.08,.44,1.66)*glow+vec3(.55,.74,1.)*mie)*(1.-smoothstep(1.076,1.108,b));
    float a=max(c.b,max(c.r,c.g));
    air=vec4(c,a);
    if(aa<=0.){gl_FragColor=air;return;}
  }
  vec3 g=normalize(frame*N);
  vec2 uv=uvMap(g);
  vec2 wind=vec2(drift,.0007*sin(drift*460.));
  vec3 raw=texture2D(land,uv,-.45).rgb;
  float ocean=smoothstep(.014,.048,raw.b-max(raw.r,raw.g));
  float cover=smoothstep(.05,.82,texture2D(cloud,uv-wind,-.5).r);
  vec2 displaced=uvMap(normalize(g+.009*frame*L));
  float shaded=smoothstep(.1,.78,texture2D(cloud,displaced-wind).r);
  float shadow=1.-.52*shaded*smoothstep(0.,.25,ndl);
  vec3 dayLin=pow(raw,vec3(2.2));
  vec3 sun=vec3(1.,.975,.945)*2.2;
  vec3 diffuse=mix(dayLin*vec3(.485,.63,.87),vec3(.004,.032,.105),ocean)*max(ndl,0.);
  vec3 hv=normalize(L+vec3(0.,0.,1.));
  float nh=max(dot(N,hv),0.);
  float glint=ocean*smoothstep(0.,.15,ndl)*(2.25*pow(nh,260.)+.17*pow(nh,26.)+.034*pow(nh,6.));
  vec3 daylight=sun*shadow*(diffuse+glint);

  // Preserve compact urban centres. Use a finer mip level than the daytime map.
  vec3 n=texture2D(lights,uv,-1.28).rgb;
  float mx=max(n.r,max(n.g,n.b)),warm=min(n.r,n.g)-n.b;
  float a=smoothstep(.105,.46,mx)*smoothstep(-.001,.065,warm);
  float c=smoothstep(.39,.89,mx)*(.45+.55*smoothstep(-.06,.02,warm));
  float energy=pow(max(a,c),1.14);
  // A broader sample of Black Marble restores sub-pixel clusters on the overview.
  vec3 halo=texture2D(lights,uv,.66).rgb;
  float cluster=smoothstep(.052,.32,halo.r)*smoothstep(-.006,.059,halo.g-halo.b);
  float overview=1.-smoothstep(350.,790.,side);
  energy=max(energy,cluster*(.18+.59*overview));
  vec3 pools=texture2D(lights,uv,1.65).rgb;
  float glimmer=smoothstep(.032,.26,pools.r)*smoothstep(-.01,.038,pools.g-pools.b);
  energy+=glimmer*overview*.49;
  // Keep the footprint of the brightest harbours at small display sizes.
  if(overview>0.){
    vec2 r=vec2(.0029,.0042)*overview;
    vec3 towns=max(max(texture2D(lights,uv+r,-.75).rgb,texture2D(lights,uv-r,-.75).rgb),
                   max(texture2D(lights,uv+vec2(r.x,-r.y),-.75).rgb,texture2D(lights,uv+vec2(-r.x,r.y),-.75).rgb));
    energy+=smoothstep(.106,.46,towns.r)*smoothstep(.01,.09,towns.g-towns.b)*overview*.34;
  }
  vec3 town=mix(vec3(1.,.246,.025),vec3(1.,.4,.057),smoothstep(.44,1.,energy));
  vec3 ground=mix(dayLin*vec3(.006,.016,.037),vec3(.0004,.00135,.0038),ocean);
  vec3 night=ground+town*energy*(2.7+3.2*overview);
  float t=smoothstep(-.095,.20,ndl);
  vec3 color=mix(night,daylight,smoothstep(-.11,.16,ndl));
  vec3 ivory=mix(vec3(1.,.60,.36),vec3(1.),smoothstep(-.03,.3,ndl));
  vec3 cloudLight=mix(vec3(.002,.004,.009),ivory*sun*max(ndl,0.),t);
  color=mix(color,cloudLight,cover*mix(.40,.91,t));
  float rim=1.-z;
  float haze=(pow(rim,10.)*.97+pow(rim,3.5)*.1)*smoothstep(-.16,.35,ndl);
  color+=vec3(.115,.72,2.36)*haze*(1.33+.40*nh);
  gl_FragColor=mix(air,vec4(encode(color),1.),aa);
}`

export async function globe(canvas,lost){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false})
  canvas.addEventListener('webglcontextlost',lost,{once:true})
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  camera.position.z=1
  const loader=new T.TextureLoader()
  const mobile=matchMedia('(pointer:coarse)').matches
  async function load(name){
    const tex=await loader.loadAsync(name)
    tex.wrapS=T.RepeatWrapping
    if(mobile&&tex.image.width>2048){
      const scaled=document.createElement('canvas')
      scaled.width=2048;scaled.height=1024
      scaled.getContext('2d').drawImage(tex.image,0,0,2048,1024)
      tex.image=scaled
    }
    return {value:tex}
  }
  const [land,lights,cloud]=await Promise.all(['day.webp','night.jpg','clouds.webp'].map(load))
  const frame=new T.Matrix3(),L=new T.Vector3()
  const u={land,lights,cloud,drift:{value:0},frame:{value:frame},L:{value:L},side:{value:0}}
  const material=new T.ShaderMaterial({uniforms:u,
    vertexShader:'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:fragment})
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material))
  // Earth-fixed east/north/view basis. The initial camera favours East Asia.
  let initial
  const rad=Math.PI/180,lat=40*rad,sp=Math.sin(lat),cp=Math.cos(lat)
  return (t,x,y,p,seconds)=>{
    const side=Math.round(Math.min(800,Math.max(mobile?224:360,canvas.clientWidth*devicePixelRatio*1.45)))
    if(u.side.value!==side){renderer.setSize(side,side,false);u.side.value=side}
    initial??=t
    const lon=(122-360.98564736629*(t-initial)/86400000)*rad
    const sl=Math.sin(lon),cl=Math.cos(lon)
    frame.set(-sl,-sp*cl,cp*cl,cl,-sp*sl,cp*sl,0,cp,sp)
    L.set(x,y,-.204124).normalize()
    u.drift.value=(seconds*.00027)%1
    renderer.render(scene,camera)
  }
}
