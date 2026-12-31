import * as T from '../three.module.min.js'
import {tr} from '../language.mjs?v=camp1'
import {ease} from '../camera.mjs'
import {gate} from './actions.mjs'
import {move,scores,position} from './scores.mjs'

const v=(...args)=>new T.Vector3(...args)
const pi=Math.PI
const metal=(color,m=.25,r=.54)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r})
function add(parent,obj,x=0,y=0,z=0){
 parent.add(obj)
 obj.position.set(x,y,z)
 return obj
}
function mesh(parent,shape,material,...xyz){
 const obj=new T.Mesh(shape,material)
 obj.castShadow=obj.receiveShadow=true
 return add(parent,obj,...xyz)
}
function ball(parent,r,mat,...xyz){return mesh(parent,new T.SphereGeometry(r,40,28),mat,...xyz)}
function block(parent,s,mat,...xyz){return mesh(parent,new T.BoxGeometry(...s),mat,...xyz)}
function disc(parent,r,h,mat,...xyz){return mesh(parent,new T.CylinderGeometry(r,r,h,96),mat,...xyz)}
function mount(scene,root,length,x=0,y=0,z=0){
 const bounds=new T.Box3().setFromObject(root,true)
 const size=bounds.getSize(v()),center=bounds.getCenter(v())
 const stand=add(scene,new T.Group(),x,y,z)
 stand.add(root)
 root.position.sub(v(center.x,bounds.min.y,center.z))
 stand.scale.setScalar(length/Math.max(size.x,size.y,size.z))
 const base=add(scene,new T.Group(),x,y,z)
 base.add(stand);stand.position.set(0,0,0)
 return base
}
// Idle views are at the event site. No floating base or detachable display plinth.
function setting(scene,id){
 const isBoard=['go','chess'].includes(id)
 if(isBoard||['summer','attention','chat','eliza','alex'].includes(id)){
   const oak=metal(id==='go'?0x503128:0x473a36,.03,.84)
   const trim=metal(0x261f20,.06,.6)
   const wall=metal(id==='go'?0x65513d:0x494747,.08,.86)
   const panels=new T.MeshStandardMaterial({color:0xffdfaa,emissive:0xe6ab64,emissiveIntensity:.31})
   const y=isBoard?-1.68:0
   block(scene,[26,.14,24],oak,0,y-.085,0)
   for(const x of [-6,6])block(scene,[.12,9,18],wall,x,y+4,0)
   for(const z of [-5]){
     block(scene,[14,9,.12],wall,0,y+4,z)
     for(let x=-5;x<=5;x+=2){
       block(scene,[1.86,3.55,.1],panels,x,y+2.8,z*.97)
       for(let i=0;i<6;i++)block(scene,[.026,3.6,.11],trim,x-.8+i*.32,y+2.8,z*.95)
       for(let i=0;i<5;i++)block(scene,[1.92,.028,.11],trim,x,y+1.32+i*.73,z*.95)
     }
   }
   if(isBoard){
     const surface=metal(id==='go'?0x643c26:0x15443c,.03,.52)
     block(scene,[8,.26,5.6],surface,0,-.39,0)
     for(const x of [-2.79,2.79]){
       const bowl=metal(0x361906,.16,.48)
       const shell=ball(scene,.45,bowl,x,.01,x*.48)
       shell.scale.y=.68
       disc(scene,.37,.072,bowl,x,.25,x*.48)
       if(id==='go'){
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
   scene.fog=new T.FogExp2(0x101725,.045)
 }else if(id==='vostok'||id==='voyager'||id==='sputnik'){
   const ground=metal(id==='voyager'?0x686346:0x807359,0,.97)
   block(scene,[90,.3,90],ground,0,-.17,0)
   block(scene,[4,.04,5],metal(0x57585c),0,-.01,0)
   const rail=metal(0x534a43)
   for(const x of [-1.5,1.5]){
     for(const delta of [-.07,.07])block(scene,[.028,.025,35],rail,x+delta,.03,0)
   }
   scene.fog=new T.FogExp2(0xa6b0b5,.047)
 }else if(id==='apollo'||id==='rise'){
   const ground=metal(0x474443,0,.98)
   block(scene,[86,.4,86],ground,0,-.88,0)
   const rock=new T.IcosahedronGeometry(1,0)
   for(let i=0;i<124;i++){
     const a=i*2.39996,r=3.05+(i*7.111%20)
     const mound=mesh(scene,rock,ground,Math.cos(a)*r,-.075,Math.sin(a)*r)
     mound.scale.set(r*.19,r*.042*(1+.74*Math.cos(i*7)),r*.14)
     mound.rotation.y=a
   }
 }
}
function ground(scene){
 let seed=143
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 // A continuous top skin over a rough basalt edge, with shallow impact bowls.
 const skin=new T.BufferGeometry()
 const points=[0,.014,0],faces=[],colors=[.44,.43,.41]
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
 mesh(scene,skin,new T.MeshStandardMaterial({vertexColors:true,roughness:.97,flatShading:true}))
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
async function planet(scene,r,x,y,z){
 const loader=new T.TextureLoader()
 const [tex,clouds]=await Promise.all(['day.webp','clouds.webp'].map(path=>loader.loadAsync(path)))
 tex.colorSpace=T.SRGBColorSpace
 const earth=ball(scene,r,new T.MeshStandardMaterial({map:tex,roughness:.73}),x,y,z)

 ball(earth,r*1.012,new T.MeshStandardMaterial({color:0xffffff,alphaMap:clouds,transparent:true,opacity:.82}))
 return earth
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
 const earth=await planet(scene,.27,1.91,2.72,-2.75)
 earth.rotation.y=-1.2
 const print=add(scene,new T.Group(),.53,.042,1.23)
 const tread=metal(0x453f39)
 for(let i=0;i<8;i++)block(print,[.016,.008,.09],tread,i*.021,0,0)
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
   earth.rotation.y=-1.2+.16*p
 }
 render.change=n=>slide=n
 return render
}
function goScene({scene,caption}){
 const wood=metal(0xbc864b,.05,.68),ink=metal(0x30251b)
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

async function launch({load,scene,caption}){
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
 const flame=mesh(scene,new T.ConeGeometry(.28,1.1,32),new T.MeshBasicMaterial({color:0xffb543}))
 flame.rotation.z=pi
 const glow=add(scene,new T.PointLight(0xff8331,0,4),0,.3,0)
 return p=>{
   const burn=ease((p-gate)/.09),height=ease((p-gate)/.68)*6
   vehicle.position.y=.15+height
   glow.intensity=burn*6*(1-ease(height/4))
   flame.visible=burn>0
   flame.scale.y=burn*(1+.06*Math.sin(p*240))
   flame.position.y=vehicle.position.y-.51*flame.scale.y
   caption.textContent=p<gate?String(Math.ceil(3*(1-p/gate))):''
 }
}
async function orbit({scene,load,item:{id},caption}){
 const earth=await planet(scene,id==='dot'?.026:id==='webb'?.37:3.98,-1.24,id==='dot'||id==='webb'?1.1:-3.36,-2.2)
 earth.visible=id!=='voyager'&&id!=='sputnik'
 let object,discGold,pin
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
   if(id==='webb')root.rotation.y=.22
   if(id==='voyager'||id==='dot')root.rotation.y=.95
   object=mount(scene,root,id==='hubble'?2.44:3.78)
   if(id==='voyager'){
     discGold=disc(scene,.49,.038,metal(0xffbb45,.9,.25),1.55,1.2,1.06)
     discGold.rotation.x=pi/2
     const groove=metal(0xb3782d,.8)
     for(let i=1;i<12;i++)
       mesh(discGold,new T.TorusGeometry(.09+i*.032,.003,6,64),groove,0,.022,0).rotation.x=pi/2
   }
   if(id==='iss'){
     pin=add(scene,new T.Group())
     for(const sign of [-1,1]){
       const part=add(pin,new T.Group())
       const length=sign>0?.84:1.28
       const shell=disc(part,.35,length,metal(0xd0d4db,.62))
       shell.rotation.z=pi/2
       for(const i of [-1,1])disc(part,.37,.08,metal(0x494851),i*length*.43,0,0).rotation.z=pi/2
       if(sign<0)for(const i of [-1,1]){
         block(part,[.55,.04,1.45],metal(0x343473),0,0,i*1.09)
         for(let j=0;j<6;j++)block(part,[.56,.045,.01],metal(0x818084),0,0,i*(.4+j*.264))
       }
     }
   }
 }
 let amount=0
 const pulse=mesh(scene,new T.TorusGeometry(.55,.009,6,64),new T.MeshBasicMaterial({color:0x96d6ff,transparent:true}))

 function render(p){
   const k=ease((p-gate)/.61)
   earth.rotation.y=p*1.4
   object.position.set(.26+.78*k,id==='sputnik'?1.7+.94*k:id==='iss'?.04:.3+.22*k,.14-.3*k)
   object.rotation.y=id==='webb'?-.6+p*.74:-.7+p*1.8
   if(id==='webb')object.rotation.y+=amount*.4*(1-k)
   if(discGold){
     discGold.position.lerpVectors(v(1.46,1.22,1.5),v(.3+.78*k,.97,.39),amount?.7+.3*k:k)
     discGold.scale.setScalar(1-.78*k)
     discGold.rotation.y=k*3.7
   }
   if(pin){
     pin.position.y=1
     pin.children[0].position.x=-.64
     pin.children[1].position.set(1.53-1.11*ease(k*1.68),amount||k?0:-.56,0)
     pin.visible=p<.86
     object.visible=!pin.visible
     caption.textContent=pin.visible?'':tr('后续组装示意','Later assembly')
   }
   pulse.visible=id==='sputnik'&&p>gate
   pulse.position.copy(object.position)
   pulse.scale.setScalar(1+(k*4%1)*3)
   pulse.material.opacity=1-k*4%1
 }
 render.change=x=>amount=x
 return render
}
async function office({scene,load,item:{id},caption}){
 const study=id==='summer'||id==='eliza'
 const [desk,lamp,model]=await Promise.all([load('desk'),load('lamp'),load(study?'notebook':id==='alex'?'chip':'laptop')])
 mount(scene,desk,3.54,0,0,.16)
 const light=mount(scene,lamp,1.31,-1.19,1.39,.07)
 light.rotation.y=.6
 mount(scene,model,study?1.45:1.35,.27,1.4,.13)
 if(id==='summer')mount(scene,await load('chalk'),2.62,.54,.04,-1.18)
 const lampGlow=add(scene,new T.PointLight(0xffc775,2,3),-.65,2.2,.57)
 const paper=document.createElement('canvas')
 paper.width=768;paper.height=400
 const ctx=paper.getContext('2d'),texture=new T.CanvasTexture(paper)
 texture.colorSpace=T.SRGBColorSpace
 const panel=mesh(scene,new T.PlaneGeometry(1.72,.9),new T.MeshBasicMaterial({map:texture,side:T.DoubleSide}),.48,2.13,0)
 if(id==='summer'){panel.scale.setScalar(.77);panel.position.set(.54,2.01,-.81)}
 else if(!study&&id!=='alex'){panel.scale.setScalar(.47);panel.rotation.x=-.12;panel.position.set(.27,2.11,-.1)}
 panel.castShadow=false
 let change=0,old=''
 function render(p){
   const k=ease((p-gate)/.58)
   const lines={
     summer:['DARTMOUTH    /    1956','ARTIFICIAL','INTELLIGENCE'],
     eliza:['ELIZA    /    1966','I feel '+(change?'happy':'lonely')+'.','Why do you feel '+(change?'happy':'lonely')+'?'],
     alex:['IMAGE NET    /    2012',change?'GPU 01   +   GPU 02':'GPU 01   /   GPU 02','TRAINING '+Math.floor(k*100)+'%'],
     attention:['ATTENTION    /    2017','MOON      ROSE      IT',''],
     chat:['CHAT    /    2022','> '+(change||'…'),tr('你好。','Hello.')]
   }[id]
   lampGlow.intensity=1+k*3
   const key=String(change)+':'+Math.floor(k*50)
   if(old===key)return
   old=key
   ctx.fillStyle=id==='summer'?'#22322e':'#071722';ctx.fillRect(0,0,768,400)
   ctx.textAlign='center'
   ctx.fillStyle='#9fc6cb';ctx.font='30px monospace';ctx.fillText(lines[0],384,78)
   ctx.fillStyle='#ffe8bc';ctx.font='52px monospace'
   if(id!=='summer'||k>0)ctx.fillText(lines[1].slice(0,id==='summer'?Math.floor(k*26):52),384,191,700)
   if(id==='attention'){
     ctx.strokeStyle='#83ceff';ctx.lineWidth=7
     ctx.beginPath();ctx.moveTo(625,225);ctx.quadraticCurveTo(380,230+190*k,145,225);if(change||k)ctx.stroke()
   }else ctx.fillText(lines[2].slice(0,Math.floor((id==='summer'?Math.max(0,k-.4)*2:k)*32)),384,297,705)
   texture.needsUpdate=true
 }
 render.change=x=>change=x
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
   const earth=await planet(scene,id==='rise'?.73:1.75,0,.85,0)
   if(id==='rise')ground(scene)
   let frame=0
   function render(p){
     const k=ease(p/gate)
     earth.position.y=id==='rise'?.1+k*1.22:.85
     earth.rotation.y=-1.71+(id==='rise'?.12*p:.77*(1-k)-.13*frame)
     earth.rotation.x=id==='marble'?-.36:0
   }
   render.change=x=>frame=x
   return render
 }
 if(['summer','eliza','attention','alex','chat'].includes(id))return office(ctx)
 return orbit(ctx)
}
