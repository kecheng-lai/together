// WebGL2 port of DSH's Earth look-dev model: analytically projected sphere,
// NASA Blue/Black Marble and independent Solar System Scope cloud texture.
// Day/night blending and view-angle haze follow the Three.js Earth example.
import * as T from './three.module.min.js'
import {city,ease,sunPosition,projectPoint} from './camera.mjs'
const fragment=`
varying vec2 v;
uniform sampler2D land,lights,cloud;
uniform sampler2D globeMap,asia,asiaNight,basin,basinNight,plain,plainNight;
uniform vec4 detail;
uniform vec2 extent;
uniform float approach,descent;
uniform mat3 frame;
uniform float drift,side,hour,flash;
uniform vec3 storm;
// Value noise shared with our solar surface.
float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// Smooth periodic value noise over a 2-D domain. Feeding it (cos a, sin a) * f
// makes the pattern seamless around the solar limb.
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}


uniform vec3 L;
const float PI=3.14159265;
vec2 uvMap(vec3 n) {
  return vec2(atan(n.y,n.x)/(2.*PI)+.5,.5+asin(clamp(n.z,-1.,1.))/PI);
}
vec3 encode(vec3 c){
  return pow(max(vec3(0.),1.-exp(-c*1.12)),vec3(.45455));
}
void main(){
  vec2 q=(v-.5)*extent;
  float b=length(q);
  float edge=max(fwidth(b),extent.x/side);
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
  // Local mosaics have the same WGS84 anchor. Keep their UVs fixed on
  // the globe and fade out each tile before the sampler reaches its rim.
  vec2 km=(uv-vec2(${city.lon/360+.5},${city.lat/180+.5}))*vec2(34470.,20016.);
  float span=2.*max(abs(km.x),abs(km.y));
  vec3 blend=detail.yzw*(1.-smoothstep(vec3(3300.,740.,115.),vec3(4140.,950.,135.),vec3(span)));
  vec2 gx=dx*vec2(34470.,20016.),gy=dy*vec2(34470.,20016.);
  // Approximate the longer light path through air at grazing angles.
  // A faint night limb keeps the silhouette readable against deep space.
  vec2 limb=q/max(b,.001);
  float sunward=dot(limb,L.xy);
  float twilight=smoothstep(-.36,.48,sunward);
  float lit=smoothstep(-.06,.98,sunward);
  float thickness=.006+.013*min(1.,260./side)+.003*approach;
  vec3 blue=vec3(.10,.57,1.58);
  float density=.012+.36*twilight+.73*lit;
  float mie=.91*pow(max(sunward,0.),14.);
  density*=mix(1.,.06+1.17*smoothstep(-.21,.42,sunward),approach);
  mie*=mix(1.,smoothstep(-.06,.7,sunward),approach);
  // Latitude jets and low-level trade winds. Bounded shearing prevents
  // stretching cloud bands into stripes after long idle sessions.
  float sec=drift;
  float wave=6.2831853*uv.x;
  float jet=sin(10.*uv.y+1.8);
  float curl=vnoise(vec2(g.x+g.z,g.y-g.z)*14.+vec2(sec*.022,0.))-.5;
  vec2 wind=vec2(.00014*sec+.006*jet*sin(.048*sec)+.003*curl,
                 .0017*sin(4.*wave+sec*.07)+.003*curl);
  vec2 high=vec2(.00036*sec-.003*jet*sin(.06*sec),-.002*curl);
  // Follow the same rotating cloud deck just inside the tangent point.
  // Only the local scattering varies. The bright crescent faces the Sun.
  if(b>.84){
    vec2 horizon=uvMap(normalize(frame*vec3(limb,.12)));
    float cloudBank=textureLod(cloud,horizon-wind,5.4).r;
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
  if(detail.x>0.)raw=mix(raw,textureGrad(globeMap,uv,dx,dy).rgb,detail.x);
  if(blend.x>0.)raw=mix(raw,textureGrad(asia,.5+km/4200.,gx/4200.,gy/4200.).rgb,blend.x);
  if(blend.y>0.)raw=mix(raw,textureGrad(basin,.5+km/960.,gx/960.,gy/960.).rgb,blend.y);
  vec2 localUV=.5+km/136.;
  if(blend.z>0.)raw=mix(raw,textureGrad(plain,localUV,gx/136.,gy/136.).rgb,blend.z);
  float ocean=smoothstep(.014,.048,raw.b-max(raw.r,raw.g));
  ocean*=1.-blend.z;
  float low=textureGrad(cloud,uv-wind,dx*.85,dy*.85).r;
  float veil=textureGrad(cloud,uv-high,dx,dy).r;
  float cover=smoothstep(.055,.88,low*.79+veil*.42+curl*.13);
  vec2 displaced=uvMap(normalize(g+.006*frame*L));
  float shaded=smoothstep(.08,.83,textureGrad(cloud,displaced-wind,dx,dy).r);
  float relief=clamp(cover-shaded,-.5,.5);
  cover*=1.-.94*descent;
  shaded*=1.-.97*descent;
  float shadow=1.-.52*shaded*smoothstep(0.,.25,ndl);
  vec3 dayLin=pow(raw,vec3(2.2));
  vec3 sun=vec3(1.,.935,.81)*2.45;
  vec3 diffuse=mix(dayLin*vec3(.485,.63,.87),vec3(.004,.032,.105),ocean)*max(ndl,0.);
  vec3 hv=normalize(L+vec3(0.,0.,1.));
  float nh=max(dot(N,hv),0.);
  float glint=ocean*smoothstep(0.,.15,ndl)*(2.25*pow(nh,260.)+.17*pow(nh,26.)+.034*pow(nh,6.));
  vec3 daylight=sun*shadow*(diffuse+glint*mix(1.,.68,approach));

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
  // VIIRS regional radiance, with road and settlement detail at city scale.
  vec3 litMap=vec3(0.);
  if(blend.x>0.)litMap=textureGrad(asiaNight,.5+km/4200.,gx/4200.,gy/4200.).rgb;
  if(blend.y>0.)litMap=mix(litMap,textureGrad(basinNight,.5+km/960.,gx/960.,gy/960.).rgb,blend.y);
  if(blend.z>0.)litMap=mix(litMap,textureGrad(plainNight,localUV,gx/136.,gy/136.).rgb,blend.z);
  night=mix(night,pow(litMap,vec3(2.2))*vec3(1.08,.91,.84),blend.x);
  float fog=0.;
  if(blend.z>0.){
    vec2 block=floor(km*2.6);
    float seed=hash12(block);
    float zone=vnoise(km*.24);
    float quiet=1.-smoothstep(1.1,4.8,abs(hour-3.+zone-.5));
    float level=.60+.085*sin(sec*(.13+zone*.28)+35.*zone)-.33*quiet;
    float switchOn=smoothstep(.12,.42,sin(54.*seed+sec*(.21+seed*.13)));
    level+=step(.935,seed)*(.58*switchOn-.35);
    vec2 airUV=km*vec2(.079,.14)-vec2(.036,-.012)*sec;
    fog=blend.z*smoothstep(.26,.86,.7*vnoise(airUV)+.3*vnoise(airUV*2.7+.02*sec));
    vec3 glow=textureLod(plainNight,localUV,5.).rgb;
    night*=mix(1.,level,blend.z)*(1.-.27*fog);
    night+=fog*(.19*glow*glow+vec3(.003,.005,.009));
  }
  float t=smoothstep(-.095,.20,ndl);
  vec3 color=mix(night,daylight,smoothstep(-.11,.16,ndl));
  float dawn=smoothstep(-.14,.12,ndl);
  float dusk=exp(-pow(abs(ndl+.012)*8.,2.));
  vec3 sunlit=daylight+dayLin*vec3(.18,.24,.36)*(.28+.72*descent);
  sunlit+=vec3(.006,.013,.027)*(.12+.88*descent);
  sunlit+=dayLin*vec3(1.85,.56,.078)*dusk;
  color=mix(color,night*(1.-smoothstep(-.09,.12,ndl))+sunlit*dawn+
            vec3(.014,.016,.036)*dusk,approach);
  vec3 ivory=mix(vec3(1.,.60,.36),vec3(1.),smoothstep(-.03,.3,ndl));
  vec3 cloudLight=mix(vec3(.002,.004,.009),ivory*sun*max(ndl,0.),t);

  cloudLight*=1.+.65*relief;
  color=mix(color,cloudLight,cover*mix(.4,.91,t)*(1.-.5*descent));
  color+=vec3(1.,.42,.13)*dusk*cover*(.105+.48*max(relief,0.));
  color+=fog*dawn*vec3(.05,.053,.056);
  if(ndl<0. && approach>0. && descent<1.){
    float dark=smoothstep(.02,.28,-ndl)*approach*(1.-descent);
    vec3 delta=g-storm;
    color+=dark*flash*vec3(.33,.48,.85)*exp(-dot(delta,delta)*590.)*smoothstep(.28,.72,cover);
    if(abs(g.z)>.82){
      float band=abs(g.z)-.92+.018*sin(5.*wave+.11*sec)+.018*curl;
      float curtain=vnoise(g.xy*83.+vec2(.19*sec,0.));
      float arcMask=smoothstep(.39,.77,vnoise(g.xy*5.+vec2(.025*sec,0.)));
      curtain*=arcMask*(.25+.75*smoothstep(-.3,.6,sin(.047*sec+g.y*4.)));
      color+=dark*vec3(.004,.055,.039)*exp(-band*band*3200.)*curtain*(.55+curl);
    }
  }
  float rim=1.-z;
  float haze=exp(-(1.-b)/(1.4*thickness))+.18*pow(rim,2.4);
  color+=blue*density*haze*(1.+.42*approach);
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
  const compact=mobile||renderer.capabilities.maxTextureSize<8192||navigator.connection?.saveData
  async function load(name,limit=mobile?2048:8192,repeat=true){
    const tex=await loader.loadAsync(name)
    if(repeat)tex.wrapS=T.RepeatWrapping
    limit=Math.min(renderer.capabilities.maxTextureSize,limit)
    if(tex.image.width>limit){
      const scaled=document.createElement('canvas')
      scaled.width=limit;scaled.height=Math.round(limit*tex.image.height/tex.image.width)
      scaled.getContext('2d').drawImage(tex.image,0,0,scaled.width,scaled.height)
      tex.image=scaled
    }
    return {value:tex}
  }
  const [land,lights,cloud]=await Promise.all(['day.webp','night.jpg','clouds.webp'].map(name=>load(name)))
  const frame=new T.Matrix3(),L=new T.Vector3()
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let nextStorm=performance.now()+6000,burst=-Infinity
  const u={hour:{value:0},storm:{value:new T.Vector3()},flash:{value:0},land,lights,cloud,drift:{value:0},frame:{value:frame},L:{value:L},side:{value:0},
    approach:{value:0},descent:{value:0},extent:{value:new T.Vector2()},detail:{value:new T.Vector4(0,0,0,0)}}
  const layers=[
    {at:.02,start:.17,end:.96,files:{globeMap:'globe'}},
    {at:.32,start:.85,end:1.27,files:{asia:'asia',asiaNight:'asia-night'}},
    {at:.83,start:1.29,end:1.62,files:{basin:'basin',basinNight:'basin-night'}},
    {at:1.01,start:1.54,end:1.91,files:{plain:'plain',plainNight:'plain-night'}}
  ]
  for(const layer of layers)for(const key in layer.files)u[key]={value:land.value}
  let refreshUntil=0
  function detail(z,ms,lens){
    lens.available=2
    layers.forEach((layer,i)=>{
      if(z>=layer.at&&!layer.pending){
        layer.pending=Promise.all(Object.entries(layer.files).map(async ([key,file])=>{
          const base=compact?'chengdu/compact/':'chengdu/'
          const tex=await load(base+file+'.webp',compact?4096:8192,i===0)
          u[key].value=tex.value
        })).then(()=>{
          layer.ready=performance.now()
          refreshUntil=layer.ready+550
        }).catch(error=>{
          console.error('地理影像加载失败',error)
          layer.failed=true
          refreshUntil=performance.now()+550
          if(i===3)lens.limit=1.55
        })
      }
      if(i>0&&!layer.ready&&!layer.failed)lens.available=Math.min(lens.available,i===1?1:layer.start+.07)
      if(layer.failed&&i===3)lens.available=Math.min(lens.available,lens.limit)
      const fade=layer.ready?ease((ms-layer.ready)/430):0
      u.detail.value.setComponent(i,fade*ease((z-layer.start)/(layer.end-layer.start)))
    })
  }
  const vertexShader='varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}'
  const material=new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader:fragment})
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  scene.add(quad)
  // The sphere is entirely inside a quad, so MSAA would only smooth the
  // quad's corners. Resolve each 2x2 block with one bilinear texture read.
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  const resolve=new T.ShaderMaterial({vertexShader,uniforms:{image:{value:target.texture}},
    fragmentShader:'varying vec2 v; uniform sampler2D image; void main(){gl_FragColor=texture2D(image,v);}'})
  const rad=Math.PI/180
  let oldW,oldH
  function draw(t,x,y,p,seconds,{lens,view,width,height,diameter,ms}){
    const {z}=lens
    detail(z,ms,lens)
    // Bound the framebuffer to the viewport, even at 100x magnification.
    const pixels=width*devicePixelRatio
    const far=z<.07
    const limit=mobile?1280:2048
    const scale=Math.min(devicePixelRatio,limit/Math.max(width,height))
    const side=Math.round(Math.min(mobile?384:800,Math.max(pixels,Math.min(384,pixels*1.45))))
    const closeSize=Math.round(Math.min(limit,.95*Math.min(innerWidth,innerHeight)*devicePixelRatio))
    const w=far?side:z<=1?closeSize:Math.round(width*scale)
    const h=z<=1?w:Math.round(height*scale)
    if(w!==oldW||h!==oldH){
      renderer.setSize(w,h,false)
      oldW=w;oldH=h
    }
    if(far)target.setSize(2*side,2*side)
    u.side.value=far?2*side:w
    u.extent.value.set(2*width/diameter,2*height/diameter)
    const lat=view.lat*rad,sp=Math.sin(lat),cp=Math.cos(lat),lon=view.lon*rad
    const sl=Math.sin(lon),cl=Math.cos(lon)
    frame.set(-sl,-sp*cl,cp*cl,cl,-sp*sl,cp*sl,0,cp,sp)
    L.set(x,y,-.204124).normalize()
    const approach=ease((z-.12)/.85)
    const solar=projectPoint(sunPosition(t,p),view)
    L.lerp(solar,approach).normalize()
    u.approach.value=approach
    u.descent.value=ease((z-1.01)/.48)
    u.drift.value=seconds
    u.hour.value=(t/3600000+8)%24
    if(!reduced&&ms>nextStorm&&z>.68&&z<1.32){
      nextStorm=ms+9000+Math.random()*23000
      burst=ms
      // Bias toward the visible nightside. The shader suppresses clear sky.
      let a,b
      for(let j=0;j<12;j++){
        a=(solar.lon+110+Math.random()*140)*rad
        b=(Math.random()-.5)*1.45
        if(projectPoint({lon:a/rad,lat:b/rad},view).z>.22)break
      }
      u.storm.value.set(Math.cos(a)*Math.cos(b),Math.sin(a)*Math.cos(b),Math.sin(b))
    }
    const age=ms-burst
    u.flash.value=Math.exp(-age/148)+.65*Math.exp(-Math.abs(age-285)/89)
    quad.material=material
    if(!far){
      renderer.render(scene,camera)
      return
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    quad.material=resolve
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
  }
  draw.loading=()=>performance.now()<refreshUntil
  return draw
}
