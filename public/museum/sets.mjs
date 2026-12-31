import * as T from '../three.module.min.js'
import {tr} from '../language.mjs?v=camp1'
import {ease} from '../camera.mjs'
import {gate} from './actions.mjs?v=light1'
import {move,scores,position} from './scores.mjs'

import {pi,metal,add,mesh,ball,block,disc,mount} from './props.mjs'
import {softSpot} from './light.mjs'
import {office,room,walnut} from './study.mjs?v=order1'
import {articulate} from './webb.mjs'

// Idle views are at the event site. No floating base or detachable display plinth.
function setting(scene,id){
 const isBoard=['go','chess'].includes(id)
 if(isBoard||['summer','attention','chat','eliza','alex'].includes(id)){
   room(scene,id,isBoard)
   if(isBoard){
     const surface=id==='go'?walnut():metal(0x17473e,.03,.52)
     block(scene,[8,.26,5.6],surface,0,-.39,0)
     softSpot(scene,0,-.252,0,6.1)
     add(scene,new T.PointLight(0xffdda9,3.5,5.5),-1.7,2.8,.6)
     for(const x of [-2.79,2.79]){
       if(id==='go'){
         const bowl=metal(0x361906,.16,.48)
         const shell=ball(scene,.45,bowl,x,.01,x*.48)
         shell.scale.y=.68
         disc(scene,.37,.072,bowl,x,.25,x*.48)
         const stones=metal(x>0?0x151619:0xf5f2e5)
         for(let i=0;i<12;i++){
           const a=i*2.4,r=Math.sqrt(i)*.088
           ball(scene,.093,stones,x+Math.cos(a)*r,.31+.03*Math.cos(a),x*.48+Math.sin(a)*r).scale.y=.6
         }
       }
       const seat=metal(0x272226)
       block(scene,[1.7,.27,1.4],seat,0,-.9,Math.sign(x)*3.51)
       block(scene,[1.7,2.03,.18],seat,0,.01,Math.sign(x)*4.08)
     }
   }
   scene.fog=new T.FogExp2(0x091323,.026)
 }else if(id==='vostok'){
   const ground=metal(0x554d44,0,.97)
   block(scene,[90,.3,90],ground,0,-.17,0)
   block(scene,[4,.04,5],metal(0x57585c),0,-.01,0)
   const rail=metal(0x534a43)
   for(const x of [-1.5,1.5]){
     for(const delta of [-.07,.07])block(scene,[.028,.025,35],rail,x+delta,.03,0)
   }
   scene.fog=new T.FogExp2(0x9b8780,.036)
   for(let i=0;i<46;i++){
     const t=2*pi*i/46
     const hill=mesh(scene,new T.IcosahedronGeometry(1,1),ground,18*Math.cos(t),-.28,18*Math.sin(t))
     hill.scale.set(5,.94+.96*Math.sin(t*9)**2,4)
   }
   softSpot(scene,0,.024,0,5)
 }else if(id==='apollo'||id==='rise'){
   const ground=metal(0x494847,0,.98)
   block(scene,[86,.4,86],ground,0,-.88,0)
   const ridges=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),ground,124)
   const hill=new T.Object3D()
   for(let i=0;i<ridges.count;i++){
     const a=i*2.39996,r=5.05+(i*7.111%20)
     hill.position.set(Math.cos(a)*r,-.075,Math.sin(a)*r)
     hill.scale.set(r*.19,r*.019*(1+.74*Math.cos(i*7)),r*.14)
     hill.rotation.y=a
     hill.updateMatrix()
     ridges.setMatrixAt(i,hill.matrix)
   }
   ridges.castShadow=ridges.receiveShadow=true
   scene.add(ridges)
 }
}
function ground(scene){
 let seed=143
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 // A continuous top skin over a rough basalt edge, with shallow impact bowls.
 const skin=new T.BufferGeometry()
 const points=[0,.014,0],faces=[],colors=[.09,.085,.083]
 for(let i=1;i<=94;i++)for(let j=0;j<120;j++){
   const angle=j/120*pi*2,r=i<=64?2.6*i/64:2.6*1.085**(i-64),x=r*Math.cos(angle),z=r*Math.sin(angle)
   const f=1+.006*Math.cos(x*7+z*4)+.008*Math.sin(z*5-x*3)
   let h=.013+random()*.015+Math.max(0,r-2.5)*.022*Math.sin(x*2+z)
   for(const [cx,cz,r] of [[1.64,-.75,.48],[-1.5,1.13,.33],[.03,2.11,.16],[1.72,.53,.16],[-.2,-1.85,.5]]){
     const d=Math.hypot(cx-x,cz-z)/r
     h+=r*(.16*Math.exp(-((d-1)**2)*15)-.19*Math.max(0,1-d*d))
   }
   const k=points.length/3,next=1+(i-1)*120+(j+1)%120
   points.push(x*f,h,z*f)
   const c=.073+random()*.05+h*.062
   colors.push(c,c*.97,c*.93)
   if(i===1)faces.push(0,next,k)
   else faces.push(k-120,next,k,k-120,next-120,next)
 }
 skin.setIndex(faces)
 skin.setAttribute('position',new T.Float32BufferAttribute(points,3))
 skin.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 skin.deleteAttribute('uv')
 skin.deleteAttribute('normal')
 skin.computeVertexNormals()
 mesh(scene,skin,new T.MeshStandardMaterial({vertexColors:true,roughness:.97,flatShading:false}))
 const pebble=new T.IcosahedronGeometry(1,0),rock=metal(0x716e67)
 const field=new T.InstancedMesh(pebble,rock,320),dummy=new T.Object3D()
 for(let i=0;i<320;i++){
   const r=Math.sqrt(random())*3.08,a=random()*pi*2
   dummy.position.set(r*Math.cos(a),.018,r*Math.sin(a))
   const s=.008+.09*random()**5
   dummy.scale.set(s*1.65,s,s*1.1)
   dummy.rotation.set(random(),random()*5,random())
   dummy.updateMatrix();field.setMatrixAt(i,dummy.matrix)
 }
 field.castShadow=field.receiveShadow=true;scene.add(field)
}
// Lower the NASA spacesuit's outstretched arms about the shoulders.
function poseSuit(suit){
 suit.traverse(obj=>{
   if(!obj.isMesh)return
   const geo=obj.geometry,a=geo.attributes.position
   const points=new Float32Array(a.count*3)
   for(let i=0;i<a.count;i++){
     let x=a.getX(i),y=a.getY(i),z=a.getZ(i)
     const d=Math.abs(x)-.285
     if(d>0){
       const ang=-1.03*ease(d/.18),dy=y-.35
       x=Math.sign(x)*(.285+d*Math.cos(ang)-dy*Math.sin(ang))
       y=.35+d*Math.sin(ang)+dy*Math.cos(ang)
     }
     points.set([x,y,z],3*i)
   }
   geo.setAttribute('position',new T.BufferAttribute(points,3))
   geo.deleteAttribute('normal')
   geo.computeVertexNormals()
 })
}
async function landing({load,scene,spot}){
 const [root,suit]=await Promise.all([load('eagle'),load('suit')])
 ground(scene)
 const eagle=mount(scene,root,3.06,-.47,.04,-.36)
 eagle.rotation.y=.45
 poseSuit(suit)
 const walker=mount(scene,suit,.78,.35,.04,1.13)
 walker.rotation.y=1.1
 const crew=walker.clone()
 scene.add(crew)
 crew.position.set(.19,.05,1.11)
 crew.rotation.y=-.32
 const shade=softSpot(scene,-.47,.037,-.36,2.55)
 const contact=softSpot(scene,0,.039,0,.39)
 const print=add(scene,new T.Group(),.53,.042,1.23)
 const tread=metal(0x201e1c,0,.94)
 const sole=softSpot(print,.083,.001,0,.29)
 sole.scale.y=.154
 for(let i=0;i<9;i++){
   const width=i===0||i===8?.069:i===3?.076:.096
   block(print,[.012,.005,width],tread,i*.021,.002,0)
 }
 spot(eagle,[0,1.73,.5],tr('鹰号登月舱','Eagle'),0)
 spot(walker,[0,.69,0],tr('宇航员','Astronaut'),1)
 spot(print,[.07,.06,0],tr('月面靴印','Bootprint'),2)
 let slide=0
 function render(p){
   const approach=ease(p/gate),step=Math.max(slide,ease((p-gate)/.12))
   eagle.position.y=.036+1.6*(1-approach)
   walker.visible=approach>.8
   const stride=ease((p-.44)/.32)
   walker.position.set(.19+.38*step+.92*stride,.042+(1-step)*.23+.08*Math.abs(Math.sin(stride*pi*3)),1.07+.13*step-.35*stride)
   walker.rotation.z=-.08*Math.sin(stride*pi*3)
   crew.visible=p>.84
   crew.position.y=.046+.27*(1-ease((p-.84)/.12))
   print.visible=step>.87
   shade.material.opacity=.65*approach
   contact.position.set(walker.position.x,.039,walker.position.z)
   contact.material.opacity=.78*step
 }
 render.change=n=>slide=n
 return render
}
function goScene({scene,caption}){
 const wood=walnut(),ink=metal(0x21190f)
 wood.color.setRGB(5.4,4.65,3.22)
 block(scene,[3.99,.24,3.99],wood,0,-.12,0)
 block(scene,[3.99,.02,3.99],wood,0,.002,0)
 for(let i=-9;i<=9;i++){
   block(scene,[3.6,.005,.009],ink,0,.016,i/5)
   block(scene,[.009,.005,3.6],ink,i/5,.016,0)
 }
 for(const x of [-6,0,6])for(const z of [-6,0,6])disc(scene,.023,.006,ink,x/5,.017,z/5)
 const black=metal(0x13161d,.25,.26),white=metal(0xfff5de,.08,.32)
 const ring=mesh(scene,new T.TorusGeometry(.082,.012,10,32),new T.MeshBasicMaterial({color:0x51cfff}))
 ring.rotation.x=pi/2
 const shape=new T.SphereGeometry(.096,22,12),stones=new Map()
 let last='',target
 function render(p){
   const second=p>.53,score=scores[+second],end=score.length/2
   const limit=second?.78:gate
   const n=p>limit?end:Math.round((end-1)*Math.min(1,(p-(second?.53:0))/(limit-(second?.53:0))))
   if(last===second+'-'+n)return
   last=second+'-'+n
   const map=position(score,n)
   for(const [k,o] of stones)o.visible=!!map[k]
   map.forEach((value,k)=>{
     if(!value)return
     if(!stones.has(k)){
       const stone=mesh(scene,shape,black,(k%19-9)/5,.064,(Math.floor(k/19)-9)/5)
       const shadow=softSpot(stone,.012,-.07,.006,.26)
       shadow.material.opacity=.61
       stone.scale.y=.56;stones.set(k,stone)
     }
     const o=stones.get(k)
     o.visible=true;o.material=value===1?black:white
   })
   target=move(score,end-1)
   ring.position.set((target%19-9)/5,n===end?.125:.035,(Math.floor(target/19)-9)/5)
   ring.visible=n===end
   caption.textContent=tr('第'+(second?'四':'二')+'局 · 第 '+n+' 手','Game '+(second?4:2)+' · Move '+n)
 }
 render.guide=()=>{ring.visible=true}
 render.pick=hit=>{
   const {x,z}=hit.point
   const col=Math.round(x*5)+9,row=Math.round(z*5)+9
   if(col>=0&&col<19&&row>=0&&row<19)render.action?.(row*19+col===target)
 }
 return render
}

async function launch({load,scene,caption,tier}){
 const [rocket,pad]=await Promise.all([load('rocket'),load('pad')])
 // Crop the sprawling steppe and road meshes to the central service equipment.
 pad.traverse(o=>{
   if(!o.isMesh)return
   const b=new T.Box3().setFromObject(o,true)
   if(Math.max(Math.abs(b.max.x),Math.abs(b.min.x),Math.abs(b.max.z),Math.abs(b.min.z))>29||b.min.y< -6)o.visible=false
   if(/DeckFittings|Erector|DeckRails|Deck_/.test(o.name)&&b.min.y> -10)o.visible=true
   if(/person|Bus_|Truck|Crew|coach/i.test(o.name))o.visible=false
 })
 const gantry=add(scene,new T.Group())
 gantry.add(pad)
 gantry.scale.setScalar(.072)
 const vehicle=mount(scene,rocket,2.78,0,.15,0)
 // A white hot core and a turbulent, widening exhaust trail.
 const plume=document.createElement('canvas')
 plume.width=128;plume.height=256
 const ctx=plume.getContext('2d')
 for(let y=0;y<256;y++){
   const t=y/255,x=64+t*3*Math.sin(y*.32)
   const r=35+14*t+Math.sin(y*.13)*3
   const g=ctx.createLinearGradient(x-r,0,x+r,0)
   const strength=(1-t)**1.28
   g.addColorStop(0,'#fd611500')
   g.addColorStop(.26,'#ffad36b0')
   g.addColorStop(.50,t<.5?'#ffffec':'#ffcf76')
   g.addColorStop(.74,'#ffad36b0')
   g.addColorStop(1,'#fd611500')
   ctx.globalAlpha=strength;ctx.fillStyle=g;ctx.fillRect(0,y,128,1)
 }
 const flame=add(scene,new T.Sprite(new T.SpriteMaterial({map:new T.CanvasTexture(plume),
   depthWrite:false,blending:T.AdditiveBlending,toneMapped:false})))
 flame.center.set(.5,1)
 flame.scale.x=.89
 const halo=tier.glow?softSpot(scene,0,0,0,2.3,0xff8224,true):null
 const exhaust=[]
 for(let i=0;i<16;i++){
   const puff=softSpot(scene,0,0,0,1,0xffdfca,true)
   puff.material.blending=T.NormalBlending
   exhaust.push(puff)
 }
 const glow=add(scene,new T.PointLight(0xff8331,0,4),0,.3,0)
 return p=>{
   const burn=ease((p-gate)/.09),height=ease((p-gate)/.68)*6
   vehicle.position.y=.15+height
   glow.intensity=burn*9*(1-ease(height/4))
   if(halo){
     halo.position.y=vehicle.position.y-.38
     halo.material.opacity=burn*.78
   }
   exhaust.forEach((puff,i)=>{
     const t=ease((p-gate-i*.012)/.37)
     const a=i*2.4
     puff.position.set(Math.cos(a)*t*3.5,.18+t*t*.85,Math.sin(a)*t*2.1)
     puff.scale.setScalar(.24+3*t)
     puff.material.opacity=burn*(1-t)*.48
   })
   flame.visible=burn>0
   flame.scale.y=burn*(1.45+.08*Math.sin(p*240))
   flame.position.y=vehicle.position.y+.06
   caption.textContent=p<gate?String(Math.ceil(3*(1-p/gate))):''
 }
}
async function orbit({scene,load,item:{id},caption}){

 let object,discGold,pin,wings,arm,bolt
 if(id==='sputnik'){
   object=add(scene,new T.Group())
   ball(object,.46,metal(0xa3acbb,.93,.23))
   for(let i=0;i<4;i++){
     const boom=add(object,new T.Group())
     boom.rotation.y=i*pi/2
     const rod=disc(boom,.011,2,metal(0xdadada,.85),.51,-1.09,0)
     rod.rotation.z=.25
   }
   object.rotation.z=1.08
 }else{
   const root=await load(id==='dot'?'voyager':id)
   if(id==='iss')root.rotation.y=.65
   if(id==='webb')wings=articulate(root)
   if(id==='voyager'||id==='dot')root.rotation.y=.95
   object=mount(scene,root,id==='hubble'?2.44:3.78)
   if(id==='voyager'){
     const table=metal(0x23313c,.45)
     block(scene,[8,.2,5],table,0,-.15,0)
     block(scene,[2.4,.07,1.3],metal(0x526372,.54),.17,0,.1)
     const housing=metal(0x8b939f,.51)
     block(scene,[.94,.95,.1],housing,.08,.78,.55)
     for(const side of [-1,1]){
       block(scene,[.055,1.1,.15],housing,.08+side*.42,.58,.42)
       for(const h of [.37,1.19])ball(scene,.027,table,.08+side*.41,h,.61)
     }
     disc(scene,.388,.04,table,.08,.78,.603).rotation.x=pi/2
     add(scene,new T.PointLight(0xffe1b0,8,5),1.1,2.04,2.3)
     bolt=disc(scene,.055,.035,metal(0xe7d7a4,.72))
     block(bolt,[.081,.004,.012],table,0,.019,0)
     bolt.rotation.x=pi/2
     discGold=disc(scene,.41,.038,metal(0xffba39,.55,.36),1.55,1.2,1.06)
     discGold.rotation.x=pi/2
     const groove=metal(0x996834,.74)
     for(let i=1;i<12;i++)
       mesh(discGold,new T.TorusGeometry(.09+i*.032,.003,6,64),groove,0,.022,0).rotation.x=pi/2
   }
   if(id==='hubble'){
     arm=add(scene,new T.Group())
     const alloy=metal(0xbcbab0,.48)
     block(arm,[2.4,.15,.16],alloy,-1.27,0,0)
     for(const dx of [-1.86,-.18])ball(arm,.15,metal(0x304054),dx,0,0)
     for(const sign of [-1,1])block(arm,[.47,.054,.16],alloy,0,sign*.12,0)
   }
   if(id==='iss'){
     pin=add(scene,new T.Group())
     for(const sign of [-1,1]){
       const part=add(pin,new T.Group())
       const length=sign>0?.84:1.28
       const shell=disc(part,.35,length,metal(0xd0d4db,.62))
       shell.rotation.z=pi/2
       for(const i of [-1,1])disc(part,.37,.08,metal(0x494851),i*length*.43,0,0).rotation.z=pi/2
       for(const end of [-1,1]){
         disc(part,.247,.066,metal(0x5d636a,.69),end*length*.5,0,0).rotation.z=pi/2
         disc(part,.173,.067,metal(0x152331,.52),end*length*.5,0,0).rotation.z=pi/2
       }
       for(let j=0;j<8;j++){
         const theta=j*pi/4
         block(part,[length*.71,.018,.028],metal(0x8792a8,.57),0,.35*Math.cos(theta),.35*Math.sin(theta)).rotation.x=theta
       }
       if(sign<0)for(const i of [-1,1]){
         block(part,[.55,.04,1.45],metal(0x343473),0,0,i*1.09)
         for(let j=0;j<6;j++)block(part,[.56,.045,.01],metal(0x818084),0,0,i*(.4+j*.264))
       }
     }
   }
 }
 let amount=0
 const pulse=id==='sputnik'&&mesh(scene,new T.TorusGeometry(.55,.009,6,64),new T.MeshBasicMaterial({color:0x96d6ff,transparent:true}))

 function render(p){
   const k=ease((p-gate)/.61)
   object.rotation.y=-.7+p*1.8
   if(id==='iss')object.rotation.y=-.68+.4*k
   if(id==='hubble')object.rotation.y=-.29+.43*k
   if(arm){
     const release=ease(k*3)
     arm.position.set(.1-1.75*k,1.08-.51*k,.12)
     arm.children[3].position.y=-.12-.14*release
     arm.children[4].position.y=.12+.14*release
     object.position.set(.27+.25*k,.32+.34*k,.14)
     object.rotation.z=-.28-.21*k
   }
   if(wings){
     object.rotation.y=-.08+.23*k
     object.position.set(0,.02,0)
     wings(Math.max(amount,ease(k*5)),ease(k*1.62))
   }
   if(id==='sputnik')object.position.set(-.54+.26*k,1.63+.54*k,0)
   if(id==='dot')object.position.set(-.73-4*k,.16-.55*k,0)
   if(id==='iss')object.position.set(0,.1,0)
   if(discGold){
     object.position.set(-.63,.14,-.4)
     object.rotation.y=-.21
     const t=Math.max(amount,ease(k*5))
     discGold.position.set(.87-.79*t,.91-.12*t,.96-.32*t)
     bolt.position.copy(discGold.position);bolt.position.z+=.14-.097*k
     bolt.rotation.y=k*pi*3
   }
   if(pin){
     pin.position.y=1
     pin.children[0].position.x=-.64
     pin.children[1].position.set(1.45-.965*ease(k*1.68),-.56*(1-Math.max(amount,ease(k*5))),0)
     pin.visible=p<.86
     object.visible=!pin.visible
     caption.textContent=pin.visible?'':tr('后续组装示意','Later assembly')
   }
   if(!pulse)return
   pulse.visible=p>gate
   pulse.position.copy(object.position)
   pulse.scale.setScalar(1+(k*4%1)*3)
   pulse.material.opacity=k>=1?0:1-k*4%1
 }
 render.change=x=>amount=x
 return render
}
export async function install(ctx){
 const {item:{id},scene,load}=ctx
 setting(scene,id)
 if(id==='apollo')return landing(ctx)
 if(id==='vostok')return launch(ctx)
 if(id==='go')return goScene(ctx)
 if(id==='chess'){
   const root=await load('chess')
   const chess=mount(scene,root,3.87)
   chess.rotation.y=pi
   const w=root.getObjectByName('piece_pawn_white_04'),b=root.getObjectByName('piece_pawn_black_07')
   const wz=w.position.z,bz=b.position.z
   return p=>{
     w.position.z=wz+.1158*ease((p-gate)/.25)
     b.position.z=bz-.0579*ease((p-.64)/.23)
   }
 }
 if(id==='marble'||id==='rise'){
   if(id==='rise')ground(scene)
   return ()=>{}
 }
 if(['summer','eliza','attention','alex','chat'].includes(id))return office(ctx)
 return orbit(ctx)
}
