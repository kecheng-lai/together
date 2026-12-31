// Recompose the original Moon-v3 first-shot book, instruments and porthole
// on a tall observation-room wall. Only the camera moves over the paper.
function drawObservatory(){
 const cv=document.createElement('canvas'),W=cv.width=1080,H=cv.height=2240;
let seed=71,c;
const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),tau=2*Math.PI;
function grad(g,colors){colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
const G=(x,y,Y,...s)=>grad(c.createLinearGradient(x,y,x,Y),s),R=(x,y,a,...s)=>grad(c.createRadialGradient(x,y,0,x,y,a),s);
function P(d,f,s,w=2){let p=typeof d=='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}return p}
function E(x,y,a,b,f,s,w,t=0){let p=new Path2D;p.ellipse(x,y,a,b,t,0,tau);return P(p,f,s,w)}
function B(x,y,a,b,f,k=6,s,w){let p=new Path2D;p.roundRect(x,y,a,b,k);return P(p,f,s,w)}
function clip(p,fn){c.save();c.clip(p);fn();c.restore()}
const L=(d,s,w)=>P(d,null,s,w);
const D=(x,y,u,v,...s)=>grad(c.createLinearGradient(x,y,u,v),s);
const rnd=(a,b)=>a+r()*(b-a), jitter=n=>rnd(-n,n);
const alpha=(hex,f)=>hex.slice(0,7)+Math.round(Math.min(1,Math.max(0,f))*255).toString(16).padStart(2,'0');
function at(x,y,angle,fn,sx=1,sy=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);fn();c.restore()
}
function wash(x,y,a,b,color,t=0){
 at(x,y,t,()=>E(0,0,a,a,R(0,0,a,color,alpha(color,0))),1,b/a)
}
function offset(d,x,y,s,w){at(x,y,0,()=>L(d,s,w))}
function book(){
 P('M-9 592 L147 563 Q180 562 195 576 Q199 562 244 555 L390 544 L422 663 L228 708 Q119 676 0 713Z','#3d405d','#2d304d',4);
 for(let i=3;i>=0;i--)at(0,i*3,0,()=>{
  P('M-4 585 Q147 546 196 581 Q227 548 378 551 L439 650 Q306 633 231 694 Q156 656 0 694Z',i?'#c8ada2':D(115,640,281,578,'#fff3df','#ebd1bd','#ffeeda'),'#ad9189',1.4)
 });
 L('M196 581 Q217 639 231 694','#a87f70',3);
 for(let i=0;i<12;i++){
  offset('M42 602 Q115 579 174 600',i*2,i*6,'#79576370',1);
  L('M'+[42+i*12,602-11*Math.sin(i*.27)]+'l25 65','#7854636f',1.2)
 }
 E(282,609,36,29,'#d2beb4','#977a75',1.7,.28);
 for(let i=0;i<35;i++)E(260+r()*42,593+r()*27,2+r()*6,1+r()*3,'#81717b55',null,1,.24);
 L('M21 687 L169 664','#353650',9);L('M44 680 L129 667','#d5ab78',3);
 B(-9,627,120,96,G(0,626,720,'#676d88','#4e526e'),7);
 E(49,626,61,7,'#343450','#aaa0ae',2);
 clip(B(-10,530,130,104),()=>{
  for(let [x,y,u,col] of [[18,572,1,'#4b3952'],[44,569,35,'#dfa16c'],[63,546,67,'#463955'],[81,554,99,'#e8ac60']]){
   let d='M'+[x,640]+'L'+[u,y];L(d,col,8);offset(d,-2,0,'#fff7d980',1.4)
  }
 });
}
function windowView(){
 E(1610,265,364,339,D(1300,180,1640,620,'#a4b1ce','#485172','#838eaf'),'#dce1f0',20);
 E(1610,265,349,326,null,'#e6eaf558',3);
 clip(E(1610,265,317,298,G(0,0,560,'#10142c','#1b2446','#43557b'),'#242d49',18),()=>{
  for(let i=0;i<186;i++){
   let x=1300+r()*620,y=r()*420,a=.4+r()**3*1.45;
   if(a>1.3)wash(x,y,a*4,a*4,'#a2bfff69');
   E(x,y,a,a,alpha('#fffbef',rnd(.4,1)))
  }
  wash(1544,216,82,82,'#7abaff55');
  at(1544,217,-.65,()=>{
   clip(E(0,0,35,35,G(0,-35,35,'#fbffff','#a2d6ff','#4877c2','#192957','#1d2444')),()=>{
    for(let [x,y,w] of [[-14,-17,24],[12,-10,19],[22,4,16],[-11,-2,19],[-32,-9,13],[6,-24,19]]){
     for(let i=0;i<34;i++)E(x+jitter(w*.7),y+jitter(5),rnd(1,8),rnd(.4,2.8),'#f3fbff92',null,1,jitter(.4))
    }
    E(0,0,34,34,null,G(0,-36,14,'#fcffff','#d8f5ff00'),3);
    wash(1,31,55,41,'#152044ca')
   })
  });
  clip(E(1780,600,636,300,G(0,300,550,'#f6f6ff','#a9b8d6','#d8dcf0'),'#eef3ff',5),()=>{
   for(let i=0;i<325;i++){
    let x=rnd(1280,1950),y=rnd(307,572),a=r()**3*48+3,b=a*rnd(.17,.31);
    at(x,y,-.15+jitter(.08),()=>{
     E(0,0,a,b,'#e8ebfa7f');
     E(-1,1,a*.95,b*.87,G(0,-b,b,'#566699aa','#7689b8a6','#adbadd87'));
     if(a>17)L('M'+[-a,0]+'q'+[a*.7,-b*1.75,1.6*a,-b*.66],'#f9f8ff99',2)
    })
   }
  })
 })
 for(let t of [.3,.82,1.34,1.86,2.38,2.9,3.42,3.94,4.46,4.98,5.50,6.02]){
  let x=1610+343*Math.cos(t),y=265+317*Math.sin(t);
  E(x,y,9,9,G(0,y-7,y+7,'#e3e3ea','#a3a0aa'),'#364562',2);L('M'+[x-3,y+5]+'l6 -10','#666782',2)
 }
}
function instruments(){
 B(-20,195,465,390,'#8796b4',15,'#d4dcf2',8);
 [68,35,44,62,80,74].forEach((h,i)=>{
  B(63*i,195-h,42,h,G(0,195-h,195,'#c6ccda','#535770'));B(63*i,205-h,42,7,'#ffdfaa')
 });
 for(let y of [231,421]){
  B(-23,y,425,161,'#394565',14,'#bac7e0',7);
  B(54,y+15,218,130,G(0,y+14,y+142,'#172d46','#215171','#1c3751'),21,'#131f3c',8);
  for(let j=0;j<11;j++)L('M'+[73+j*18,y+24]+'v102','#b7ffff1a',1);
  for(let i=0;i<3;i++)B(285+i*35,y+31,21,11,'#8ce4f5');
  E(316,y+97,29,29,D(296,y+71,342,y+119,'#e4d8d0','#86879b','#585971'),'#26304d',5);
  L('M316 '+(y+97)+'l10 -14','#fff7ec',4)
 }
 for(let i=0;i<3;i++)E(160,309,78-i*20,29-i*7,null,'#77cfe0',3,-.24);
 E(181,303,9,9,'#defcff');
 for(let x=63;x<263;x+=3){
  let h=3+r()*6+Math.pow(Math.abs(Math.sin(x*.14)),16)*rnd(17,41);B(x,496-h,2.5,h*2,'#68d7e6')
 }
 P('M-5 410 Q83 399 137 489 L-5 507',D(28,421,74,502,'#504f67','#998584','#eac08f'),'#4e4054',2);
 E(41,497,96,12,'#ffeabc',null,1,-.11);E(71,494,16,7,'#fffef6');
 book();wash(68,508,140,121,'#ffce8272')
}
// Cotton paper relief and two grain directions, derived from V2's paper pass.
let relief;
function paper(p){
 let src=new Uint8ClampedArray(p);
 if(!relief){
  let noise=new Float32Array(W*H);
  for(let i=0;i<noise.length;i++)noise[i]=r()-.5;
  relief=new Float32Array(W*H*3);
  for(let y=0,i=0;y<H;y++)for(let x=0;x<W;x++,i++){
   let a=0,b=0;
   for(let k=-6;k<=6;k++){
    a+=noise[i+Math.round(k*.89)*W-k]||0;
    b+=noise[i+k*W+Math.round(k*.57)]||0
   }
   relief[i*3]=noise[i]*17+a*8.4+b*2.4;
   relief[i*3+1]=.31*a;relief[i*3+2]=.31*b
  }
 }
 for(let i=0;i<W*H;i++){
  let j=i*4,dx=relief[i*3+1],dy=relief[i*3+2];
  let x=(i%W===0||i%W===W-1)?j:j+(dx<0?-4:4),y=j+(dy<0?-W*4:W*4);
  let g=relief[i*3]*(1.18-src[j]*.0033);
  for(let n=0;n<3;n++){
   let v=src[j+n],t=v+((src[x+n]??v)-v)*Math.abs(dx)*.61+((src[y+n]??v)-v)*Math.abs(dy)*.61;
   p[j+n]=t+g+(255-t)*.062
  }
 }
}
 c=cv.getContext('2d',{willReadFrequently:true});
 c.lineCap='round';c.lineJoin='round';
 B(-5,-5,W+10,H+10,G(0,0,H,'#354363','#8b98b8','#384260','#252a45'));
 for(let i=-120;i<W;i+=284){
  B(i,102,277,995,'#33416732',24,'#bdcde07f',5);
  B(i+7,110,263,978,null,20,'#20233966',3);
  for(let x of [i+28,i+249])E(x,137,6,6,'#606c8a','#a9bdd6',2)
 }
 B(-20,11,1120,69,G(0,10,80,'#8894b3','#313953'),20,'#272943',9);
 for(let i=0;i<4;i++){
  B(65+266*i,37,188,20,'#cbc1b8',9,'#1f2a42',5);
  B(72+266*i,40,174,12,'#fff1cb');
  wash(162+266*i,63,150,136,'#efd79d51')
 }
 for(let j=0;j<5;j++)B(80,163+j*14,244,6,'#263759',3,'#acb6ca',1.5);
 // Desk and the two curved monitor housings.
 B(-30,991,W+60,680,G(0,990,1640,'#81798b','#374262','#19213e'),40,'#ccd1db',9);
 for(let i=0;i<2;i++){
  B(40+540*i,1051,476,432,'#293956',16,'#d9d8de',7);
  for(let j=0;j<8;j++)B(68+540*i,1090+40*j,312,8,'#657393',3)
 }
 at(-62,230,0,instruments,1.15,1.15);
 at(835,394,0,()=>{c.translate(-1610,-265);windowView()},.94,.97);
 wash(793,366,480,452,'#9bb2ff1d');
 wash(122,836,370,494,'#ffd99144');
 B(-45,1055,1170,49,G(0,1055,1104,'#c4b3aa','#6a6383','#473e56'),7,'#27304c',6);
 // A clipped observation sheet pinned between the workstations.
 at(430,492,-.114,()=>{
  B(-77,-89,153,204,'#27304b55',4);B(-84,-94,153,200,'#f3d6ad',5,'#88575a',2);
  B(-39,-107,76,25,'#ffeab2ae',2);
  for(let i=0;i<5;i++)L('M-68 '+(18+i*14)+'h'+(73+r()*42),'#654b555c',3);
  for(let i=0;i<3;i++){
   E(-48+i*48,-38,17,17,'#495171');
   E(-43+i*48,-41,5+i*5,15,'#ffeac2')
  }
 });
 const pixels=c.getImageData(0,0,W,H);paper(pixels.data);c.putImageData(pixels,0,0);
 // The tabletop has its own depth. Draw it only once, including the paper
 // grain, mug and open log, then let the camera reveal it from below.
 const desk=document.createElement('canvas');
 desk.width=W;desk.height=744;
 c=desk.getContext('2d',{willReadFrequently:true});c.lineJoin=c.lineCap='round';
 B(-10,212,1100,550,G(0,212,711,'#d8a477','#bc896b','#85625a','#56485b'),12,'#50394b',5);
 L('M0 219H1080','#ffe4ab',8);
 for(let i=0;i<270;i++){
  const y=rnd(231,740),x=rnd(-220,1080);
  L('M'+[x,y]+'q90 -3 '+[rnd(85,440),jitter(3)],i%3?'#71342924':'#ffe0b637',rnd(.6,3))
 }
 for(const y of [361,571]){L('M0 '+y+'H1080','#623a4499',3);L('M0 '+(y+3)+'H1080','#ffe3bc66',2)}
 // A notebook with a lunar sketch, and a pencil laid across the facing page.
 at(288,339,.102,()=>{
  E(0,57,367,96,'#52283a42');
  P('M-360 -59Q-202 -94 2 -51Q114 -99 287 -92L347 84Q169 82 11 133Q-223 65 -399 128Z','#453451','#513540',6);
  for(let k=4;k>=0;k--)at(0,k*4,0,()=>{
   P('M-361 -83Q-185 -127 0 -70Q109 -119 270 -104L335 58Q103 64 11 109Q-221 41 -391 100Z',
    k?'#cfaf98':D(-100,128,22,-98,'#ffe3bc','#fff5de','#f6d5b4'),'#85574d',2)
  });
  L('M0 -70Q-14 -49 11 111','#b5826d',3);
  E(143,-13,59,42,'#c6b5ac','#8a7582',1.8,-.25);
  for(let i=0;i<54;i++)E(142+jitter(45),-12+jitter(24),rnd(2,9),rnd(2,6),'#685b733d',null,0,-.4);
  for(let i=0;i<10;i++)offset('M-248 -72Q-109 -79 -32 -48',-i,i*12,'#8f696869',1.7);
  for(let i=0;i<15;i++)offset('M-247 -70l-9 108',14*i,i*1.1,'#6f616b58',1.5);
  at(174,337,-.52,()=>{
   B(-80,-304,242,16,'#6644355e');
   B(-80,-308,242,14,'#c27c38',3,'#68414b',2);L('M-76 -305h231','#ffe0a2',4);
   P('M-80 -308l-36 7 36 7Z','#ebc693','#7c5646',2);
   P('M-103 -304l-14 3 14 3Z','#3d3447')
  })
 });
 at(870,214,0,()=>{
  E(15,137,174,38,'#65353a61');
  E(102,31,58,62,null,'#443148',28);E(102,31,58,62,null,'#c7b5ac',21);
  E(103,29,62,65,null,'#ffedca',5);
  const shell=P('M-103 -45Q-100 78 -87 111C-75 149 71 147 87 112Q100 67 103 -45Z',
   D(-98,3,102,39,'#ceb39e','#fff0ce','#f1d7bc','#a1888a'),'#67424a',4);
  clip(shell,()=>{
   E(0,-49,112,52,null,'#49597c',10);
   E(-21,64,39,39,'#384a71');
   E(-10,55,31,31,'#f8dcb3');
   P('M8 33l5 15 15 5-15 5-5 15-5-15-15-5 15-5Z','#d28b3c','#92604c',1.5);
   E(-15,49,3,3,'#fff8e2')
  });
  E(0,-45,103,40,'#fff2d8','#454366',6);
  clip(E(0,-45,94,32,'#ac8173'),()=>{
   E(2,-29,94,38,G(0,-68,-5,'#482530','#8b4934','#ba6d43'));
   L('M-69 -46Q-50 -60 -4 -58','#ffc892b0',3)
  })
 });
 const im=c.getImageData(0,0,W,desk.height);
 for(let i=0;i<im.data.length;i+=4){
  const v=relief[i/4*3];
  for(let z=0;z<3;z++)im.data[i+z]+=v*.9
 }
 c.putImageData(im,0,0);
 return {wall:cv,desk}
}
