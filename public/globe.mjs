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
  float edge=max(fwidth(b),1./(.45*side));
  float z=sqrt(max(0.,1.-b*b));
  vec3 N=vec3(q,z);
  vec3 g=normalize(frame*N);
  vec2 uv=uvMap(g);
  // Evaluate derivatives before any fragment exits. The longitude seam
  // must not turn a small texture footprint into a full-width sample.
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=round(dx.x);
  dy.x-=round(dy.x);
  if(b>1.11)discard;
  float ndl=dot(N,L),aa=1.-smoothstep(1.-edge,1.+edge,b);
  // Approximate the longer light path through air at grazing angles.
  // A faint night limb keeps the silhouette readable against deep space.
  vec2 limb=q/max(b,.001);
  float sunward=dot(limb,L.xy);
  float twilight=smoothstep(-.36,.48,sunward);
  float lit=smoothstep(-.06,.98,sunward);
  float thickness=.006+.013*min(1.,260./side);
  vec3 blue=vec3(.10,.57,1.58);
  float density=.012+.36*twilight+.73*lit;
  float mie=.91*pow(max(sunward,0.),14.);
  vec2 wind=vec2(drift,.0007*sin(drift*460.));
  // Follow the same rotating cloud deck just inside the tangent point.
  // Only the local scattering varies. The bright crescent faces the Sun.
  if(b>.84){
    vec2 horizon=uvMap(normalize(frame*vec3(limb,.12)));
    float cloudBank=textureLod(cloud,horizon-wind,4.).r;
    float mist=smoothstep(.84,.99,b)*(smoothstep(.08,.68,cloudBank)-.38);
    density*=1.+.64*mist;
    thickness*=1.+.36*mist;
    mie*=1.+.72*mist;
  }
  vec4 air=vec4(0.);
  if(aa<1.){
    float h=max(0.,b-1.);
    float thin=exp(-h/thickness);
    vec3 scatter=blue*density*(thin+.047*exp(-h/.032));
    scatter+=vec3(1.,.84,.65)*mie*exp(-h/.006);
    vec3 c=encode(scatter)*(1.-smoothstep(1.055,1.108,b));
    float a=max(c.b,max(c.r,c.g));
    air=vec4(c,a);
    if(aa<=0.){gl_FragColor=air;return;}
  }
  vec3 raw=textureGrad(land,uv,dx*.85,dy*.85).rgb;
  float ocean=smoothstep(.014,.048,raw.b-max(raw.r,raw.g));
  float cover=smoothstep(.05,.82,textureGrad(cloud,uv-wind,dx*.8,dy*.8).r);
  vec2 displaced=uvMap(normalize(g+.009*frame*L));
  float shaded=smoothstep(.1,.78,textureGrad(cloud,displaced-wind,dx,dy).r);
  float shadow=1.-.52*shaded*smoothstep(0.,.25,ndl);
  vec3 dayLin=pow(raw,vec3(2.2));
  vec3 sun=vec3(1.,.935,.81)*2.45;
  vec3 diffuse=mix(dayLin*vec3(.485,.63,.87),vec3(.004,.032,.105),ocean)*max(ndl,0.);
  vec3 hv=normalize(L+vec3(0.,0.,1.));
  float nh=max(dot(N,hv),0.);
  float glint=ocean*smoothstep(0.,.15,ndl)*(2.25*pow(nh,260.)+.17*pow(nh,26.)+.034*pow(nh,6.));
  vec3 daylight=sun*shadow*(diffuse+glint);

  // Sample a city core and its wider pool of light at the projected scale.
  vec3 n=textureGrad(lights,uv,dx*.74,dy*.74).rgb;
  float mx=max(n.r,max(n.g,n.b)),warm=min(n.r,n.g)-n.b;
  float a=smoothstep(.078,.43,n.r)*smoothstep(-.036,.047,warm);
  float c=smoothstep(.22,.73,mx)*smoothstep(-.075,.01,warm);
  float energy=pow(max(a,c),1.14);
  // A broader sample of Black Marble restores sub-pixel clusters on the overview.
  vec3 halo=textureGrad(lights,uv,dx*1.7,dy*1.7).rgb;
  float cluster=smoothstep(.078,.32,halo.r)*smoothstep(-.051,.036,halo.g-halo.b);
  float overview=1.-smoothstep(350.,790.,side);
  energy+=cluster*(.21+.62*overview);
  vec3 pools=textureGrad(lights,uv,dx*3.5,dy*3.5).rgb;
  float glimmer=smoothstep(.08,.29,pools.r)*smoothstep(-.046,.022,pools.g-pools.b);
  energy+=glimmer*(.10+.37*overview);
  vec3 town=mix(vec3(1.,.246,.025),vec3(1.,.4,.057),smoothstep(.44,1.,energy));
  vec3 ground=mix(dayLin*vec3(.006,.016,.037),vec3(.0004,.00135,.0038),ocean);
  vec3 night=ground+town*energy*(2.7+3.2*overview);
  float t=smoothstep(-.095,.20,ndl);
  vec3 color=mix(night,daylight,smoothstep(-.11,.16,ndl));
  vec3 ivory=mix(vec3(1.,.60,.36),vec3(1.),smoothstep(-.03,.3,ndl));
  vec3 cloudLight=mix(vec3(.002,.004,.009),ivory*sun*max(ndl,0.),t);
  color=mix(color,cloudLight,cover*mix(.40,.91,t));
  float rim=1.-z;
  float haze=exp(-(1.-b)/(1.4*thickness))+.18*pow(rim,2.4);
  color+=blue*density*haze;
  color+=vec3(1.,.84,.65)*mie*pow(rim,3.);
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
  const vertexShader='varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}'
  const material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:fragment})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  scene.add(quad)
  // The sphere is entirely inside a quad, so MSAA would only smooth the
  // quad's corners. Resolve each 2x2 block with one bilinear texture read.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const resolve=new T.ShaderMaterial({vertexShader,uniforms:{image:{value:target.texture}},
    fragmentShader:'varying vec2 v; uniform sampler2D image; void main(){gl_FragColor=texture2D(image,v);}'})
  // Earth-fixed east/north/view basis. The initial camera favours East Asia.
  let initial
  const rad=Math.PI/180,lat=40*rad,sp=Math.sin(lat),cp=Math.cos(lat)
  return (t,x,y,p,seconds)=>{
    // Leave headroom for the browser's fractional positioning of the globe.
    const pixels=canvas.clientWidth*devicePixelRatio
    const side=Math.round(Math.min(mobile?384:800,Math.max(pixels,Math.min(384,pixels*1.45))))
    if(u.side.value!==2*side){
      renderer.setSize(side,side,false)
      target.setSize(2*side,2*side)
      u.side.value=2*side
    }
    initial??=t
    const lon=(122-360.98564736629*(t-initial)/86400000)*rad
    const sl=Math.sin(lon),cl=Math.cos(lon)
    frame.set(-sl,-sp*cl,cp*cl,cl,-sp*sl,cp*sl,0,cp,sp)
    L.set(x,y,-.204124).normalize()
    u.drift.value=seconds*.00027
    quad.material=material
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    quad.material=resolve
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
  }
}
