// Low-resolution orthographic fallback for WebViews without WebGL 2.
// Sample the same textures, camera basis and simulation clock as the GPU.
import {globeLight,city,ease,projectPoint,sunPosition} from './camera.mjs?v=helm1'
import {worldAt} from './world.mjs'

async function pixels(src,limit=1536){
  const image=new Image()
  image.src=src
  await image.decode()
  const buffer=document.createElement('canvas')
  const w=buffer.width=Math.min(limit,image.width)
  const h=buffer.height=Math.round(image.height*w/image.width)
  const c=buffer.getContext('2d')
  c.drawImage(image,0,0,w,h)
  const data=c.getImageData(0,0,w,h).data
  return {data,w,h,index:(u,v)=>4*(Math.min(w-1,Math.max(0,Math.floor(u*w)))+
    w*Math.min(h-1,Math.max(0,Math.floor(v*h))))}
}
// Repeat across the date line, clamp at the poles. Sampling between texels
// keeps small ruler reversals from snapping a magnified cloud a whole pixel.
export function cloudSample({data,w,h},u,v){
  const x=(u-Math.floor(u))*w-.5,y=Math.min(h-1,Math.max(0,v*h-.5))
  const xi=Math.floor(x),yi=Math.floor(y),fx=x-xi,fy=y-yi
  const a=4*(yi*w+(xi<0?w-1:xi)),b=4*(yi*w+(xi+1)%w)
  const stride=yi===h-1?0:4*w
  const top=data[a]+(data[b]-data[a])*fx
  const bottom=data[a+stride]+(data[b+stride]-data[a+stride])*fx
  return top+(bottom-top)*fy
}

export async function canvasEarth(canvas){
  const c=canvas.getContext('2d')
  const [land,night,cloud]=await Promise.all(['day.webp','night.jpg','clouds.webp'].map(f=>pixels(f)))
  const layers=[
    {name:'asia',km:4200,start:.85,end:1.27,limit:1},
    {name:'basin',km:960,start:1.29,end:1.62,limit:1.29},
    {name:'plain',km:136,start:1.54,end:1.91,limit:1.54}
  ]
  let refresh=0,settle=0,previousZ
  function draw(t,p,{view,lens,width,height,diameter,ms,orbitRay,wave}){
    const z=lens.z,L=globeLight(projectPoint(wave?.a.sun??sunPosition(t,p),view),orbitRay,z)
    const wind=(wave?.a.world??worldAt(t)).cloud*.00014
    const next=wave&&globeLight(projectPoint(wave.b.sun,view),orbitRay,z),origin=wave?.origin
    const nextWind=wave&&wave.b.world.cloud*.00014
    const [a,b,d,e,f,g,h,i,j]=view.frame
    lens.available=2
    for(const layer of layers){
      if((!lens.touring||z>1)&&z>layer.start-.62&&!layer.pending){
        layer.pending=Promise.all(['','-night'].map(s=>pixels('chengdu/compact/'+layer.name+s+'.webp',1024)))
          .then(([day,lights])=>{
            Object.assign(layer,{day,lights,ready:performance.now()})
            refresh=layer.ready+460
            lens.revision++
          }).catch(()=>{lens.limit=Math.min(lens.limit,layer.limit);lens.revision++})
      }
      if(!layer.ready||ms-layer.ready<300)lens.available=Math.min(lens.available,layer.limit)
      layer.alpha=layer.ready?ease((ms-layer.ready)/300)*ease((z-layer.start)/(layer.end-layer.start)):0
    }
    if(previousZ!==z){settle=ms+120;previousZ=z}
    const max=z<.3?200:ms<settle?368:600
    if(ms>=settle)settle=0
    const scale=Math.min(2,max/Math.max(width,height))
    const w=Math.max(1,Math.round(width*scale)),hh=Math.max(1,Math.round(height*scale))
    if(canvas.width!==w||canvas.height!==hh){canvas.width=w;canvas.height=hh}
    const img=c.createImageData(w,hh),out=img.data
    const cover=1-.97*ease((z-1.01)/.48)
    const detail=layers.filter(layer=>layer.alpha>0)
    for(let row=0,n=0;row<hh;row++){
      const y=(1-(2*row+1)/hh)*height/diameter
      for(let col=0;col<w;col++,n+=4){
        const x=((2*col+1)/w-1)*width/diameter,r2=x*x+y*y
        if(r2>1.18)continue
        const depth=Math.sqrt(Math.max(0,1-r2))
        let light=x*L.x+y*L.y+depth*L.z,k=0,crest=0
        if(wave){
          const dot=(x*origin.x+y*origin.y+depth*origin.z)/Math.max(1,Math.sqrt(r2))
          const chord=Math.sqrt(Math.max(0,2-2*dot)),d=wave.radius-chord
          k=ease((d+.23)/.46)
          light+=k*(x*next.x+y*next.y+depth*next.z-light)
          crest=wave.glow*ease(depth/.27)*(61*(1-ease(Math.abs(d)/.018))+29*(1-ease(Math.abs(d)/.14))
            +158*(1-ease((chord-.009)/.023))+41*(1-ease(chord/.095)))
        }
        const rim=Math.exp(-Math.abs(1-r2)*22)*(.12+.88*ease((light+.32)/.85))
        if(r2>1){
          out[n]=74;out[n+1]=154;out[n+2]=255;out[n+3]=210*rim*(1-ease((r2-1.09)/.09))
          continue
        }
        const u=.5+Math.atan2(b*x+f*y+i*depth,a*x+e*y+h*depth)/(2*Math.PI)
        const v=.5-Math.asin(Math.max(-1,Math.min(1,d*x+g*y+j*depth)))/Math.PI
        const di=land.index(u,v),ni=night.index(u,v)
        let red=land.data[di],green=land.data[di+1],blue=land.data[di+2]
        let lights=Math.max(0,night.data[ni]-12)*1.55
        if(detail.length){
          const dx=(u-.5-city.lon/360)*34470,dy=(v-.5+city.lat/180)*20016
          const span=Math.max(Math.abs(dx),Math.abs(dy))
          for(const layer of detail){
            const alpha=layer.alpha*(1-ease((span/layer.km-.41)/.085))
            if(!alpha)continue
            const U=.5+dx/layer.km,V=.5+dy/layer.km
            const idx=layer.day.index(U,V),rgb=layer.day.data
            red+=(rgb[idx]-red)*alpha;green+=(rgb[idx+1]-green)*alpha;blue+=(rgb[idx+2]-blue)*alpha
            lights+=(layer.lights.data[layer.lights.index(U,V)]-lights)*alpha
          }
        }
        const day=ease((light+.095)/.24)
        const shine=day*(.46+.8*Math.sqrt(Math.max(0,light)))
        let mist=k===1?0:cloudSample(cloud,u-wind,v)
        if(k>0)mist+=k*(cloudSample(cloud,u-nextWind,v)-mist)
        mist*=cover/255
        const clouds=mist*(21+201*shine)
        const glow=(1-day)*lights*(1-.5*mist)
        const sun=shine*(1-.72*mist)
        out[n]=3+red*(sun+.045)+glow+clouds+rim*48+crest*.36
        out[n+1]=9+green*(sun+.07)+.68*glow+clouds+rim*105+crest*.8
        out[n+2]=18+blue*(sun+.12)+.31*glow+clouds+rim*172+crest
        out[n+3]=255
      }
    }
    c.putImageData(img,0,0)
  }
  draw.loading=()=>settle>0||performance.now()<refresh
  draw.cpu=true
  return draw
}
