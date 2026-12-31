import * as T from '../three.module.min.js'
import {tr} from '../language.mjs?v=camp1'
import {ease} from '../camera.mjs'
import {gate} from './actions.mjs?v=light1'
import {metal,add,mesh,block,mount} from './props.mjs'
import {softSpot} from './light.mjs'

// Books and keys use one draw call per batch, including in the shadow pass.
function batch(scene,count,material,describe){
 const objects=new T.InstancedMesh(new T.BoxGeometry(),material,count)
 const matrix=new T.Matrix4()
 for(let i=0;i<count;i++){
   const [x,y,z,w,h,d,color]=describe(i)
   objects.setMatrixAt(i,matrix.makeScale(w,h,d).setPosition(x,y,z))
   if(color!==undefined)objects.setColorAt(i,new T.Color(color))
 }
 objects.castShadow=objects.receiveShadow=true
 scene.add(objects)
}
function canvasMap(w,h){
 const c=document.createElement('canvas')
 c.width=w;c.height=h
 const texture=new T.CanvasTexture(c)
 texture.colorSpace=T.SRGBColorSpace
 return [texture,c.getContext('2d')]
}
export function walnut(){
 const [map,ctx]=canvasMap(512,256)
 ctx.fillStyle='#583d2a';ctx.fillRect(0,0,512,256)
 for(let i=0;i<820;i++){
   ctx.strokeStyle=i%3?'#efbc7914':'#20121533'
   ctx.lineWidth=.35+i%5*.14
   ctx.beginPath()
   for(let x=0;x<=512;x+=8)ctx.lineTo(x,i*.32+1.3*Math.sin(i*.024+x*.021)+.35*Math.sin(x*.13+i))
   ctx.stroke()
 }
 return new T.MeshStandardMaterial({map,roughness:.54})
}
export function room(scene,id,board){
 const y=board?-1.68:0,day=id==='summer'||id==='eliza',wall=metal(day?0x3f4543:0x1a2938)
 const oak=walnut()
 block(scene,[24,.13,22],oak,0,y-.08,0)
 for(const x of [-6,6])block(scene,[.12,10,22],wall,x,y+4,0)
 block(scene,[14,10,.12],wall,0,y+4,-4.6)
 const window=new T.MeshStandardMaterial({color:day?0xd9b981:0x36557d,emissive:day?0xffd399:0x294770,emissiveIntensity:day?.72:.35})
 for(let i=0;i<4;i++){
   const x=-4.55+i*.72
   block(scene,[.67,3.4,.06],window,x,2.8,-4.48)
   for(let j=0;j<3;j++)block(scene,[.72,.036,.08],wall,x,1.94+j*.86,-4.42)
 }
 batch(scene,4,oak,i=>[2.1,.63+.7*i,-4.2,4.6,.065,.6])
 batch(scene,120,metal(0xffffff),index=>{
   const i=index%30,j=Math.floor(index/30)
   const h=.3+.23*Math.abs(Math.sin(i*18+j))
   return [i*.15,.67+.7*j+h/2,-4.22,.132,h,.31,[0x533930,0x415059,0x937047,0x304446][(i*3+j)%4]]
 })
 if(!board){
   block(scene,[4,.16,1.95],oak,0,1.31,.10)
   for(const x of [-1.7,1.7])for(const z of [-.65,.83])block(scene,[.13,1.4,.13],oak,x,.65,z)
 }
}

function terminal(scene){
 const body=metal(0xb5a997),ink=metal(0x292f38)
 block(scene,[1.91,.23,1.04],body,.17,1.515,.21)
 block(scene,[1.80,.25,.4],ink,.17,1.67,-.12)
 for(const x of [-.67,1.01])block(scene,[.13,.5,.42],body,x,1.74,-.11)
 batch(scene,56,metal(0xffffff),index=>{
   const row=Math.floor(index/14),i=index%14
   return [i*.105-.54+row*.01,1.645,.31+.094*row,.086,.066,.074,i===13?0x824637:0x292f38]
 })
}
function laptop(scene){
 const body=metal(0x647282,.72,.34),ink=metal(0x121b24)
 block(scene,[1.98,.068,1.24],body,.2,1.43,.27)
 block(scene,[1.89,1.13,.069],ink,.2,2.01,-.31).rotation.x=-.12
 batch(scene,75,ink,i=>[i%15*.114-.6,1.47,-.1+.108*Math.floor(i/15),.098,.02,.09])
 block(scene,[.66,.007,.34],body,.2,1.47,.65)
}
export async function office({scene,load,item:{id}}){
 const summer=id==='summer',paper=id==='eliza',chips=id==='alex',chat=id==='chat'
 const [light,prop]=await Promise.all([load('lamp'),summer?load('notebook'):chips?load('chip'):null])
 const lamp=mount(scene,light,1.32,-1.38,1.4,.22)
 lamp.rotation.y=Math.PI+.6
 const bulb=add(scene,new T.PointLight(0xffbb70,2.6,3.9),-.96,2.36,.56)

 const leds=[]
 let x=.2,y=2.02,z=-.265,w=1.78,angle=-.12
 if(summer){
   add(scene,new T.PointLight(0xffe9c0,6.2,5.8),-.19,3.24,.82)
   mount(scene,prop,1.25,.1,1.4,.24)
   x=.24;y=2.24;z=-1.09;w=2.62;angle=0
   block(scene,[2.82,1.59,.1],walnut(),x,y,z-.056)
   block(scene,[2.8,.05,.2],metal(0x916344),x,1.47,z)
   block(scene,[.19,.025,.03],metal(0xc9c9aa),.99,1.51,z+.05)
 }else if(paper){
   terminal(scene)
   x=.17;y=2.11;z=-.082;w=1.38;angle=-.24
 }else if(chips){
   const board=prop
   for(const [i,cx] of [-.46,.82].entries()){
     mount(scene,i?board.clone():board,1.19,cx,1.407,.33)
     block(scene,[.57,.124,.56],metal(0x273946,.64),cx,1.54,.32)
     batch(scene,14,metal(0x85939c,.7,.4),j=>[cx-.25+j*.038,1.628,.32,.021,.076,.53])
     const led=metal(0x0c4569)
     leds.push(led)
     block(scene,[.36,.02,.034],led,cx,1.61,.611)
   }
   x=.18;y=2.01;z=-.446;w=1.32;angle=-.18
   block(scene,[1.41,.81,.075],metal(0x212730),x,y,z-.046).rotation.x=angle
 }else laptop(scene)
 const [texture,ctx]=canvasMap(960,510)
 const face=summer||paper?new T.MeshStandardMaterial({map:texture,roughness:.91}):new T.MeshBasicMaterial({map:texture,toneMapped:false})
 const screen=mesh(scene,new T.PlaneGeometry(w,w*510/960),face,x,y,z)
 screen.rotation.x=angle
 screen.castShadow=false
 softSpot(scene,.18,1.395,.26,2.16).scale.y=1.24
 if(!summer&&!paper)add(scene,new T.PointLight(0x64caff,.48,1.52),.25,1.92,.17)
 let input=0,last=''
 function render(p){
   const k=ease((p-gate)/.52)
   const key=input+'|'+Math.round(k*10000)
   if(key===last)return
   last=key
   if(chips)leds.forEach((led,i)=>led.emissive.set((i?k>0:input||k)?0x43dcff:0x000000))
   const lines={
     summer:['DARTMOUTH    /    1956','Artificial','Intelligence'],
     eliza:['MIT   ·   ELIZA    /    1966','I feel '+(input?'happy':'lonely')+'.','Why do you feel '+(input?'happy':'lonely')+'?'],
     alex:['IMAGE NET    /    2012','GPU 01   +   GPU 02','TRAINING '+Math.floor(k*100)+'%'],
     attention:['ATTENTION    /    2017','MOON      ROSE      IT',''],
     chat:['CHAT    /    2022','> '+(input||'…'),tr('你好。','Hello.')]
   }[id]
   ctx.fillStyle=summer?'#1e4136':paper?'#efdfbd':'#081c2c'
   ctx.fillRect(0,0,960,510)
   if(paper||summer){
     for(let i=0;i<8600;i++){
       ctx.fillStyle=i%2?'#fffdea14':'#0000000b'
       ctx.fillRect(i*127.37%960,i*97.19%510,2,1)
     }
   }
   ctx.textAlign='center'
   ctx.fillStyle=paper?'#5b4227':'#92c2cd'
   ctx.font='38px monospace';ctx.fillText(lines[0],480,86)
   ctx.fillStyle=paper?'#201a18':'#ffeac7'
   if(summer&&k===0){
     ctx.strokeStyle='#a0b8a9';ctx.lineWidth=2
     ctx.beginPath();ctx.moveTo(192,167);ctx.lineTo(192,250);ctx.stroke()
   }
   ctx.font=summer?'italic 98px Georgia,serif':'bold 63px monospace'
   const reveal=(s,f)=>Array.from(s).slice(0,Math.ceil(f*Array.from(s).length)).join('')
   if(chat&&String(input).length>22){
     const chars=Array.from(lines[1])
     ctx.fillText(chars.slice(0,26).join(''),480,194,870)
     ctx.fillText(chars.slice(26).join(''),480,269,870)
   }else ctx.fillText(reveal(lines[1],summer?2*k:1),480,239,870)
   if(id==='attention'){
     const end=Math.max(input,k)
     if(end){
       ctx.strokeStyle='#89d6ff';ctx.lineWidth=8
       ctx.beginPath()
       for(let i=0;i<=48;i++){
         const t=end*i/48
         ctx.lineTo(854-665*t,266+588*t*(1-t))
       }
       if(end>.96){ctx.lineTo(209,319);ctx.moveTo(189,266);ctx.lineTo(242,284)}
       ctx.stroke()
     }
   }else ctx.fillText(reveal(lines[2],summer?Math.max(0,k*2-1):k),480,392,881)
   if(paper)screen.position.y=y+.08*k
   if(chips){
     for(const i of [0,1]){
       ctx.fillStyle=(i?k>0:input||k)?'#63e4ff':'#34465a'
       ctx.fillRect(151+421*i,270,217,8)
     }
   }
   bulb.intensity=chat?.92:2.2+k*.34
   texture.needsUpdate=true
 }
 render.change=x=>input=x
 return render
}
