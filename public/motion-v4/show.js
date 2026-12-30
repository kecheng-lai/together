async function boot(room,sprites){
 const can=document.querySelector('canvas'),c=can.getContext('2d');
 const actors=[];
 // Split the pin from the blazer without modifying the original first-contact cast.
 for(const [i,base] of [ChatModel,WorkModel].entries()){
  const model={...base,plates:{...base.plates,
   pin:{names:['badge'],box:[691,990,145,158]},
   body:{...base.plates.body,names:['uniform']}
  }};
  actors.push(await MoonActor.create(model,{costume:MoonArms,sprites:sprites[i],procedural:true}))
 }
 const A=MoonArms,{smooth:S,track:T}=MoonActor,PI=Math.PI;
 const ease=(t,a,b)=>S((t-a)/(b-a)),lerp=(v,w,k)=>v+(w-v)*k;
 const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
 const ui=window.lab={bones:false,drag:null,wrists:[],clean:true,paper:false};

 const lines=[
  [0,.18,1.84,'嘿，看到我了吗？',[.39,.62,.4,.5,.36,.2]],
  [0,2.47,4.46,'我是小Chat。',[.47,.56,.42,.58]],
  [1,4.72,6.36,'我叫小Work。',[.45,.37,.41,.57]],
  [1,6.52,9.19,'晚上好呀。',[.5,.47,.34,.5,.48,.42]],
  [0,9.56,11.97,'今年跨年，要一起吗？',[.56,.42,.52,.47,0,.6,.41,.52,.65]],
  [1,12.02,13.92,'我们两个都有空。',[.49,.54,.28,.49,.55,.47,.6]]
 ];
 function lineAt(t){return lines.find(a=>t>=a[1]&&t<a[2])}
 let now=0;
 function speak(i,p){
  const a=lineAt(now);
  if(!a||a[0]!==i)return;
  const f=(now-a[1])/(a[2]-a[1])*(a[4].length+.62),n=Math.floor(f);
  const k=Math.sin(PI*(f-n))**1.25;
  p.jaw=k*(a[4][n]||0);p.round=p.jaw*(n%3===1?.71:.29);p.spread=p.jaw*.56
 }

 function cast(i,x,y,size,side,params){
  const actor=actors[i],m=actor.model,p=actor.pose({...params,armSide:side,mark:i?"WORK":"CHAT"});
  speak(i,p);
  const tx=x-size*m.eyes[0],ty=y-size*m.eyes[1];
  const local=(x,y,z)=>[(x-tx)/size,(y-ty)/size,z];
  function at(fn){c.save();c.translate(tx,ty);c.scale(size,size);fn();c.restore()}
  const s=A.shoulder(m,p,side);
  return {actor,p,at,s,i,size,local,tx,ty,side,paint(){at(()=>actor.draw(c,p,1/30))}}
 }
 // The near arm is in front of the jacket, the other hangs beside it.
 function rig(o,target,kind,angle,sign,handScale,pole,phase=0){
  const {i,local,s,tx,ty,size}=o;
  if(ui.drag?.i===i)target=local(ui.drag.x,ui.drag.y,target[2]);
  const a=o.arm={...A.solve(s,target,pole),kind,angle,sign,handScale,phase};
  const r=A.shoulder(actors[i].model,o.p,-o.side),f=-o.side;
  o.other={hanging:true,...A.solve(r,[r[0]+f*(size<.55?-112:80),r[1]+(size<.55?1040:1131),size<.55?-362:146],[f*.17,1,-1]),kind:'rest',angle:Math.PI+.02*f,sign:-f,handScale:1.025,turn:.82};
  ui.wrists.push({i,x:tx+a.w[0]*size,y:ty+a.w[1]*size})
 }
 function chat(t){
  const wave=ease(t,-.16,.71)*(1-ease(t,2.05,2.99)),k=ease(t,2.27,3.57),w=Math.sin((t-.56)*PI*2.62)*wave;
  const p=MoonPerformance.idle(t,0,false);
  const o=cast(0,522,469,.685,-1,{...p,roll:p.roll-5.5*wave+3*k,smile:.57+.41*wave+.21*k,side:p.side+.23*wave,
   blink:Math.max(...[.25,2.18,3.58].map(v=>MoonMotion.blinkAt(t-v))),browLeft:wave*.48,browRight:wave*.36,lean:.04*wave+.11*k,gazeX:1.1});
  const rest=[176,1220,521],up=[48+51*w,965+13*Math.cos(PI*t*2.62),574];
  const tar=mix(mix(rest,up,wave),[363,1300,221],k);
  rig(o,tar,t<2.72?'open':'rest',lerp(-.09+.207*Math.sin((t-.63)*PI*2.62)*wave,1.01,k),t<2.72?1:-1,1.075,[-.173-.065*wave,1,-.13],w);
  if(Math.abs(t-2.72)<.112){o.arm.kind='side';o.arm.sign=1}
  else o.arm.turn=.61+.39*ease(Math.abs(t-2.72),.11,.32);
  return o
 }
 function work(t){
  const g=ease(t,.47,1.42),k=ease(t,1.17,1.95)*(1-ease(t,3.78,4.8));
  const p=MoonPerformance.idle(t,1.7,false);
  const nod=ease(t,.05,.54)*(1-ease(t,.54,1.06));
  const o=cast(1,387,492+31*nod,.686,1,{...p,smile:.31+.46*g,pitch:1*nod,yaw:-.14*(1-k),side:p.side-.14*g,
   roll:p.roll-1.1+4*k,gazeX:-1.6*(1-g),gazeY:3*nod,lean:.3*nod,browLeft:.22*g,
   blink:Math.max(...[.36,2.69,4.03].map(v=>MoonMotion.blinkAt(t-v)))});
  const w=k*Math.sin((t-1.25)*PI*2.42);
  const target=mix([915,1346,574],[1036+34*w,1000-54*k+10*Math.cos(PI*t*2.42),612],g);
  rig(o,target,'open',.082+.136*w,-1,1.038,[.185,1,-.14],w);
  return o
 }
 function duo(i,t){
  const dir=i?1:-1,b=i?.42:.437;
  const w=ease(t,i?2.1:.18,i?2.96:1.06);
  const wave=w*Math.sin((t-(i?2.6:.83))*PI*(i?2.25:2.63))*(i?.64:1);
  const p=MoonPerformance.idle(t,i*1.6,false);
  const glance=ease(t,i?0:1.78,i?.46:2.24)*(1-ease(t,i?1.45:2.77,i?1.94:3.26));
  const o=cast(i,i?636:267,i?715:674,b,dir,{...p,roll:-dir*(3.5+glance*2),
   yaw:-dir*.8*glance,gazeX:-dir*9*glance,side:-dir*.19,smile:i?.46+.46*w:.91,browLeft:.36*w,browRight:.25*w,
   lean:.08+.16*w,blink:Math.max(...(i?[.76,2.55,4.22]:[.16,1.82,3.71]).map(v=>MoonMotion.blinkAt(t-v)))});
  rig(o,[540+dir*(325+111*w+32*wave),1250-w*(i?245:304)+9*wave,610],'open',dir*(.032+.136*wave),-dir,1.044,[.14*dir,1,-.16],wave);
  return o
 }
 const sans='MoonSans, "PingFang SC","Microsoft YaHei","Noto Sans CJK SC",sans-serif';
 const serif='MoonSerif,"Songti SC","Noto Serif CJK SC",serif';
 function box(x,y,w,h,r,color,stroke,l=2){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  if(stroke){c.strokeStyle=stroke;c.lineWidth=l;c.stroke()}
 }
 function txt(text,x,y,size,color='#fff6df',font=sans,align='center'){
  c.fillStyle=color;c.font=size+'px '+font;c.textAlign=align;c.fillText(text,x,y)
 }
 function overlay(t){
  c.save();
  const grad=c.createLinearGradient(0,0,0,1600);
  grad.addColorStop(0,'#0b1838cc');if(t>=9.35)grad.addColorStop(.18,'#11193688');grad.addColorStop(.29,'#11193600');grad.addColorStop(.837,'#19172a00');grad.addColorStop(.912,'#18162ba8');grad.addColorStop(1,'#141329e8');
  c.fillStyle=grad;c.fillRect(0,0,900,1600);
  c.shadowColor='#0f1329bd';c.shadowBlur=8;
  txt('同行',36,99,61,'#ffeac6',serif,'left');
  txt('月 球 观 测 站',208,97,25,'#f1f5ff',sans,'left');
  c.shadowBlur=0;
  box(188,54,2,54,1,'#e9dcc48a');
  box(720,52,134,54,28,'#0f193f98','#f4f0e549');
  box(742,72,14,14,7,'#ffa384');txt('R E C',797,88,23);
  if(t>=9.35){
   c.shadowBlur=6;
   txt('12.31   /   18:00',295,244,61,'#fff4d7','Georgia,serif');
   txt('北 京 时 间    ·    从 月 球 出 发',295,303,26);
  }
  const a=lineAt(t);
  if(a){
   c.globalAlpha=ease(t,a[1],a[1]+.09)*(1-ease(t,a[2]-.12,a[2]));
   c.shadowBlur=9;c.shadowColor='#070e26';c.shadowOffsetY=2;
   txt(a[0]?'小Work':'小Chat',450,1467,31,'#ffe4ad');
   txt(a[3],450,1532,46,'#fff8ed',serif)
  }
  c.restore()
 }
 function render(t){
  now=t;ui.wrists=[];c.setTransform(can.width/900,0,0,can.width/900,0,0);
  if(ui.paper){c.fillStyle='#fbefdf';c.fillRect(0,0,900,1600)}
  else c.drawImage(room.wall,-90,-45);
  const isWork=t>=4.5&&t<9.35,pair=t>=9.35;
  const people=pair?[duo(1,t-9.35),duo(0,t-9.35)]:[isWork?work(t-4.5):chat(t)];
  for(const o of people){
   o.at(()=>{A.hanging(c,o.other);A.drawUpper(c,o.arm)});
   o.paint();
   o.at(()=>A.drawLower(c,o.arm))
  }
  if(!ui.clean)overlay(t);
  if(ui.bones)for(const o of people)o.at(()=>{A.debug(c,o.other);A.debug(c,o.arm)});
  ui.rigs=people.map(o=>o.arm)
 }
 window.seek=render;window.ready=true;render(0)
}
