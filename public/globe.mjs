// WebGL2 port of DSH's Earth look-dev model: analytically projected sphere,
// NASA Blue/Black Marble and independent Solar System Scope cloud texture.
// Day/night blending and view-angle haze follow the Three.js Earth example.
import {worldAt,lightning} from './world.mjs'
import * as T from './three.module.min.js'
import {globeLight,ease,sunPosition,projectPoint} from './camera.mjs?v=aim1'
import {fragment,earthUniforms} from './rendering/earth.mjs'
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
  const u=earthUniforms(land,lights,cloud)
  const frame=u.frame.value,L=u.L.value
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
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
