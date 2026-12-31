// WebGL2 port of DSH's Earth look-dev model: analytically projected sphere,
// NASA Blue/Black Marble and independent Solar System Scope cloud texture.
// Day/night blending and view-angle haze follow the Three.js Earth example.
import {worldAt,lightning} from './world.mjs'
import * as T from './three.module.min.js'
import {globeLight,city,ease,sunPosition,projectPoint} from './camera.mjs?v=aim1'
const fragment=`
varying vec2 v;
uniform sampler2D land,lights,cloud;
uniform sampler2D globeMap,asia,asiaNight,basin,basinNight,plain,plainNight;
uniform vec4 detail;
uniform vec2 extent;
uniform float approach,descent,streetExposure;
uniform mat3 frame;
uniform float drift,side,hour,flash,localPhase,still;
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
  c=clamp(c,vec3(0.),vec3(24.));
  return pow(max(vec3(0.),1.-exp(-c*1.12)),vec3(.45455));
}
uniform vec3 nextLight,origin;
uniform vec4 passage; // next drift, next hour, chord radius, luminous edge
vec4 expose(vec3 N,vec3 g,vec2 uv,vec2 dx,vec2 dy,float b,float edge,vec3 L,float drift,float hour){
  float z=N.z;
  vec2 q=N.xy;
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
  // Keep eddies slower than the prevailing flow even when a gesture
  // crosses many hours. The mean current follows the selected date.
  float weatherTime=.18*sec;
  float wave=6.2831853*uv.x;
  float jet=sin(10.*uv.y+1.8);
  float curl=vnoise(vec2(g.x+g.z,g.y-g.z)*14.+vec2(weatherTime*.022,0.))-.5;
  vec2 wind=vec2(.00014*sec+.006*jet*sin(.048*weatherTime)+.003*curl,
                 .0017*sin(4.*wave+weatherTime*.07)+.003*curl);
  vec2 eddy=vec2(g.x-g.z,g.y+g.z)*8.;
  float spin=6.28*vnoise(eddy+weatherTime*.009)+.053*weatherTime;
  vec2 twist=vec2(cos(spin),sin(spin))*(.0016+.002*curl);
  wind+=twist;
  vec2 high=vec2(.00036*sec-.003*jet*sin(.06*weatherTime),-.002*curl)-twist*1.6;
  float growth=vnoise(eddy*2.8+vec2(-.018,.027)*weatherTime);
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
    if(aa<=0.)return air;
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
  float cover=smoothstep(.055,.88,low*(.64+.35*growth)+veil*.41+curl*.14);
  vec2 displaced=uvMap(normalize(g+.006*frame*L));
  float shaded=smoothstep(.08,.86,textureGrad(cloud,displaced-wind,dx,dy).r*(.64+.35*growth)
                      +.41*textureGrad(cloud,displaced-high,dx,dy).r);
  float relief=clamp(cover-shaded,-.5,.5);
  cover*=1.-.94*descent;
  shaded*=1.-.97*descent;
  float shadow=1.-.52*shaded*smoothstep(0.,.25,ndl);
  vec3 dayLin=pow(raw,vec3(2.2));
  vec3 sun=vec3(1.,.935,.81)*2.45;
  vec3 diffuse=mix(dayLin*vec3(.485,.63,.87),vec3(.004,.032,.105),ocean)*max(ndl,0.);
  vec3 halfV=L+vec3(0.,0.,1.);
  vec3 hv=halfV/max(length(halfV),.00001);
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
    // Positive radiance at all hours, no hard-edged square on/off mask.
    float zone=vnoise(km*.18);
    float household=vnoise(km*3.6+zone);
    float clockHour=mod(hour+1.8*(zone-.5)+24.,24.);
    float quiet=smoothstep(0.,2.6,clockHour)*(1.-smoothstep(4.5,7.7,clockHour));
    float late=smoothstep(21.,24.,clockHour)+(1.-smoothstep(0.,2.6,clockHour));
    float roads=smoothstep(.55,.94,litMap.r);
    float flicker=sin(6.2831853*(localPhase*3.+zone)+household*8.);
    float windows=smoothstep(.48,.82,household+.12*still*flicker);
    float level=.45+.37*zone+.24*windows-.19*late-.39*quiet;
    level=mix(max(.095,level),.88-.26*quiet,roads*.57);
    vec2 fogSpeed=vec2(.034,-.016);
    vec2 airUV=km*vec2(.071,.111)-fogSpeed*sec;
    float morning=1.-smoothstep(0.,3.6,abs(hour-6.5));
    vec2 lightDir=L.xy/max(.18,length(L.xy));
    float fogBase=vnoise(airUV);
    float fogLight=vnoise(airUV+lightDir*.16);
    fog=blend.z*smoothstep(.23,.89,.69*fogBase+.31*vnoise(airUV*2.7+.019*sec))*(.69+.59*morning);
    vec3 glow=textureLod(plainNight,localUV,4.).rgb;
    night*=mix(1.,level,blend.z)*(1.-.23*fog);
    night+=fog*(.17*glow*glow+vec3(.003,.005,.009));
    // Let the camera adjust to individual streetlights before the
    // high-resolution city takes over from the bright VIIRS mosaic.
    night=mix(night,night*vec3(.112,.147,.26)+vec3(.001,.003,.009),streetExposure);
    // Cloud shadows displaced towards the sun, with a longer offset near dusk.
    float occlusion=vnoise(airUV+lightDir*.25/max(.25,ndl));
    daylight*=1.-.28*blend.z*smoothstep(.38,.88,occlusion);
    daylight*=mix(vec3(1.),vec3(1.15,.94,.73),blend.z*(1.-smoothstep(.02,.43,ndl)));
    fog*=.86+.26*fogLight;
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
    if(flash>.0001)color+=dark*flash*vec3(.33,.48,.85)*exp(-min(dot(delta,delta)*590.,32.))*smoothstep(.28,.72,cover);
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
  return mix(air,vec4(encode(color),1.),aa);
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
  // The chord is measured on the sphere, so the wave follows coastlines
  // around the limb. Only the soft edge needs both weather samples.
  float chord=distance(normalize(N),origin);
  float d=passage.z-chord;
  float k=smoothstep(-.23,.23,d);
  vec4 ink=vec4(0.);
  if(k<1.)ink=expose(N,g,uv,dx,dy,b,edge,L,drift,hour);
  if(k>0.)ink=mix(ink,expose(N,g,uv,dx,dy,b,edge,nextLight,passage.x,passage.y),k);
  float crest=.24*(1.-smoothstep(.0,.018,abs(d)))+.115*(1.-smoothstep(.0,.14,abs(d)));
  crest+=.62*(1.-smoothstep(.009,.032,chord))+.16*(1.-smoothstep(.0,.095,chord));
  ink.rgb+=vec3(.36,.8,1.)*passage.w*crest*ink.a*smoothstep(0.,.27,z);
  gl_FragColor=ink;
}`

export async function globe(canvas,lost){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false})
  canvas.addEventListener('webglcontextlost',lost)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2)
  camera.position.z=1
  const loader=new T.TextureLoader()
  const mobile=matchMedia('(pointer:coarse)').matches
  const gl=renderer.getContext()
  const info=gl.getExtension('WEBGL_debug_renderer_info')
  const software=!!info&&/SwiftShader|llvmpipe|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const compact=mobile||software||renderer.capabilities.maxTextureSize<8192||navigator.connection?.saveData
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

  const u={nextLight:{value:new T.Vector3()},origin:{value:new T.Vector3()},
    passage:{value:new T.Vector4()},localPhase:{value:0},still:{value:1},hour:{value:0},storm:{value:new T.Vector3()},flash:{value:0},land,lights,cloud,drift:{value:0},frame:{value:frame},L:{value:L},side:{value:0},
    streetExposure:{value:0},approach:{value:0},descent:{value:0},extent:{value:new T.Vector2()},detail:{value:new T.Vector4(0,0,0,0)}}
  const layers=[
    {at:.02,start:.17,end:.96,files:{globeMap:'globe'}},
    {at:.32,start:.85,end:1.27,files:{asia:'asia',asiaNight:'asia-night'}},
    {at:.83,start:1.29,end:1.62,files:{basin:'basin',basinNight:'basin-night'}},
    {at:.98,start:1.54,end:1.91,files:{plain:'plain',plainNight:'plain-night'}}
  ]
  for(const layer of layers)for(const key in layer.files)u[key]={value:land.value}
  let refreshUntil=0
  function detail(z,ms,lens){
    lens.available=2
    layers.forEach((layer,i)=>{
      if(z>=layer.at&&(!lens.touring||i===0||z>1)&&!layer.pending){
        const base=compact?'chengdu/compact/':'chengdu/'
        layer.pending=Promise.all(Object.entries(layer.files).map(async ([key,file])=>{
          const {value}=await load(base+file+'.webp',compact?4096:8192,i===0)
          renderer.initTexture(value)
          return [key,value]
        })).then(textures=>{
          // Commit night and day as a pair, only after both GPU uploads.
          for(const [key,value] of textures)u[key].value=value
          layer.ready=performance.now()
          refreshUntil=layer.ready+600
          lens.revision++
        }).catch(error=>{
          console.warn('保留上一层影像',error)
          layer.failed=true
          if(i>0)lens.limit=Math.min(lens.limit,[2,1,1.29,1.55][i])
          lens.revision++
        })
      }
      // Wait before entering a new footprint, including a slow first frame.
      if(i>0&&(!layer.ready||ms-layer.ready<430))
        lens.available=Math.min(lens.available,[2,1,1.29,1.54][i])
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
  let oldW,oldH,loadingCity,blocks
  function draw(t,p,{lens,view,width,height,diameter,ms,orbitRay,wave}){
    const {z}=lens
    detail(z,ms,lens)
    // Chengdu's blocks belong only to an explicit city descent, never to a
    // plain zoom over another spot of the globe.
    if(z>1.01&&lens.cityAim&&!loadingCity){
      loadingCity=import('./blocks.mjs?v=cd1').then(m=>m.cityBlocks(renderer,compact,load))
        .then(city=>{
          blocks=city
          lens.roads=city.roads
          lens.blocksReady=performance.now()
          refreshUntil=lens.blocksReady+1700
          lens.revision++
        }).catch(e=>console.warn('保留成都平原视角',e))
    }
    // Bound the framebuffer to the viewport, even at 100x magnification.
    const pixels=width*devicePixelRatio
    const far=z<.07
    const limit=software?(z>1?680:480):mobile?1120:1920
    const scale=Math.min(devicePixelRatio,limit/Math.max(width,height))
    const side=Math.round(Math.min(software?164:mobile?320:800,Math.max(pixels,Math.min(384,pixels*1.45))))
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
    frame.fromArray(view.frame)
    const approach=ease((z-.12)/.85)
    const sunGeo=wave?.a.sun??sunPosition(t,p)
    if(wave){
      u.nextLight.value.copy(globeLight(projectPoint(wave.b.sun,view),orbitRay,z))
      u.origin.value.copy(wave.origin)
      u.passage.value.set(wave.b.world.cloud,wave.b.world.hour,wave.radius,wave.glow)
    }else u.passage.value.set(0,0,-1,0)
    L.copy(globeLight(projectPoint(sunGeo,view),orbitRay,z))
    u.approach.value=approach
    u.descent.value=ease((z-1.01)/.48)
    u.streetExposure.value=lens.district?ease((94000-lens.district.span)/76000):0
    const world=wave?.a.world??worldAt(t)
    const still=reduced?0:(lens.still??1)
    u.still.value=still
    u.localPhase.value=(world.seconds%90)/90
    u.drift.value=world.cloud
    u.hour.value=world.hour
    const event=lightning(world.seconds,sunGeo.lon)
    u.storm.value.set(event.x,event.y,event.z)
    u.flash.value=wave?0:event.flash*still
    quad.material=material
    if(!far){
      const f=lens.district
      // At full descent the entire frustum is inside the local mosaic.
      if(!blocks||!f||f.span>9700)renderer.render(scene,camera)
      if(blocks&&f?.blend>0)blocks.draw(f,width,height,L,world)
      return
    }
    renderer.setRenderTarget(target)
    renderer.render(scene,camera)
    quad.material=resolve
    renderer.setRenderTarget(null)
    renderer.render(scene,camera)
  }
  draw.software=software
  draw.loading=()=>performance.now()<refreshUntil
  return draw
}
