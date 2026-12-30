async function boot(room,sprites){
 const can=document.querySelector('canvas'),c=can.getContext('2d');
 const actors=[];
 // Split the pin from the blazer without modifying the original first-contact cast.
 for(const [i,base] of [ChatModel,WorkModel].entries()){
  sprites[i].hair=Portrait.hair(sprites[i].hair,i);
  const model={...base,portrait:{...base.portrait,drawExpression:(ctx,p)=>Portrait.expression(ctx,p,i)},features:[270,279,540,445],plates:{...base.plates,hair:{...base.plates.hair,box:[30,0,1020,850]},
   pin:{names:['badge'],box:[691,990,145,158]},
   body:{...base.plates.body,names:['uniform']}
  }};
  actors.push(await MoonActor.create(model,{costume:Atelier,sprites:sprites[i],procedural:true}))
 }
 const A=MoonArms,{smooth:S,track:T}=MoonActor,PI=Math.PI;
 const ease=(t,a,b)=>S((t-a)/(b-a)),lerp=(v,w,k)=>v+(w-v)*k;
 const mix=(a,b,k)=>a.map((v,i)=>lerp(v,b[i],k));
 const ui=window.lab={bones:false,drag:null,wrists:[],clean:false,paper:true,
  target:null,faces:[],params:[{},{}],zoom:false,transparent:false};
 // Optional overrides for an external controller, sampled after acting and lipsync.
 const channels={
  ParamAngleX:['yaw',1/30],ParamAngleY:['pitch',-1/30],ParamAngleZ:['roll',-1],
  ParamEyeBallX:['gazeX',10],ParamEyeBallY:['gazeY',-7],
  ParamEyeLOpen:['blinkRight',-1,1],ParamEyeROpen:['blinkLeft',-1,1],
  ParamMouthOpenY:['jaw',1],ParamMouthForm:['smile',1],
  ParamBrowLY:['browRight',1],ParamBrowRY:['browLeft',1],
  ParamBodyAngleX:['side',1/10],ParamBreath:['breath',1],ParamLean:['lean',1],
  ParamMouthRound:['round',1],ParamMouthSpread:['spread',1],ParamEyeWiden:['widen',1]
 };
 function drive(i,p,x,y){
  const follow=ui.target;
  if(follow){
   const dx=(follow.x-x)/330,dy=(follow.y-y)/460;
   p.gazeX=dx*10;p.gazeY=dy*7;
   p.yaw=.38*p.yaw+dx*.39;p.pitch=.45*p.pitch+dy*.36;
   p.roll-=dx*2.1;p.side+=dx*.18;p.smile+=.16
  }
  for(const [k,[field,scale,base=0]] of Object.entries(channels)){
   const value=ui.params[i][k];
   if(Number.isFinite(value))p[field]=value*scale+base
  }
 }
 const wrists=['ParamWristX','ParamWristY','ParamWristZ','ParamHandTurn','ParamHandAngle','ParamFingerSpread','ParamWavePhase','ParamHandScale','ParamElbowPoleX','ParamElbowPoleZ'];
 const parameters=[...Object.keys(channels),...wrists];
 function applied(i,key,fallback,lo,hi){
  const val=ui.params[i][key];return Number.isFinite(val)?Math.min(hi,Math.max(lo,val)):fallback
 }
 function readPose(i){
  const n=ui.faces.findIndex(face=>face.i===i);
  if(n<0)return null;
  const p=ui.faces[n].p,a=ui.rigs[n],values={};
  for(const [name,[field,scale,base=0]] of Object.entries(channels))
   values[name]=((p[field]??p.blink)-base)/scale;
  const hand=[...a.w,a.rotation/PI,a.angle*180/PI,a.splay,a.phase,a.handScale,a.pole[0],a.pole[2]];
  wrists.forEach((key,j)=>{values[key]=hand[j]});
  return values
 }
 const lastTimes=[-1,-1];
 function delta(i,actor){
  const step=now-lastTimes[i];lastTimes[i]=now;
  if(step<0||step>.13){actor.reset();return 0}
  return step
 }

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
  const actor=actors[i],m=actor.model,input={...params,armSide:side,mark:i?"WORK":"CHAT"};
  speak(i,input);drive(i,input,x,y);
  const p=actor.pose(input);
  ui.faces.push({i,x,y,p});
  const tx=x-size*m.eyes[0],ty=y-size*m.eyes[1];
  const local=(x,y,z)=>[(x-tx)/size,(y-ty)/size,z];
  function at(fn){c.save();c.translate(tx,ty);c.scale(size,size);fn();c.restore()}
  const s=A.shoulder(m,p,side);
  return {actor,p,at,s,i,size,local,tx,ty,side,paint(){at(()=>actor.draw(c,p,delta(i,actor)))}}
 }
 // The near arm is in front of the jacket, the other hangs beside it.
 function rig(o,target,rotation,angle,splay,handScale,pole,phase=0){
  const {i,local,s,tx,ty,size}=o;
  target=target.map((v,n)=>applied(i,wrists[n],v,-1800,2400));
  rotation=applied(i,wrists[3],rotation/PI,0,1)*PI;
  angle=applied(i,wrists[4],angle*180/PI,-180,180)*PI/180;
  splay=applied(i,wrists[5],splay,0,1);
  phase=applied(i,wrists[6],phase,-1,1);
  handScale=applied(i,wrists[7],handScale,.64,1.25);
  pole=[applied(i,wrists[8],pole[0],-1,1),1,applied(i,wrists[9],pole[2],-1,1)];
  if(ui.drag?.i===i)target=local(ui.drag.x,ui.drag.y,target[2]);
  const a=o.arm={...A.solve(s,target,pole),pole,rotation,angle,sign:-o.side,splay,handScale,phase};
  const r=A.shoulder(actors[i].model,o.p,-o.side),f=-o.side;
  o.other={hanging:true,...A.solve(r,[r[0]+f*(size<.55?-112:80),r[1]+(size<.55?1040:1131),size<.55?-362:146],[f*.17,1,-1]),kind:'rest',angle:Math.PI+.02*f,sign:-f,handScale:1.025,turn:.82};
  ui.wrists.push({i,x:tx+a.w[0]*size,y:ty+a.w[1]*size})
 }
 function chat(t){
  const wave=ease(t,-.16,.71)*(1-ease(t,2.05,2.99)),k=ease(t,2.27,3.57),w=Math.sin((t-.56)*PI*2.62)*wave;
  const p=MoonPerformance.idle(t,0,false);
  const o=cast(0,522,469,.685,-1,{...p,roll:p.roll-5.5*wave+3*k,smile:.57+.41*wave+.21*k,side:p.side+.24*wave-.12*k,
   pitch:p.pitch+.14*Math.sin(t*PI*1.32)*wave-.095*k,
   yaw:-.17*wave+.18*k+.06*w,widen:.14*wave-.08*k,
   blink:Math.max(...[.25,2.18,3.58].map(v=>MoonMotion.blinkAt(t-v))),browLeft:wave*.48,browRight:wave*.36,lean:.12*wave+.12*k,gazeX:T([[0,-3],[.32,0],[2,-.6],[2.52,-3.6],[2.89,0],[4.16,0],[4.49,8]],t),gazeY:T([[0,3],[.31,0],[2.08,0],[2.47,4],[3.05,0]],t)});
  const rest=[176,1220,521],up=[52+49*w,968+16*Math.cos(PI*t*2.62)-16*Math.sin(PI*t*.7),567+21*w];
  const tar=mix(mix(rest,up,wave),[357+4*Math.sin(2*t),1286-9*p.breath,221],k);
  const turn=ease(t,2.1,3.42),reach=ease(t,2.36,3.58);
  rig(o,tar,.085+.065*w+2.95*turn,lerp(-.056+.19*Math.sin((t-.64)*PI*2.62)*wave,1.015,reach),
   lerp(.79+.105*wave+.05*w,.024,ease(t,2.06,2.96)),1.016-.012*k,[-.173-.065*wave,1,-.13],w);
  return o
 }
 function work(t){
  const g=ease(t,.47,1.42),k=ease(t,1.17,1.95)*(1-ease(t,3.78,4.8));
  const p=MoonPerformance.idle(t,1.7,false);
  const nod=ease(t,.05,.54)*(1-ease(t,.54,1.06));
  const o=cast(1,387,492+31*nod,.686,1,{...p,smile:.34+.46*g+.16*nod,pitch:.96*nod-.09*k,yaw:-.35*(1-g)+.1*k,side:p.side-.14*g-.075*nod,
   roll:p.roll-1.1+4*k,gazeX:T([[0,-6],[.52,0],[3.18,0],[3.51,-2],[4,0],[4.83,-6]],t),gazeY:4*nod,lean:.32*nod+.075*g,browLeft:.28*g,browRight:.11*g,
   blink:Math.max(...[.432,2.69,4.03].map(v=>MoonMotion.blinkAt(t-v)))});
  const w=k*Math.sin((t-1.25)*PI*2.42);
  const target=mix([915,1362+38*nod,574],[1025+37*w,1003-46*k+13*Math.cos(PI*t*2.42),592+34*w],g);
  rig(o,target,.23+.14*w,.092+.157*w,.335+.49*g+.089*w,1.015,[.185,1,-.14],w);
  return o
 }
 function duo(i,t){
  const dir=i?1:-1,b=i?.428:.441;
  const w=ease(t,i?2.1:.18,i?2.96:1.06);
  const wave=w*Math.sin((t-(i?2.6:.83))*PI*(i?2.25:2.63))*(i?.64:1);
  const p=MoonPerformance.idle(t,i*1.6,false);
  const glance=ease(t,i?0:1.78,i?.46:2.24)*(1-ease(t,i?2.13:2.79,i?2.55:3.24));
  const o=cast(i,i?626:269,i?675:625,b,dir,{...p,roll:p.roll-dir*(3.1+glance*3.7)+dir*wave, pitch:p.pitch+glance*(i?-.22:.23),
   yaw:-dir*.8*glance,gazeX:-dir*9*glance,gazeY:-dir*3*glance,side:-dir*(.13+.25*glance),smile:i?.46+.46*w:.91,browLeft:.36*w,browRight:.25*w,
   lean:.08+.16*w,blink:Math.max(...(i?[.76,2.55,4.22]:[.16,1.59,3.71]).map(v=>MoonMotion.blinkAt(t-v)))});
  rig(o,[540+dir*(340+110*w+29*wave),1250-w*(i?245:304)+9*wave,610],.17+.11*wave,dir*(.032+.136*wave),.51+.32*w,1.021,[.14*dir,1,-.16],wave);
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
 function letter(t){
  c.save();
  const ink='#533944',copper='#855c49',cream='#fbefdf';
  const grad=c.createLinearGradient(0,1222,0,1451);
  grad.addColorStop(0,cream+'00');grad.addColorStop(.48,cream+'69');grad.addColorStop(.84,cream+'f1');grad.addColorStop(1,cream);
  c.fillStyle=grad;c.fillRect(0,1222,900,378);
  txt('同行',53,96,53,ink,serif,'left');
  txt('月 球 观 测 站',208,89,25,copper,sans,'left');
  txt('MOTION    05',849,87,28,copper,'Georgia,serif','right');
  box(53,131,794,2,1,'#925b4142');
  if(t>=9.35){
   txt('12.31   /   18:00',450,241,57,ink,'Georgia,serif');
   txt('北 京 时 间   ·   从 月 球 出 发',450,297,25,copper)
  }
  const a=lineAt(t);
  if(a){
   c.globalAlpha=ease(t,a[1],a[1]+.074)*(1-ease(t,a[2]-.115,a[2]));
   txt(a[0]?'小Work':'小Chat',450,1451,31,copper);
   box(268,1438,84,1.7,1,'#ab7958a8');box(548,1438,84,1.7,1,'#ab7958a8');
   txt(a[3],450,1531,49,ink,serif)
  }
  c.restore()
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
  now=t;ui.wrists=[];ui.faces=[];c.setTransform(can.width/900,0,0,can.width/900,0,0);
  if(ui.transparent)c.clearRect(0,0,900,1600);
  else if(ui.paper){c.fillStyle='#fbefdf';c.fillRect(0,0,900,1600)}
  else c.drawImage(room.wall,-90,-45);
  const isWork=t>=4.5&&t<9.35,pair=t>=9.35;
  const people=pair?[duo(1,t-9.35),duo(0,t-9.35)]:[isWork?work(t-4.5):chat(t)];
  const z=ui.zoom?(pair?1.11:1.44):1;
  const ox=(1-z)*(isWork?365:pair?450:532),oy=ui.zoom?(pair?-10:-57):0;
  c.save();c.translate(ox,oy);c.scale(z,z);
  ui.transform={z,ox,oy};
  for(const o of people){
   o.at(()=>{A.hanging(c,o.other);Atelier.drawUpper(c,o.arm)});
   o.paint();
   o.at(()=>Atelier.drawLower(c,o.arm))
  }
  c.restore();
  if(!ui.clean&&!ui.transparent)(ui.paper?letter:overlay)(t);
  c.save();c.translate(ox,oy);c.scale(z,z);
  if(ui.bones)for(const o of people)o.at(()=>{A.debug(c,o.other);A.debug(c,o.arm)});
  c.restore();ui.rigs=people.map(o=>o.arm)
 }
 window.seek=render;
 window.MoonStage={
  render,parameters,read:readPose,
  set(i,values){if(!actors[i])throw RangeError('Unknown character');ui.params[i]={...values};render(now)},
  clear(){ui.params=[{},{}];ui.target=null;ui.drag=null;render(now)},
  get time(){return now},get shots(){return [0,4.5,9.35]}
 };
 window.ready=true;render(0)
}
