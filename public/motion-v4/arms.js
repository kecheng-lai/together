// Moon Arms · a two-link chain in portrait units. z points at the viewer.
// pole chooses the elbow side. Projecting the solved chain keeps the reach
// short when the elbow comes toward the lens, without shortening the bones.
const MoonArms=(()=>{
const add=(a,b)=>a.map((v,i)=>v+b[i]),mul=(v,k)=>v.map(x=>x*k),sub=(a,b)=>add(a,mul(b,-1));
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0),mag=a=>Math.sqrt(dot(a,a));
const unit=v=>mul(v,1/(mag(v)||1)),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function solve(s,goal,pole,a=605,b=554){
 let v=sub(goal,s),d=mag(v),e=d<1e-6?[0,0,1]:unit(v);
 d=clamp(d,Math.abs(a-b)+.001,a+b-.001);
 const along=(a*a-b*b+d*d)/(2*d),alt=Math.sqrt(Math.max(0,a*a-along*along));
 let normal=sub(pole,mul(e,dot(e,pole)));
 if(mag(normal)<.0001){
  const fallback=Math.abs(e[1])>.95?[1,0,0]:[0,1,0];
  normal=sub(fallback,mul(e,dot(e,fallback)))
 }
 return {s,e:add(s,add(mul(e,along),mul(unit(normal),alt))),w:add(s,mul(e,d)),goal}
}
function shoulder(m,p,side){
 // Same ribcage transform as MoonActor.draw. Keep the attachment on the shoulder seam.
 const [x,y]=m.neck,air=p.breath-.4,u=540+side*318-x,v=1016-y;
 return [x+p.side*36+(1+.011*air+.026*p.lean)*u-p.side*.077*v,
 y-8.4*air+p.lean*3+p.side*.032*u+(1+.014*air+.018*p.lean)*v,0]
}
const line='#422837',edge='#2a2236';
function grad(g,...cols){cols.forEach((v,i)=>g.addColorStop(i/(cols.length-1),v));return g}
function paint(c,path,fill,stroke,width=2){
 const p=typeof path=='string'?new Path2D(path):path;
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
 return p
}
function fabric(){
 const can=document.createElement('canvas');can.width=can.height=192;
 const c=can.getContext('2d');let seed=225;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<4600;i++){
  let x=r()*192,y=r()*192,h=1+r()*12;
  c.strokeStyle=i%3?'rgba(234,201,217,'+r()*.21+')':'rgba(14,7,31,'+r()*.62+')';
  c.lineWidth=.4+r()*1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+h*(i%4?-.85:.8),y+h);c.stroke()
 }
 for(let x=0;x<192;x+=8)for(let y=0;y<192;y+=6){
  c.strokeStyle='#e6d4ff27';c.lineWidth=1.4;c.beginPath();c.moveTo(x,y);c.lineTo(x+3,y+4);c.lineTo(x+5,y);c.stroke()
 }
 return can
}
let textile=null, wool=null;
function cuffBand(c){
 const dye=grad(c.createLinearGradient(-62,0,62,0),'#1f1d35','#4b4760','#39354c','#211b33');
 const g=grad(c.createLinearGradient(-62,0,62,0),'#91643b','#fff2b9','#e3b675','#ffe9a2','#98643a');
 paint(c,'M-64 -68Q-1 -47 64 -68L61 -4Q0 16 -60 -3Z',dye,edge,3.2);
 for(let j=-56;j<60;j+=6)paint(c,'M'+j+' '+(-53-j*j*.0024)+'l-1 53',null,'#c2bcd542',1.8);
 paint(c,'M-62 -57Q-2 -36 62 -57',null,'#accaef57',1.7);
 paint(c,'M-61 -24Q-1 -4 61 -24',null,g,4.5);
 paint(c,'M-61 -33Q-2 -13 61 -33',null,g,1.6);
 c.save();c.translate(0,-19);
 paint(c,'M-13 0L-4 -4L0 -14L4 -4L13 0L4 4L0 13L-4 4Z','#ffda88','#473243',1.9);
 c.restore()
}
function piece(c,p,q,fore,straight=false){
 const dx=q[0]-p[0],dy=q[1]-p[1],L=Math.max(2,Math.hypot(dx,dy));
 c.save();c.translate(...p.slice(0,2));c.rotate(Math.atan2(-dx,dy));
 const w=fore?85:104,t=fore?70:82;
 const lit=dy>0;
 c.lineJoin='round';c.lineCap='round';
 const dye=grad(c.createLinearGradient(-w,0,w,0),...(lit?['#312b40','#5e566f','#443d5d','#363149','#262037']:['#241e36','#423b5a','#47425b','#5f5469','#3b304a']));
 c.beginPath();c.moveTo(-w,0);
 if(fore&&straight)c.bezierCurveTo(-w,-w*.25,w,w*.12,w,0);
 else c.bezierCurveTo(-w,-w*1.24,w,-w*1.26,w,0);
 if(fore)c.bezierCurveTo(w*1.125,L*.21,w*1.02,L*.4,t*1.1,L*.56);
 else c.bezierCurveTo(w*1.08,L*.22,w*.96,L*.4,t*1.13,L*.56);
 c.quadraticCurveTo(t*1.12,L*.64,t*.96,L*.71);
 c.quadraticCurveTo(t*1.1,L*.78,t*.95,L*.89);
 if(fore){
  c.quadraticCurveTo(t,L-7,t*.75,L);c.quadraticCurveTo(0,L+19,-t*.75,L)
 }else{
  c.bezierCurveTo(t*1.15,L+118,-t*1.16,L+119,-t,L*.91)
 }
 c.quadraticCurveTo(-t*1.125,L*.76,-t,L*.67);
 c.quadraticCurveTo(-w*1.04,L*.55,-w,L*.38);
 c.quadraticCurveTo(-w*1.06,L*.2,-w,0);c.closePath();
 c.fillStyle=dye;c.fill();c.strokeStyle=edge;c.lineWidth=3.2;c.stroke();
 c.save();c.clip();
 for(const [h,k,a] of [[.17,-1,.58],[.28,1,.43],[.53,-1,.69],[.7,1,.79],[.86,-1,.79]]){
  c.save();c.translate(0,h*L);c.scale(k,a*clamp(L/220,.16,1));
  const fold=grad(c.createLinearGradient(0,-35,0,25),'#0e0b2000','#0e0b2085','#82749466');
  paint(c,'M-120 -39 Q-46 -8 57 51 Q-68 13 -120 3Z',fold);
  paint(c,'M-113 -9 Q-58 8 26 37 Q-26 14 -113 -14Z','#21183599');
  paint(c,'M-108 8 Q-75 10 2 36 Q-51 22 -108 15Z','#e1c8d84f');c.restore()
 }
 if(fore){
  paint(c,'M-93 44Q-54 100 -9 88Q-41 107 -72 97Z','#1c163162');
  paint(c,'M-83 36Q-49 88 -5 86Q-46 98 -83 36Z','#d9cada59');
  paint(c,'M78 104 Q51 51 -33 0Q40 27 75 69Z','#23183572');
  paint(c,'M86 98 Q23 21 -20 11 Q43 51 65 87Z','#a7a1c536');
  paint(c,'M-80 78Q-49 124 -37 220 Q-67 115 -80 100Z','#180d242f');
  paint(c,'M-60 290 Q-59 181 -1 128 Q-48 202 -60 290Z','#cbb5d230');
  c.save();c.translate(0,L);
  paint(c,'M-75 -109 Q-33 -71 21 -82 Q-50 -93 -73 -127Z','#18122c91');
  paint(c,'M-76 -82Q-28 -56 56 -85Q-24 -39 -76 -82Z','#bba7d03b');c.restore()
 }else{
  paint(c,'M-71 2Q-92 80 -23 205 Q-66 79 -71 2Z','#1a132f61');
  paint(c,'M-83 8Q-82 132 -25 209 Q-78 115 -83 8Z','#c2b4d561');
  paint(c,'M75 115Q48 203 29 225Q58 204 75 115Z','#17112a6c');
 }
 c.save();c.globalAlpha=.70;c.fillStyle=c.createPattern(wool||textile||(textile=fabric()),'repeat');c.fillRect(-150,-140,300,L+285);c.restore();
 if(!fore){
  paint(c,'M-89 8Q-30 -50 98 -9',null,'#b6a9c652',3);
  paint(c,'M-95 3Q-30 -58 101 -14',null,'#1f192c9e',3)
 }
 c.restore();
 if(fore){
  c.translate(0,L);cuffBand(c)
 }
 c.restore()
}
// Hand attachments share a wrist socket at 0,0. Thumb at screen right on
// the palmar drawing. The dorsal attachment mirrors that relationship.
const palm='M-43 33 C-41 4 -40 -19 -54 -50 Q-69 -85 -69 -140 Q-70 -152 -74 -165 L-85 -217 C-90 -237 -74 -242 -69 -227 Q-59 -193 -51 -174 Q-45 -164 -44 -176 L-57 -271 C-61 -291 -42 -296 -39 -278 L-17 -184 Q-12 -172 -11 -186 L-16 -300 C-16 -323 6 -323 8 -304 L20 -188 Q23 -174 27 -186 L34 -282 C37 -304 59 -300 58 -281 L57 -202 Q59 -175 55 -151 Q54 -115 55 -96 Q57 -83 69 -102 Q77 -118 92 -130 C105 -141 121 -138 116 -126 C94 -98 97 -83 83 -63 Q72 -42 52 -23 Q40 -6 43 33Z';
const close='M-43 32 C-41 8 -41 -24 -54 -55 C-70 -94 -64 -122 -62 -149 L-64 -219 Q-66 -245 -48 -240 L-43 -265 Q-41 -287 -23 -283 Q-18 -313 -5 -312 Q7 -312 10 -291 L12 -282 Q32 -302 40 -275 L54 -169 Q54 -138 64 -105 C68 -132 76 -153 91 -165 Q107 -176 105 -158 Q97 -134 96 -106 Q97 -57 60 -26 Q42 -7 44 32Z';
const side='M-39 32 Q-35 -11 -44 -64 Q-52 -107 -42 -148 L-32 -218 Q-28 -244 -18 -244 Q-16 -278 -4 -281 Q8 -301 18 -276 L20 -231 Q29 -229 30 -212 L34 -135 Q56 -98 46 -69 Q33 -22 39 31Z';
const point='M-44 32 Q-40 -8 -49 -26 C-64 -47 -75 -79 -76 -105 L-79 -141 Q-77 -162 -59 -161 Q-60 -185 -39 -185 Q-31 -206 -7 -200 L9 -294 C13 -321 40 -317 40 -294 L37 -155 Q39 -129 52 -111 Q72 -114 81 -92 Q88 -75 73 -59 L45 -19 L42 29Z';
function hand(c,kind,sign,phase){
 const open=kind==='open', pointing=kind==='point';
 c.save();c.lineJoin='round';c.lineCap='round';
 c.scale(sign,1);
 if(open)c.transform(1+.045*phase,0,.024*phase,1-.018*Math.abs(phase),0,0);
 const body=kind==='side'?side:open?palm:pointing?point:close;
 const flesh=grad(c.createLinearGradient(-57,-166,71,-115),'#f8c3a8','#ffe8d4','#ffe6ce','#f9c6a5');
 const mask=paint(c,body,flesh,line,3.4);c.save();c.clip(mask);
 let g=grad(c.createLinearGradient(0,-320,0,26),'#ff976153','#ffe0cc00','#f2947735','#b86c5065');
 c.fillStyle=g;c.fillRect(-140,-340,300,410);
 c.globalAlpha=.22;c.fillStyle=c.createPattern(textile||(textile=fabric()),'repeat');c.fillRect(-140,-335,290,380);c.restore();
 paint(c,body,null,'#522b2f',2.2);
 if(kind==='side'){
  paint(c,'M19 -232L18 -155 M-18 -244Q-25 -186 -23 -145 M-4 -281L-4 -167 M26 -129Q38 -103 32 -72 M-29 -92Q-13 -67 -12 -52',null,'#b96f61',2.2)
 }else if(open){
  paint(c,'M55 -101Q10 -84 11 -33 M-47 -134Q-8 -143 33 -114 M-57 -113Q-18 -116 -11 -103 M-27 -14Q-4 -9 12 -11',null,'#b5605168',2.5);
  paint(c,'M-58 -150 Q-56 -95 -33 -71 Q-45 -105 -58 -150Z','#ee967461');
  paint(c,'M66 -94 Q20 -57 38 -23 Q72 -52 81 -87Z','#f489693c');
  for(const [x,y] of [[-67,-194],[-35,-226],[1,-249],[43,-229],[88,-108]]){
   paint(c,'M'+(x-6)+' '+y+'q7 -3 15 0m-13 6q5 -2 11 0',null,'#b8605199',2.1)
  }
 }else if(pointing){
  paint(c,'M-6 -200 Q6 -195 0 -164 Q-12 -113 28 -114 Q40 -116 39 -144 M-39 -185Q-26 -180 -28 -157 Q-34 -113 -5 -118 L2 -122 M-59 -161 Q-50 -161 -51 -145 Q-54 -109 -29 -110 L-21 -118 M-74 -112 Q-66 -100 -48 -110 M47 -113 Q30 -94 3 -94 M37 -164Q29 -148 14 -151',null,'#763d36',2.6);
  paint(c,'M-1 -104Q21 -105 37 -120Q23 -95 -1 -95Z','#cc684c77');
  paint(c,'M14 -290Q26 -295 33 -289L32 -269Q23 -266 13 -271Z','#ffe6d6','#d69079',1.6);
  paint(c,'M9 -238 Q20 -233 32 -237',null,'#a660539f',2.5)
 }else{
  paint(c,'M-48 -240L-39 -146 M-23 -283Q-22 -217 -10 -159 M12 -282L22 -169 M64 -105Q60 -86 55 -79',null,'#965749bd',2.6);
  for(const [x,y] of [[-56,-225],[-33,-266],[-5,-296],[26,-270],[90,-145]]){
   paint(c,'M'+(x-6)+' '+y+'q7 -6 13 0l1 15q-6 4 -13 1Z','#ffe9dd','#db9480',1.6)
  }
  paint(c,'M-46 -124Q-19 -63 -22 -41 M29 -157 Q23 -79 14 -47',null,'#cb836755',2)
 }
 c.restore()
}
// An unbroken outer contour at rest. The crease follows the actual elbow.
function hanging(c,a){
 const {s,e,w,kind,angle}=a;
 c.save();c.translate(w[0],w[1]);c.rotate(angle);c.scale(.8,1.044);
 hand(c,kind,a.sign,0);c.restore();
 c.save();c.translate(s[0],s[1]);c.scale(a.sign,1);
 const x=(e[0]-s[0])*a.sign,y=e[1]-s[1],u=(w[0]-s[0])*a.sign,v=w[1]-s[1];
 const path=new Path2D();
 path.moveTo(-104,0);path.bezierCurveTo(-108,-132,99,-142,105,0);
 path.bezierCurveTo(111,178,x+109,y-236,x+90,y-115);
 path.quadraticCurveTo(x+102,y-74,x+88,y-37);
 path.quadraticCurveTo(x+100,y-6,x+89,y+22);
 path.bezierCurveTo(x+108,y+154,u+68,v-185,u+73,v-132);
 path.quadraticCurveTo(u+85,v-89,u+59,v-39);
 path.quadraticCurveTo(u,v-18,u-60,v-36);
 path.quadraticCurveTo(u-78,v-57,u-70,v-106);
 path.bezierCurveTo(u-72,v-169,x-109,y+129,x-88,y+36);
 path.quadraticCurveTo(x-103,y+4,x-80,y-35);
 path.quadraticCurveTo(x-100,y-57,x-85,y-90);
 path.bezierCurveTo(x-81,y-140,-112,211,-104,0);path.closePath();
 paint(c,path,grad(c.createLinearGradient(-112,17,109,-2),'#251e35','#443c58','#5b516f','#37314c','#39324c'),edge,3.7);
 c.save();c.clip(path);
 c.fillStyle=c.createPattern(wool||textile||(textile=fabric()),'repeat');c.globalAlpha=.65;c.fillRect(-187,-147,530,v+250);c.globalAlpha=1;
 paint(c,'M-93 14Q-44 -8 105 39',null,'#2d223d62',4);
 paint(c,'M-92 21Q-44 -1 105 46',null,'#cfbfd529',3);
 paint(c,'M-67 -12Q-82 135 3 414Q-60 116 -67 -12Z','#17142956');
 paint(c,'M-85 -12Q-20 -56 105 -20L100 -119H-112Z',grad(c.createLinearGradient(0,-92,0,12),'#ffdfc538','#e4a9cb00'));
 paint(c,'M63 53 Q35 255 45 518 Q46 241 73 88Z','#c4b4d13d');
 paint(c,'M-30 95 Q-12 325 -44 441 Q-24 364 -30 95Z','#16132a63');
 c.save();c.setLineDash([5,6]);paint(c,'M79 18Q51 259 59 399',null,'#d5b79557',1.8);c.restore();
 for(let [mx,my,scale,angle] of [[x,y-100,1,.45],[x,y-30,-1,.28],[x,y,1,-.03],[x,y+55,-1,-.25],[x,y+123,1,-.45],[u,v-124,-1,.05],[u,v-90,1,.05]]){
  c.save();c.translate(mx,my);c.scale(scale*.91,.83);c.rotate(angle);
  paint(c,'M-121 -18Q-90 10 89 -23Q-35 20 -121 4Z','#17112c5c');
  paint(c,'M-107 10Q-49 25 21 -1Q-51 12 -107 2Z','#c6bad239');c.restore()
 }
 c.restore();
 c.translate(u,v);c.rotate(.045);
 cuffBand(c);
 c.restore()
}

function drawUpper(c,a){piece(c,a.s,a.e,false)}
function drawLower(c,a){
 const {e,w,kind,angle,handScale=1,sign=1,phase=0}=a;
 c.save();c.translate(w[0],w[1]);c.rotate(angle);c.scale(handScale*(a.turn??1),handScale);
 hand(c,kind,sign,phase);c.restore();
 piece(c,e,w,true,!!a.hanging)
}
function debug(c,a){
 c.save();c.lineWidth=6;c.strokeStyle='#16f4d9';c.shadowColor='#000';c.shadowBlur=5;
 c.beginPath();c.moveTo(a.s[0],a.s[1]);c.lineTo(a.e[0],a.e[1]);c.lineTo(a.w[0],a.w[1]);c.stroke();
 for(let p of [a.s,a.e,a.w]){
  c.beginPath();c.arc(p[0],p[1],p===a.w?18:10,0,Math.PI*2);
  c.fillStyle=p===a.w?'#ffd178':'#10273d';c.fill();c.stroke()
 }
 c.restore()
}
// Extend the half-length portrait below its original crop. Keep shoulder seams
// and both arm roots in the same coordinate system as the knitted jacket.
// Fresh garment plate in the original 1080-unit portrait space.
function tailoring(art,mark){
 const cloth=document.createElement('canvas');cloth.width=1080;cloth.height=2280;
 const z=cloth.getContext('2d');z.translate(0,-580);z.lineCap='round';z.lineJoin='round';
 const G=(x,y,u,v,...cols)=>grad(z.createLinearGradient(x,y,u,v),...cols);
 const R=(x,y,s,...cols)=>grad(z.createRadialGradient(x,y,0,x,y,s),...cols);
 const P=(p,f,s,w=2)=>paint(z,p,f,s,w),L=(p,s,w)=>P(p,null,s,w);
 function at(x,y,k,f){z.save();z.translate(x,y);z.scale(k,1);f();z.restore()}
 function clip(p,f){z.save();z.clip(typeof p==='string'?new Path2D(p):p);f();z.restore()}
 function circle(x,y,r,f,s,w){let p=new Path2D();p.arc(x,y,r,0,7);return P(p,f,s,w)}
 function stitch(p,s,w=1.4,space=[5,5]){z.save();z.setLineDash(space);L(p,s,w);z.restore()}
 const brass=(x,y,r)=>G(x-r,y-r,x+r,y+r,'#88553e','#ffeba6','#c38952','#fff5c0','#835439');
 function button(x,y,r){
  circle(x+1,y+5,r+4,'#150e266f');
  circle(x,y,r,brass(x,y,r),'#422634',1.7);
  circle(x,y,r-3,'#493748','#ffddb7',.9);
  circle(x,y,r-5,G(x,y-r,x,y+r,'#f2d3a1','#ba7d48','#e5ba77'));
  at(x,y,1,()=>{z.scale(r/14,r/14);P('M0 -8L2 -2L7 0L2 2L0 8L-2 2L-7 0L-2 -2Z','#fff4c3','#6d413d',.7)})
 }
 let seed=9083;
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const swatch=document.createElement('canvas');swatch.width=swatch.height=240;
 const t=swatch.getContext('2d');
 for(let k=0;k<2;k++){
  t.lineWidth=1;
  for(let a=-80;a<320;a+=5){
   for(let b=0;b<240;b+=20){
    const x=a+(k?4:0),v=(Math.floor(a/20)%2===0?1:-1);
    t.beginPath();t.moveTo(x,b);t.lineTo(x+v*9,b+9);
    t.moveTo(x+v*9,b+11);t.lineTo(x,b+20);
    t.strokeStyle=k?'#0705204b':'#b9bfdf30';t.stroke()
   }
  }
 }
 for(let j=0;j<7500;j++){
  let x=rand()*240,y=rand()*240,r=4+rand()*15;
  t.beginPath();t.moveTo(x,y);t.lineTo(x+r*(j%4?-.81:1.15),y+r);
  t.strokeStyle=j%3===0?'#fcddb431':'#120d2c37';t.lineWidth=.42+rand()*.8;t.stroke()
 }
 wool=swatch;const twill=z.createPattern(swatch,'repeat');
 function grain(p,alpha=.72){z.save();z.globalAlpha=alpha;P(p,twill);z.restore()}
 const ink='#251d33';
 // Skirt, belt and tucked rollneck.
 const skirt='M218 1770Q150 1885 133 2165L67 2920H1013L942 2165Q921 1885 862 1770Z';
 P(skirt,G(152,1740,840,1780,'#24233a','#4c4150','#29273f','#453c51','#29253b'),ink,3);
 clip(skirt,()=>{
  for(let j=-5;j<=5;j++){
   const x=540+j*72,w=j*24;
   const d='M'+x+' 1790l'+(w-21)+' 1160h'+(51+rand()*28)+'Z';
   P(d,G(x,1770,x+60,2440,'#0e09252c','#1a132cbb','#15152f88'));
   L('M'+x+' 1790l'+(w-21)+' 1160','#a29cb833',2)
  }
  grain(skirt,.48)
 });
 // A continuous knit from collar to waist. The change of light at the roll
 // is a diffuse occlusion across the ribs, without a second horizontal stroke.
 const body='M397 793 Q456 804 539 806 Q620 802 685 790 Q682 859 705 916 L714 1803 H366L374 912 Q399 859 397 793Z';
 P(body,G(389,882,685,890,'#b37d60','#edc099','#ffe5c4','#fff0d6','#ffe9c8','#f1c69f','#b68669'));
 clip(body,()=>{
  z.fillStyle=G(0,799,0,1010,'#fff2d472','#ffe9cb11','#fff2d626','#6c321f10','#9f583c41','#ffe1ac00');
  z.fillRect(351,784,368,260);
  z.fillStyle=G(0,1430,0,1804,'#f3d7bb00','#a5604027','#fff1dd1a','#83483160');
  z.fillRect(360,1415,360,410);
  for(let i=-14;i<=14;i++){
   let x=540+i*15.2,u=540+143*Math.sin(i*.107);
   const d='M'+u+' 768 C'+(u+8)+' 860 '+(x-10)+' 927 '+x+' 1038 S'+(x-11)+' 1397 '+(x-1)+' 1578 Q'+(x+6)+' 1744 '+x+' 1810';
   L(d,'#8c4c393a',7);L(d,'#a36a4b7c',2.1);
   z.save();z.translate(4.3,0);L(d,'#fffdeaab',3.6);z.translate(2.6,0);stitch(d,'#b267463f',2.7,[3,4.3]);z.restore();
   z.save();z.translate(-3.5,0);stitch(d,'#fff4d9af',2.6,[4,5]);z.restore()
  }
  for(let j=0;j<3800;j++){
   let x=370+rand()*330,y=769+rand()*1070;
   L('M'+x+' '+y+'l-6 9',j%2?'#ae765431':'#fffbe75c',1.2)
  }
  P('M419 1555 Q458 1600 574 1612 Q472 1613 419 1591 M627 1652 Q608 1683 474 1700 Q598 1696 670 1659','#83492c25')
 });
 // Retain the original neck, ribbed rim and skin colours, feathering into
 // the new continuous knit well above the old horizontal collar line.
 const origin=document.createElement('canvas');origin.width=498;origin.height=445;
 const oz=origin.getContext('2d');
 oz.drawImage(art.image,art.x-291,art.y-580,art.w,art.h);
 oz.globalCompositeOperation='destination-in';
 oz.fillStyle=grad(oz.createLinearGradient(0,275,0,338),'#fff','#ffffff00');
 oz.fillRect(0,0,498,445);
 clip('M377 614 H697L701 934H371Z',()=>z.drawImage(origin,291,580));
 // Slight shadow below the chin, terminating within the neck.
 clip('M460 648Q474 738 467 788 Q539 807 625 787 Q617 673 631 636Z',()=>{
  z.fillStyle=G(0,687,0,783,'#551f1e48','#ad54321c','#d4734100');z.fillRect(440,650,214,158)
 });
 const belt='M383 1770Q529 1789 695 1770L700 1820Q534 1839 377 1820Z';
 P(belt,G(0,1772,0,1833,'#241e2f','#493038','#261c2c'),ink,2.7);
 stitch('M403 1782Q523 1797 682 1782M402 1812Q539 1828 675 1812','#e3bb866d');
 const buck=new Path2D();buck.roundRect(511,1787,58,38,8);
 L(buck,'#371c25',9);L(buck,brass(540,1807,25),5.2);
 L('M538 1789V1822 M541 1805H573','#eac486',4);
 // Notched lapels, shaped front panels and piped pockets.
 for(const dir of [-1,1])at(540,0,dir,()=>{
  const shell='M142 839 C191 871 242 885 299 910 Q319 979 307 1064 C299 1124 336 1172 319 1261 C306 1355 270 1513 291 1618 Q309 1666 300 1697 C339 1825 381 1914 397 2114 Q262 2142 149 2137 Q105 2135 99 2098 C59 1937 51 1580 59 1348 C64 1180 78 1017 142 839Z';
  P(shell,G(49,1260,350,1282,'#211e37','#3a334d','#463c57','#3c364f','#25233b','#39364c'),ink,3.8);
  clip(shell,()=>{
   for(let [x,y,r,col] of [[256,922,245,'#d5bfd05a'],[134,1177,269,'#b2b7dc28'],[304,1408,218,'#130c2796'],[236,1735,194,'#968ba239'],[302,2018,221,'#120e255c']]){
    z.fillStyle=R(x,y,r,col,col.slice(0,7)+'00');z.fillRect(x-r,y-r,r*2,r*2)
   }
   for(const [x,y,sx,sy,r] of [[305,948,.64,.87,.58],[300,1080,1.3,1.4,-.08],[328,1162,.77,.78,.08],[327,1306,1.07,1.05,.72],[270,1514,.73,.71,-.65],[275,1633,.84,.86,-.18],[286,1690,1.13,.74,.1],[314,1740,1.16,1.48,-.51]]){
    z.save();z.translate(x,y);z.rotate(r);z.scale(sx,sy);
    P('M50 -29 Q-91 43 -151 162 Q-90 66 35 31Z',G(2,0,-95,169,'#100c2180','#180b263c','#100a1a00'));
    P('M36 25 Q-77 79 -147 168 Q-73 64 41 7Z','#bda3b921');
    L('M25 -9 Q-18 13 -106 109','#100d252e',3.5);z.restore()
   }
   grain(shell,.69);
   const seam='M264 902 C253 1038 227 1118 240 1244 S207 1471 251 1630 L287 1784';
   L(seam,'#130e2496',3.2);z.save();z.translate(-4,0);stitch(seam,'#ddcee765',1.65,[6,5]);z.restore();
   L('M173 865Q214 900 301 916','#b7bac59c',3.6);
   stitch('M176 872Q228 908 302 924','#fff0d391',1.8);
   const flap='M123 1811 Q213 1781 326 1743 L337 1822 Q233 1864 135 1889Z';
   z.save();z.translate(0,10);P(flap,'#11082089');z.restore();
   P(flap,G(195,1764,223,1857,'#675c78','#443c55','#2a273d'),ink,3);
   grain(flap,.54);stitch('M130 1815 Q219 1788 320 1754 L328 1815 Q231 1852 142 1878Z','#c8b1c58c',1.6,[6,6]);
   L('M122 1811Q213 1781 326 1743','#15152a',7);L('M123 1815Q218 1785 327 1747','#bc9b75',2.3);
   button(225,1829,12);
   L('M115 2094 Q118 2122 155 2122 Q281 2125 404 2100','#90839699',2.3);
   stitch('M119 2088 Q123 2116 155 2116 Q281 2119 404 2094','#e8dac857',1.9);
   L('M72 1440 Q50 1803 116 2100','#bcb0c064',2.5)
  });
  // Shaded roll on the long lapel; keeps its inner line through the waist.
  const lapel='M135 833 Q188 868 232 905 L184 977 L240 951 C205 1075 101 1235 60 1438 Q53 1107 135 833Z';
  z.save();z.translate(8,13);P(lapel,'#160e2b7f');z.restore();
  P(lapel,G(55,1082,227,1125,'#29253b','#504762','#3b344c','#343145','#63556d'),ink,3);
  grain(lapel,.53);
  L('M136 842Q190 877 222 908L173 989L229 963Q203 1045 147 1144','#c6a576c4',2.3);
  stitch('M134 853Q185 885 214 910L160 1002L219 978 C190 1068 101 1220 66 1395','#f1e1d490',1.8,[5,6]);
  L('M141 850Q94 1003 70 1224','#c1b6c66b',2.4);
  if(dir===1){
   P('M169 1174L293 1140L295 1158L171 1191Z','#292539',ink,2.5);
   L('M170 1175L293 1142','#cfbcc19f',2.4)
  }else{
   L('M162 1040L186 1008','#1a152a',5);stitch('M157 1040L183 1004','#d3ae79',2,[3,3])
  }
  for(const y of [1487,1655,1823]){
   let x=dir<0?89:91;if(y>1790)x=105;
   if(dir<0){L('M'+(x-11)+' '+y+'l34 -2','#141023',5);L('M'+(x-11)+' '+(y+3)+'l34 -2','#ab97a383',2)}
   else button(x,y,15.5)
  }
  const strap='M143 846 C185 963 36 1235 12 1440';
  z.lineCap='butt';
  z.save();z.translate(6,6);L(strap,'#25122f47',29);z.restore();
  L(strap,'#1b1834',25);L(strap,G(120,866,16,1451,'#1e2e4a','#435a7d','#2b436a','#314e78','#1a3054'),21);
  z.save();z.translate(7,0);L(strap,'#a5c8e565',1.7);z.translate(-14,0);stitch(strap,'#b6c4e697',1.7,[5,5]);z.restore()
 });
 // Original pin on the upper chest; extracted on its own layer in the actor.
 if(art.pin)z.drawImage(art.pin.image,art.pin.x,art.pin.y,art.pin.w,art.pin.h);
 return cloth
}

function torso(c,art,p){
 if(!art.tailored)art.tailored=tailoring(art,p.mark);
 c.drawImage(art.tailored,0,580);
 c.save();c.translate(540,1442);c.rotate(-.037+p.roll*.004);
 function box(x,y,w,h,r,col,l){
  const a=new Path2D();a.roundRect(x,y,w,h,r);paint(c,a,col,l,3)
 }
 box(-5,-27,16,54,7,'#ddbd86',edge);
 box(-106,26,230,150,14,'#231a3341');box(-107,18,231,147,14,'#231a334d');
 box(-114,8,228,146,14,grad(c.createLinearGradient(-116,0,113,173),'#d09956','#fff1ca','#e8c081','#fff3c5'),'#352a41');box(-106,16,212,131,10,grad(c.createLinearGradient(-100,20,106,147),'#233757','#35496b','#182a4a'));
  c.save();c.globalAlpha=.14;c.fillStyle=c.createPattern(wool,'repeat');c.fillRect(-103,21,205,119);c.restore();
  for(let [x,y,r] of [[-82,42,1.6],[-29,102,2],[-25,47,1],[72,44,1.6],[-42,52,1.8],[-76,104,1],[50,36,1.5]]){
    c.beginPath();c.arc(x,y,r,0,7);c.fillStyle='#ffeac2';c.fill()
  }
 box(-25,0,50,23,6,grad(c.createLinearGradient(-25,0,25,23),'#bf8661','#fff2bc','#d39d61'),edge);
 box(-16,8,32,4,2,'#74533f');
 c.save();c.translate(-56,74);c.rotate(-.40);
 c.beginPath();c.arc(0,0,29,0,7);c.fillStyle='#ffe0a6';c.fill();
 c.beginPath();c.arc(10,-5,24,0,7);c.fillStyle='#253653';c.fill();
 paint(c,'M13 -10L16 -2L24 1L16 4L13 13L10 4L1 1L10 -2Z','#ffcd78');
 c.restore();
 c.textAlign='left';c.fillStyle='#fff0ca';c.font='bold 22px Georgia,serif';c.fillText(p.mark||'CHAT',-7,78);
 c.font='13px sans-serif';c.fillText('L U N A   /   0'+(p.mark==='WORK'?'2':'1'),-7,103);
 box(-82,121,164,2,1,'#f6c079');c.restore()
}

return {prepare(art){if(!art.tailored)art.tailored=tailoring(art)},solve,shoulder,hanging,drawUpper,drawLower,debug,torso}
})();
