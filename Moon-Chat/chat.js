// 同行 · 小Chat · 月球观测站 | Canvas 2D, no external assets
// Coordinates in the drawing below are centred on x=450. Logical canvas
// 1080 by 1350, including left +90 and top +16. Each plate has its own seed.
const ChatPortrait=(()=>{
'use strict';
const width=1728,height=2160,zoom=1.6,headX=-14;
let seed,c;
const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296),tau=2*Math.PI;
function grad(g,colors){colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g}
const G=(x,y,Y,...s)=>grad(c.createLinearGradient(x,y,x,Y),s),R=(x,y,a,...s)=>grad(c.createRadialGradient(x,y,0,x,y,a),s);
function P(d,f,s,w=2){let p=typeof d=='string'?new Path2D(d):d;if(f){c.fillStyle=f;c.fill(p)}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke(p)}return p}
function E(x,y,a,b,f,s,w,t=0){let p=new Path2D;p.ellipse(x,y,a,b,t,0,tau);return P(p,f,s,w)}
function B(x,y,a,b,f,k=6,s,w){let p=new Path2D;p.roundRect(x,y,a,b,k);return P(p,f,s,w)}
function clip(p,fn){c.save();c.clip(p);fn();c.restore()}
const L=(d,s,w)=>P(d,null,s,w);
const D=(x,y,u,v,...s)=>grad(c.createLinearGradient(x,y,u,v),s);
const ink='#50323a',brown='#70443d',edge='#372434',tauHalf=Math.PI;
const rnd=(a,b)=>a+r()*(b-a), jitter=n=>rnd(-n,n),mix=(a,b,t)=>a+(b-a)*t;
const alpha=(hex,f)=>hex.slice(0,7)+Math.round(Math.min(1,Math.max(0,f))*255).toString(16).padStart(2,'0');
function at(x,y,angle,fn,sx=1,sy=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(sx,sy);fn();c.restore()
}
function wash(x,y,a,b,color,t=0){
 at(x,y,t,()=>E(0,0,a,a,R(0,0,a,color,alpha(color,0))),1,b/a)
}
function offset(d,x,y,s,w){at(x,y,0,()=>L(d,s,w))}
// Sample a chain of cubics by arc length. The last two columns are the
// unit normal. Stroke pressure and tonal breaks are functions of distance.
function curve(a){
 let rows=[],distance=0;
 for(let i=0;i<a.length-2;i+=6){
  let [x,y,u,v,h,k,X,Y]=a.slice(i,i+8);
  let steps=Math.max(8,Math.ceil((Math.hypot(u-x,v-y)+Math.hypot(h-u,k-v)+Math.hypot(X-h,Y-k))/5));
  for(let n=i?1:0;n<=steps;n++){
   let t=n/steps,z=1-t;
   let px=x*z*z*z+3*u*z*z*t+3*h*z*t*t+X*t*t*t,py=y*z*z*z+3*v*z*z*t+3*k*z*t*t+Y*t*t*t;
   let dx=z*z*(u-x)+2*z*t*(h-u)+t*t*(X-h),dy=z*z*(v-y)+2*z*t*(k-v)+t*t*(Y-k);
   let len=Math.hypot(dx,dy)||1;
   if(rows.length)distance+=Math.hypot(px-rows.at(-1)[0],py-rows.at(-1)[1]);
   rows.push([px,py,distance,-dy/len,dx/len])
  }
 }
 for(let q of rows)q[2]/=distance;
 rows.len=distance;return rows
}
function profile(width,t){
 if(typeof width==='number')return width*Math.pow(Math.sin(Math.PI*t),.65);
 let x=t*(width.length-1),i=Math.min(width.length-2,x|0);
 return mix(width[i],width[i+1],(1-Math.cos(Math.PI*(x-i)))*.5)
}
function strip(rows,w,mid=0,from=0,to=1,rough=0){
 let p=new Path2D(),back=[],first=true;
 for(let [x,y,t,n,m] of rows){
  if(t<from||t>to)continue;
  let u=(t-from)/(to-from),a=(typeof w==='function'?w(t,u):profile(w,u))*.5;
  let d=(typeof mid==='function'?mid(t,u):mid)+(rough?jitter(rough):0);
  let X=x+n*(d+a),Y=y+m*(d+a);
  if(first){p.moveTo(X,Y);first=false}else p.lineTo(X,Y);
  back.push([x+n*(d-a),y+m*(d-a)])
 }
 for(let i=back.length-1;i>=0;i--)p.lineTo(...back[i]);
 if(!first)p.closePath();return p
}
function pen(a,w,f,rough=.12){return P(strip(curve(a),w,0,0,1,rough),f)}
function shade(rows,width,color,offset=0){
 for(let i=1;i<=9;i++)P(strip(rows,t=>profile(width,t)*i/9,offset),color)
}
// Short broken strokes, clipped to individual materials.
function hatch(shape,x,y,w,h,count,direction,len,dark,light,weight=1){
 clip(shape,()=>{
  for(let j=0;j<14;j++){
   let p=new Path2D();
   for(let i=j;i<count;i+=14){
    let X=x+w*r(),Y=y+h*r(),a=direction+jitter(.14),l=rnd(.3,1.45)*len;
    p.moveTo(X,Y);p.lineTo(X+Math.cos(a)*l,Y+Math.sin(a)*l)
   }
   P(p,null,j%3?dark:light,rnd(.55,1.55)*weight)
  }
 })
}
// Pencil contours have two small broken secondary strokes on the shadow side.
function contour(d,tone,weight=2.8){
 L(d,tone,weight);
 offset(d,.96,1.05,alpha(tone,.34),1.1);
 offset(d,-1.18,-.7,alpha(tone,.31),1.25)
}
function line(a,w=2.3,col='#523135'){
 const path=curve(a);
 P(strip(path,w,0,0,1,.26),col);
 P(strip(path,Math.max(.85,w*.35),1.4,.09,.97,.36),alpha(col,.32))
}
// Coloured pencil on a shared paper surface. Hair is blocked in with a
// translucent side stroke, then combed with small bundles of pencil marks.
// The light falls across multiple groups and never rides an individual edge.
function hairLine(a,w=3,lum=.7){

 const q=curve(a),phase=rnd(0,tau);
 let amp=Math.min(1.4,q.len*.003);
 let d=t=>amp*Math.sin(t*16+phase)*Math.sin(t*4);
 let wide=t=>profile(w,t)*(.6+.15*Math.sin(t*12+phase)+.08*Math.sin(t*22));
 P(strip(q,wide,d,0,1,.34),'#30191bd6');
 P(strip(q,w*.34,t=>d(t)+Math.sin(t*6+phase)*2.54,.09,.82,.39),'#44252b7c');
 if(w>3.3){
  P(strip(q,1.35,t=>d(t)+Math.sin(t*9+phase)*4,.23,.91,.43),alpha('#55322a',lum*.69));
  P(strip(q,1.2,t=>d(t)+Math.sin(t*9+phase)*1.9,.21,.66,.46),alpha('#deb291',lum*.55))
 }
}
function hairTooth(canvas){
 // A low-frequency value field connects the roots and shadows. A separate,
 // finer field varies pigment density along the diagonal grain of the paper.
 let ctx=canvas.getContext('2d'),img=ctx.getImageData(0,0,width,Math.floor(zoom*850));
 const {data:p}=img, n=width*img.height;
 seed=30227;
 let tex=new Float32Array(n);
 for(let i=0;i<n;i++)tex[i]=r()-.5;
 const levels=[];
 for(let size of [110,39,14,5]){
  const stride=(width/size|0)+2;
  const cells=Float32Array.from({length:stride*((img.height/size|0)+2)},()=>r()-.5);
  levels.push((x,y)=>{
   let X=x/size,Y=y/size,u=X%1,v=Y%1,j=(X|0)+(Y|0)*stride;
   return mix(mix(cells[j],cells[j+1],u),mix(cells[j+stride],cells[j+stride+1],u),v)
  })
 }
 for(let i=0;i<n;i++){
  let j=i*4;
  if(!p[j+3]||p[j]>187)continue;
  let X=i%width,Y=i/width|0,x=X/zoom-540,y=Y/zoom-16;
  let grain=0;
  for(let k=-5;k<=5;k++)grain+=tex[i+k*(width-1)]||0;
  let dry=Math.max(0,tex[i]*1.3+grain*.39-.19);
  let v=levels[0](X,Y)*13+levels[1](X,Y)*11+levels[2](X,Y)*9+levels[3](X,Y)*9;
  let diffuse=Math.max(0,1-((x+170)/173)**2-((y-208+.38*(x+170))/91)**2);
  let bounce=Math.max(0,1-((x-175)/147)**2-((y-171-.45*(x-175))/56)**2);
  let root=Math.max(0,1-(x/79)**2-((y-155)/67)**2);
  let m=(1.6*dry*dry+dry)*12+v+diffuse*10+bounce*5-root*9+2;
  p[j]+=m;p[j+1]+=m*.94;p[j+2]+=m*.86
 }
 ctx.putImageData(img,0,0)
}
function lock(a,width,light=1,side=-1){
 let q=curve(a),w=t=>profile(width,t),max=Math.max(...width);
 let mass=strip(q,w,0,0,1,.4);
 let tone=G(0,24,692,'#452a2ada','#412726c9','#392327df','#311e24d9','#2f1c20d0','#332121d1');
 c.save();c.globalAlpha=max<24?.57:.94;P(mass,tone);c.restore();
 // Follow the local tangent. Bristles share pressure, not identical paths.
 const drift=rnd(0,6),strength=rnd(.86,1.21)*light;
 const mid=t=>Math.sin(t*6+drift)*.16;
 c.save();c.clip(mass);
 for(let j=0;j<4;j++){
  let d=rnd(-.38,.38),f=rnd(3,7);
  P(strip(q,t=>w(t)*rnd(.37,.6),t=>(d+.08*Math.sin(f*t))*w(t),0,1,.7),
     j<2?'#21131926':alpha('#9b5d48',.12*strength))
 }
 c.restore();
 for(let j=0;j<max*.23+4;j++){
  let pos=rnd(-.52,.52),phase=rnd(0,tau),freq=rnd(4,12),drift=jitter(.13);
  let q0=r()**1.5*.79,q1=Math.min(1,q0+rnd(.21,.87));
  let pale=r()<.43;
  let scale=rnd(.55,1.17);
  for(let k=0;k<rnd(2,5);k++){
   let start=Math.max(0,q0+jitter(.13)),end=Math.min(1,q1+jitter(.13));
   let shift=jitter(.051),f=(freq+jitter(1.1)),h=rnd(-2.1,2.1);
   let d=t=>w(t)*(pos+shift+Math.sin(t*f+phase)*.064+drift*t)+h;
   let color=pale?alpha('#bf8266',rnd(.14,.39)*strength*scale):alpha('#1d0f15',rnd(.21,.51));
   P(strip(q,rnd(.65,2.9),d,start,end,.55),color)
  }
 }
 // Short marks catch light where the outer waves turn across the crown.
 for(let i=0;i<q.len*(max+24)/276;i++){
  let t=r()*.97,[x,y]=q[t*(q.length-1)|0],pos=rnd(-.5,.5),k=jitter(.072);
  let beam=Math.max(0,1-((x-273)/158)**2-((y-209+.36*(x-273))/76)**2);
  let secondary=Math.max(0,1-((x-632)/153)**2-((y-173-.49*(x-632))/67)**2);
  let bright=r()<.54;
  let weight=rnd(.82,3.3);
  let deposit=bright?alpha('#f1b68c',rnd(.12,.38)*strength*(.94+beam+secondary*.63)):alpha('#170e13',rnd(.22,.59));
  let end=Math.min(1,t+rnd(11,65)/q.len);
  P(strip(q,weight,(s,u)=>(pos+k*u)*w(s),t,end,.74),deposit)
 }
 // Scumbled edge. Skip a few hairs so adjacent locks can merge in the dark.
 for(let k=0;k<3+(max>30?3:0);k++){
  let pos=(k%2?1:-1)*rnd(.35,.55),phase=rnd(0,tau),freq=rnd(6,11);
  let fiber=t=>pos*w(t)+Math.sin(phase+t*freq)*rnd(2.5,4.4)+3.8*Math.sin(t*4);
  let start=rnd(.06,.61),end=rnd(.92,1.04);
  P(strip(q,rnd(.87,2.38),fiber,start,end,.29),
   k===1?alpha('#e4a481',.32*light):alpha('#341f24',rnd(.37,.75)));
 }
 // Partial contour strokes, feathered into the next group.
 for(let s of [-1,1]){
  for(let j=0;j<3;j++){
   let a=r()*.68, b=Math.min(1,a+rnd(.22,.72)), d=rnd(.44,.53);
   P(strip(q,rnd(.84,2.6),t=>s*w(t)*(d+.04*mid(t)),a,b,.46),'#2d191f83')
  }
 }
}
function locks(rows){for(const [a,w,light,side] of rows)lock(a,w,light,side)}
function loose(rows){for(const [a,w,lum] of rows)hairLine(a,w,lum)}
function wisp(a,w,l){hairLine(a,w,l)}
// The bob ends against the neck. Alternate curved tips in front of and
// behind the shadow mass so that the bands of light break at the ears.
function backHair(){
 P('M302 529 H638 L562 716 Q459 733 357 710Z','#291b21');
 let base=P('M158 493 C143 325 241 98 413 96 C538 72 658 151 719 375 C774 470 756 559 686 617 C640 658 564 703 499 695 Q345 704 236 629 C191 597 148 551 158 493Z',
  G(0,104,710,'#513134','#39222c','#271a22','#281b21','#291b21'),'#3a2127',2.3);
 hatch(base,106,326,690,407,3951,1.18,17,'#290f1428','#b5776227');
 c.save();c.translate(24,0);c.scale(.95,1);
 locks([
  [[334,337,281,462,289,665,409,729],[12,96,90,51,0],.31,1],
  [[320,395,263,509,315,685,372,726],[23,107,97,44,0],.34,1],
  [[278,428,267,586,320,669,344,717],[10,93,52,28,0],.39,-1],
  [[254,422,235,546,223,629,326,728],[23,103,79,26,0],.43,1],
  [[212,368,159,513,200,647,296,709],[7,102,79,49,0],.36,1],
  [[184,393,134,553,184,601,236,663,247,676,257,694,241,713],[23,91,62,37,22,0],.55,1],
  [[214,395,199,540,216,635,285,716],[4,70,54,21,0],.54,1],
  [[184,350,177,416,62,520,153,614],[20,73,56,30,0],.51,1],
  [[221,330,151,467,98,605,207,678],[9,101,93,57,0],.6,1],
  [[231,380,174,503,113,569,187,643,224,681,247,678,238,712],[5,74,56,31,18,0],.42,1],
  [[289,472,242,604,249,631,318,713],[13,65,52,19,0],.46,1],
  [[331,443,252,548,299,666,356,727],[13,64,59,30,0],.4,1],
  [[314,467,287,566,336,705,404,730],[0,72,52,29,0],.38,1],
  [[625,424,636,547,616,676,547,733],[9,122,87,51,0],.39,-1],
  [[634,417,682,533,635,675,577,722],[12,118,80,39,0],.33,-1],
  [[701,350,773,552,689,641,598,722],[19,115,107,45,0],.4,-1],
  [[694,409,775,517,705,655,628,716],[12,99,74,34,0],.39,-1],
  [[696,412,739,508,725,588,692,627,666,660,645,678,659,713],[9,105,85,42,21,0],.58,-1],
  [[650,508,695,605,668,644,616,717],[12,61,52,22,0],.42,-1],
  [[678,359,732,400,845,486,754,592],[3,76,56,35,0],.6,-1],
  [[724,384,813,544,727,613,664,691],[13,86,73,46,0],.51,-1],
  [[689,354,730,502,830,552,693,683],[11,85,76,45,0],.55,-1],
  [[746,474,792,597,687,643,680,705],[8,55,37,28,0],.64,-1],
  [[629,492,659,583,625,673,554,727],[8,59,45,19,0],.42,-1]
 ]);
 c.restore();
 // Inner tips move in small clusters instead of ending in a single line.
 for(let [x,y,d] of [[218,683,1],[277,707,1],[300,711,1],[343,720,1],[383,726,1],
                        [561,727,-1],[609,716,-1],[633,711,-1],[689,687,-1]]){
  for(let n=0;n<5;n++){
   let X=x+jitter(18),Y=y+jitter(10),k=d*rnd(28,69);
   lock([X-k,Y-157,X-k*1.03,Y-100,X-k*.61,Y-20,X,Y],[1,rnd(6,19),rnd(5,12),0],rnd(.36,.72),d)
  }
 }
 loose([
  [[226,333,146,441,56,515,137,622,152,638,145,581,139,558],3.3],
  [[165,414,147,468,110,611,203,655],5,.54],
  [[191,479,84,601,188,708,215,670],3.4],
  [[198,441,104,625,274,656,226,717],3.3],
  [[248,492,182,598,241,686,286,714],4.2],
  [[299,461,244,576,233,679,324,725],3.9],
  [[285,500,272,578,291,666,376,723],3.8],
  [[695,429,788,555,618,679,668,714],3.8],
  [[742,457,812,554,665,638,687,705],3.1],
  [[742,447,851,573,724,681,695,678],4.7],
  [[741,453,839,595,754,666,734,644],3.6],
  [[692,386,770,471,840,530,756,602],4.8],
  [[719,393,782,435,848,549,784,580],3.2]
 ])
}
const earShape='M28 -28 C14 -62 -39 -86 -53 -52 C-72 -17 -31 55 21 66 Q69 75 61 43Z';
// XiaoChat in the station. The jaw rounds into the cheeks just below the ears.
const faceShape='M269 400 C263 254 345 154 456 151 C610 146 688 283 668 457 C661 511 648 561 629 599 C607 643 533 680 490 692 Q476 696 461 692 C407 678 343 644 319 601 C291 550 266 457 269 400Z';
function face(){
 // The ear contour sits inside the bob, with a triangular fold under the helix.
 for(let [x,y,flip] of [[262,535,1],[670,534,-1]])at(x,y,-.08*flip,()=>{
  let ear=P(earShape,
   D(-20,47,26,-32,'#ffe1c8','#ffcfb2','#f7b191','#e59277'),'#63332f',3.2);
  clip(ear,()=>{
   wash(-32,-34,46,53,'#df71533b');
   wash(-7,-4,29,29,'#b3493549');
   shade(curve([-45,-13,-36,-47,-20,-51,8,-27]),15,'#99413109');
   pen([-45,4,-49,-44,-25,-65,5,-29],[.2,3,4.3,3,0],'#914837');
   pen([-39,-31,-24,-50,-14,-21,1,-14],2.1,'#a74e41');
   pen([-30,11,-35,-25,-5,-25,6,-9],3.15,'#9b4837');
   pen([-48,-9,-46,-39,-31,-50,-11,-45],3.2,'#ffdbb6');
   P('M7 31 Q3 19 12 3 Q20 -5 27 5 Q22 16 36 23 Q24 39 7 31Z',
       D(9,8,14,40,'#b76349','#e38665','#ffc79c'));
   pen([6,28,5,14,11,0,20,1],2.55,'#94432c');
   line([22,3,18,24,29,20,35,25],2.8,'#843b27');
   pen([4,27,8,41,28,39,36,24],1.35,'#a75538');
   pen([1,7,1,29,1,35,16,39],4.2,'#ffe6bc96');
   pen([-55,-18,-52,-60,-37,-73,-3,-55],7,'#ffe3c3ca');
   pen([-27,18,-34,-4,-13,-15,-4,-11],4,'#ffdeaddb');
   pen([-39,26,-38,13,-33,-6,-30,-12],2.15,'#a75641c9');
   hatch(ear,-65,-69,125,145,330,-1.04,13,'#b6513628','#ffe9bc66')
  })
 },flip)

 seed=1759054194;
 let skin=P(faceShape,R(469,462,366,'#ffe7d1','#ffe4cb','#ffdec3','#ffc5a6','#d38e6b'));
 clip(skin,()=>{
  wash(447,524,188,158,'#fff6e24a');
  wash(372,344,102,87,'#ed8e5934');
  wash(558,337,117,94,'#e28a6038');
  wash(434,194,202,110,'#c16b4c5f');
  wash(281,431,70,162,'#bf623a6b',-.24);
  wash(654,405,69,162,'#c6714e67',.25);
  shade(curve([443,186,359,238,324,333,272,462]),65,'#a446290c');
  shade(curve([470,184,526,233,608,325,667,454]),70,'#a04b310a');
  for(let q of [[437,187,423,281,399,349,375,387],[456,192,460,292,429,369,449,392],[475,195,509,268,546,360,478,405],[481,206,570,316,554,371,547,395]])
   shade(curve(q),20,'#bb643007');
  hatch(skin,235,144,490,570,5830,-.94,15,'#ce70411b','#fffee534',.79);
 });
 contour(faceShape,'#62352c',3.05);
 line([319,601,343,644,407,678,461,692],2.7,'#562c29');
 line([490,692,533,680,607,643,629,599],2.65,'#633633');
 wash(472,484,24,36,'#e0774e36');
 pen([466,503,464,507,464,512,464,516],4.8,'#fff4d2e2');
 pen([470,502,471,507,471,515,473,519],[.2,3.9,3.3,0],'#713933');
 E(609,492,2.35,2.55,'#67352f');
}
function cheeks(s,joy=0){
 const high=s===1?14:s===3?8:7*joy;
 clip(new Path2D(faceShape),()=>{
  for(let [x,y,k] of [[342,522,1],[601,516,-1]]){
   at(x,y-high,-.055,()=>{
    wash(0,0,112,74,['#ff855e35','#fc785c77','#ff805e59','#ff795867'][s]);
    wash(-3,10,82,62,s===1?'#ff887b4a':'#fe957521');
    if(joy)wash(0,0,98,57,alpha('#fc785c',joy*.18));
    for(let i=0;i<18;i++){
     let X=-63+i*7.5+jitter(2),Y=jitter(7),size=rnd(31,56)*(1-.00012*X*X);
     let slope=rnd(.53,.84);
     pen([X-size*slope*.47,Y+size*.52,X-3,Y+7,X+2,Y-3,X+size*slope*.52,Y-size*.48],
          rnd(1.15,2.1),alpha('#e96c49',rnd(.25,.47)),.27)
    }
   })
  }
 })
}
function brow(points,w){
 let q=curve(points);
 P(strip(q,w,0,0,1,.37),'#422123ea');
 for(let i=0;i<24;i++){
  let n=jitter(6);
  P(strip(q,rnd(.94,2.1),(t,u)=>n*(.5+Math.sin(t*Math.PI)*.6)+2*u,rnd(0,.44),rnd(.61,1),.36),i%3?'#331720aa':'#a8604076')
 }
}
function iris(flip,s,pupil=1){
 // Same point of regard. Reflections on both eyes come from the desk lamp.
 at(0,1,0,()=>{
  let q=s===2?.968:1;
  let disc=E(0,0,37.6*q,40.5*q,G(0,-42,41,'#331c22','#502f2c','#904b30','#bf6d41','#e29958'),'#522c28',2.2);
  clip(disc,()=>{
   wash(2,30,36,26,'#ffdb964e');
   for(let i=0;i<195;i++){
    let t=tau*r(),u=Math.cos(t),v=Math.sin(t),a=rnd(13,31),b=rnd(a+3,44);
    L('M'+[u*a,v*a*1.08]+'L'+[u*b+jitter(1.5),v*b*1.09],r()<.51?'#2d152342':'#ffd7a343',rnd(.6,1.86))
   }
   E(0,-18,55,21,'#30192746');
   E(0,-5,16.5*pupil,20*pupil,'#361e1cf2');
   E(0,-6,13*pupil,16*pupil,G(0,-22,9,'#23111a','#3b2023'));
   pen([-32,14,-29,30,-10,41,10,36],3.3,'#ffd498a2');
   for(let [x,y,a] of [[-16,20,2.4],[-10,28,1.4],[11,30,1.7]])E(x*flip,y,a,a,'#fff6cda4');
   E(2*flip,-20,10,9,'#ffd8b857');
   E(2*flip,-20,s===2?9.2:10.5,s===2?9.1:9.7,'#fffaf2');
   if(s===2)E(14*flip,9,3.6,3.6,'#fffdf6')
  })
 })
}
// The V3 iris brush uses a small rounder opening in this head-on pose.
function chatEye(x,y,flip,gazeX,gazeY,motion){
 at(x,y,-.024,()=>{
  const {blink=0,joy=0,widen=0,pupil=1,laugh=0}=motion||{};
  const top=[-63,11,-55,-39+2*joy-12*widen,8,-61+3*joy-16*widen,42,-8];
  const shape=motion&&MoonMotion.eyelids(blink,top,
   [42,-8,46,10-3*joy,26,29-7*joy+3*widen,-5,30-7*joy+5*widen,-40,38-7*joy+4*widen,-63,24-3*joy,-63,11],
   [-63,11,-43,34-17*joy-25*laugh,10,30-16*joy-26*laugh,42,9]);
  const points=shape?shape.upper:top;
  const upper='M'+points.slice(0,2)+'C'+points.slice(2);
  const bottom=shape?'C'+shape.lower.slice(2)+'Z':' C46 10 26 29 -5 30 Q-40 38 -57 21 Q-63 16 -63 11Z';
  const mask=P(upper+bottom,
    G(0,-45,32,'#b37860','#ffebd6','#fff5e6'));
  const lid=curve(points);
  clip(mask,()=>{
   at(gazeX*flip,gazeY-1,0,()=>iris(flip,0,pupil),.732,.74);
   P(strip(lid,15,1),'#63344228');
   wash(-60,11,32,37,'#9e4d3630')
  });
  const weight=t=>profile([10,14.5,13.3,10.6,6.8,.1],t)*(1-.26*blink);
  P(strip(lid,weight,t=>-weight(t)*.31,0,1,.2),'#3d201f');
  P(strip(lid,1.6,-6,.02,.87,.36),'#865349a6');
  if(shape){
   // The outer lashes follow the lid, beneath the fixed wire rim.
   const shift=(a,b)=>a.map((v,i)=>mix(v,b[i],blink));
   pen(shift([-83,5,-69,11,-64,1,-54,-12],[-83,7,-69,13,-64,10,-49,16-5*joy]),
       [.5,6,11,12,0],'#3d211f');
   pen(shift([-73,6,-71,11,-59,13,-51,24],[-76,21,-67,19,-59,16,-50,15-3*joy]),
       [.1,6.7,5.2,0],'#40211f');
   for(const [t,a,h] of [[.13,13,16],[.26,12,13],[.31,9,12],[.48,1,14]]){
    const [u,v]=lid[Math.round((lid.length-1)*t)];
    const tip=mix(-h,7,blink);
    pen([u,v-2,u-4,v-3,u-a,v+.48*tip,u-a-1,v+tip],t===.31?1.85:3.1,'#51251e')
   }
   pen(shift([-63,-24,-34,-71-12*widen,17,-59-14*widen,41,-20],[-57,0,-24,10-22*laugh,5,9-24*laugh,33,-3]),
       2.5,alpha('#97503b',.85-.57*blink));
   pen([-45,-38-8*widen,-22,-61-12*widen,19,-52-12*widen,35,-27],1.4,alpha('#985143',.68*(1-blink)));
   P(strip(curve(shape.lower),1.8,0,.36,.98,.18),alpha('#894834',.62*(1-blink)));
   return
  }
  pen([-83,5,-69,11,-64,1,-54,-12],[.5,6,11,12,0],'#3d211f');
  pen([-73,6,-71,11,-59,13,-51,24],[.1,6.7,5.2,0],'#40211f');
  for(let i of [0,1,2,3]){
   let [u,v]=lid[Math.floor(lid.length*[.13,.26,.31,.48][i])];
   let a=[13,12,9,1][i];
   pen([u,v-2,u-4,v-5,u-a,v-6,u-a-1,v-rnd(12,19)],i===2?1.85:3.1,'#51251e')
  }
  pen([-63,-24,-34,-71,17,-59,41,-20],2.5,'#97503bda');
  pen([-45,-38,-22,-61,19,-52,35,-27],1.4,'#985143ae');
  pen([-60,14,-46,44,-11,31,7,29],1.7,'#8948348f');
  line([-43,28,-38,34,-30,33,-21,33],1.6,'#76433380')
 },flip)
}
function eyebrows(){
 brow([291,370,327,341,390,328,416,351],[0,7,13,14,8,.3]);
 brow([517,344,534,326,596,328,630,362],[0,10,14,12,7,.3])
}
function features({gazeX=0,gazeY=0,smile=1}={}){
 seed=174;cheeks(0);
 eyebrows();
 seed=32;chatEye(372,449,1,gazeX,gazeY);
 seed=43;chatEye(562,445,-1,gazeX,gazeY);
 seed=177;
 let y=579-smile*4;
 wash(478,581,61,11,'#f8905e3a');
 pen([425,y,437,582,458,573,482,575,501,574,518,576,529,y-6],[.3,3,1.6,2,1.55,3,.1],'#643126');
 pen([424,y-2,427,y,430,y+2,441,y+3],4.3,'#693325');
 pen([514,y-1,523,y-1,529,y-5,530,y-8],4.4,'#6d3025');
 pen([445,580,466,576,491,577,507,576],2.2,'#e8755274');
 pen([459,589,471,591,482,590,491,587],3.4,'#fff1d9')
}
function drawExpression(ctx,pose){
 const {gazeX,gazeY,blink,smile:joy}=pose;
 const previous=c,previousSeed=seed;
 c=ctx;c.save();
 c.translate(headX,0);c.lineCap='round';c.lineJoin='round';
 seed=174;cheeks(0,joy);
 const lift=-5*joy+2*blink+.15*gazeY;
 if(pose.jaw==null)at(0,lift,0,eyebrows);
 else {
  MoonActor.brow(c,pose,-1,358,346,lift,()=>brow([291,370,327,341,390,328,416,351],[0,7,13,14,8,.3]));
  MoonActor.brow(c,pose,1,574,342,lift,()=>brow([517,344,534,326,596,328,630,362],[0,10,14,12,7,.3]))
 }
 const lids={blink,joy,widen:pose.widen,pupil:pose.pupil,laugh:pose.jaw==null?0:joy};
 seed=32;chatEye(372,449,1,gazeX,gazeY,{...lids,blink:pose.blinkLeft??blink});
 seed=43;chatEye(562,445,-1,gazeX,gazeY,{...lids,blink:pose.blinkRight??blink});
 if(pose.jaw!=null){
  MoonActor.mouth(c,pose,477,577,-.032);
  c.restore();c=previous;seed=previousSeed;return
 }
 // Keep the slightly higher corner on the viewer's right as the smile opens.
 seed=177;
 const left=431-11*joy,right=523+11*joy,y=578-13*joy;
 wash(478,581-2*joy,61,11,'#f8905e3a');
 pen([left,y,443,582-2*joy,460,577+4*joy,482,577+5*joy,
      504,577+4*joy,518,577-4*joy,right,y-4],
      [.3,3,1.6,2,1.55,3,.1],'#643126');
 pen([left-1,y-2,left+2,y,left+5,y+2+3*joy,left+16,y+3+6*joy],4.3,'#693325');
 pen([right-15,y+5*joy,right-6,y-1+4*joy,right,y-3,right+1,y-6],4.4,'#6d3025');
 pen([445,580-4*joy,466,577+5*joy,491,577+6*joy,507,576+2*joy],2.2,'#e8755274');
 pen([459,589+3*joy,471,591+3*joy,482,590+3*joy,491,587+3*joy],3.4,'#fff1d9');
 c.restore();c=previous;seed=previousSeed
}
// Swept crown with an off-centre cowlick, side volume and thin airy bangs.
function frontHair(){
 // The ears interrupt the thick side masses. Only the thin temple wisps
 // pass in front of them. The lobe belongs to the face plate.
 c.save();
 // Draw two closed, independent contours in place. A transformed addPath
 // can splice earlier contours into the next one in some Canvas engines.
 const mask=new Path2D();
 mask.rect(-75,-10,1045,1031);
 for(const [x,y,f] of [[262,535,1],[670,534,-1]]){
  const a=-.08*f,co=Math.cos(a),si=Math.sin(a);
  const pt=(u,v)=>[x+co*u*f-si*v, y+si*u*f+co*v];
  mask.moveTo(...pt(28,-28));
  mask.bezierCurveTo(...pt(14,-62),...pt(-39,-86),...pt(-53,-52));
  mask.bezierCurveTo(...pt(-72,-17),...pt(-31,55),...pt(21,66));
  mask.quadraticCurveTo(...pt(69,75),...pt(61,43));
  mask.closePath();
 }
 c.clip(mask,'evenodd');
 P('M456 110 C391 24 251 116 188 221 C186 272 168 356 164 414 Q174 451 191 511 C190 481 216 455 242 460 C286 366 346 228 449 182 C553 193 617 324 687 459 Q713 444 755 527 C752 434 704 280 650 213 C566 98 524 58 456 110Z',
   G(0,64,510,'#3a2429','#43262d','#331f26','#241721'));
 c.save();c.transform(.96,0,0,.87,19,24);
 // Loft on either side of the part.
 locks([
  [[454,134,468,72,379,18,270,145],[17,49,38,27,0],.91,1],
  [[462,133,445,37,301,69,227,181],[38,70,59,33,0],.76,1],
  [[459,134,361,21,177,188,163,308],[25,71,80,40,0],.62,1],
  [[456,119,480,57,557,79,619,159],[6,44,31,25,0],.88,-1],
  [[450,140,546,11,711,205,722,283],[27,68,78,45,0],.76,-1],
  [[455,143,415,5,249,92,203,212],[6,52,41,23,0],.62,1],
  [[454,143,409,64,256,109,168,249],[6,62,69,43,0],.85,1],
  [[450,152,522,33,711,184,723,278],[13,73,60,33,0],.66,-1],
  [[451,157,430,60,270,105,161,278],[5,52,43,24,0],.82,1],
  [[453,155,493,59,611,109,717,246],[9,54,44,21,0],.97,-1],
  [[450,145,414,80,372,102,305,113],[1,30,34,0],.63,1],
  [[457,124,476,82,502,61,541,97],[3,15,11,0],.87,-1]
 ]);
 c.restore();
 // Left temple. A broad diagonal wave crosses the upper edge of the ear.
 seed=73;
 // Keep the inner part of each sweep open and pull the lower ends back in.
 function hems(rows){
  for(const [a,width,light,side] of rows){
   const p=a.map((x,i)=>{
    if(i%2)return x;
    const y=a[i+1],d=x-457,f=Math.min(1,Math.max(0,(y-172)/165));
    return x - .00031*Math.abs(d)*d + (x<457?-1:1)*f*Math.max(0,1-Math.abs(d)/300)*69
   });
   lock(p,width.map(v=>v*.92),light*.87,side)
  }
 }
 hems([
  [[452,162,344,54,119,219,139,387],[18,97,75,32,0],.75,1],
  [[449,169,280,106,58,377,143,555],[13,116,87,51,0],.74,1],
  [[389,173,286,219,62,460,170,590],[48,145,119,63,0],.6,1],
  [[305,301,159,391,132,566,210,670],[12,76,63,24,0],.71,1],
  [[347,227,240,323,171,416,155,526,149,578,188,617,196,648],[12,113,77,45,29,0],.6,1],
  [[445,170,301,157,283,415,176,462],[32,121,84,51,0],.7,1],
  [[319,277,264,397,115,465,162,637],[3,77,64,33,0],.74,1],
  [[351,207,263,314,196,435,104,481],[11,66,96,59,0],.53,1],
  [[450,159,344,78,141,240,130,377],[11,72,73,46,0],.88,1],
  [[446,166,282,91,160,324,116,437],[11,83,63,28,0],.92,1],
  [[449,163,312,142,179,329,127,493],[27,98,84,41,0],1,1],
  [[455,164,312,142,218,379,153,419,101,452,94,487,100,517],[8,87,66,43,20,0],.9,1],
  [[447,162,324,181,272,433,125,453],[8,81,63,48,0],.68,1],
  [[450,170,351,216,311,473,183,473],[8,87,73,36,0],.59,1],
  [[333,280,314,442,135,464,167,635],[6,64,45,27,0],.67,1],
  [[251,391,209,449,140,556,191,648],[3,42,20,11,0],.81,1],
  [[444,165,318,184,342,384,232,473],[9,71,58,35,0],.83,1],
  [[449,158,329,120,285,309,149,409],[7,38,63,29,0],1,1],
  [[448,154,361,128,243,220,158,299],[4,31,48,26,0],1.07,1],
  [[364,224,263,312,193,415,100,469],[1,21,37,19,0],.91,1],
  [[268,351,205,442,135,436,122,541],[1,25,33,13,0],.65,1]
 ]);

 seed=227;
 hems([
  [[451,149,562,50,761,271,743,411],[16,93,94,39,0],.85,-1],
  [[456,154,607,78,800,367,764,518],[45,102,87,58,0],.88,-1],
  [[519,210,608,239,818,453,763,562],[49,123,108,52,0],.57,-1],
  [[613,313,700,368,799,512,757,625],[28,98,89,59,0],.66,-1],
  [[454,168,602,117,653,407,756,470],[39,148,111,48,0],.54,-1],
  [[571,260,677,372,817,472,767,614],[8,91,69,33,0],.58,-1],
  [[593,227,701,367,711,442,796,477],[9,63,88,47,0],.72,-1],
  [[449,156,587,96,681,229,749,348],[19,75,69,45,0],.93,-1],
  [[453,156,598,115,720,266,771,413],[13,67,65,26,0],.74,-1],
  [[451,163,595,133,676,354,759,406,783,421,790,440,796,461],[11,101,76,55,27,0],.83,-1],
  [[455,164,575,147,614,344,774,481],[2,84,97,33,0],.8,-1],
  [[458,164,592,207,651,482,756,488],[8,81,80,50,0],.63,-1],
  [[621,300,673,387,747,423,766,501,779,548,766,593,750,618],[5,52,58,38,21,0],.76,-1],
  [[454,156,584,192,608,448,708,478],[11,62,57,29,0],.66,-1],
  [[451,160,584,186,603,352,720,441],[2,52,40,20,0],.9,-1],
  [[449,153,563,114,669,266,743,308],[5,26,38,23,0],.94,-1],
  [[625,269,667,345,720,368,785,439],[1,13,25,12,0],.82,-1],
  [[708,428,780,477,786,530,749,601],[1,36,25,10,0],.67,-1]
 ]);
 crown();strays();c.restore();bangs();flyaways()
}
function bangs(){
 seed=989;
 // A broken fringe. The narrow ends sweep in two directions above the bridge.
 locks([
  [[454,164,364,170,302,310,264,481],[10,39,34,13,0],.62,1],
  [[448,162,366,201,329,315,296,412],[12,22,11,5,0],.86,1],
  [[448,160,516,145,653,302,672,448],[11,48,41,14,0],.66,-1],
  [[449,166,529,150,617,319,637,392],[9,33,21,8,0],.83,-1],
  [[457,165,525,188,555,278,609,378],[6,23,10,4,0],.84,-1],
 ]);
 c.save();c.globalAlpha=.68;
 locks([
  [[445,160,412,203,368,291,327,395],[11,31,15,6,0],.82,1],
  [[454,156,412,211,422,302,376,384],[16,28,13,4,0],.91,1],
  [[449,156,430,240,426,327,397,390],[11,19,7,3,0],.7,1],
  [[449,156,468,255,410,321,445,390],[7,15,5,2,0],.9,1],
  [[454,165,463,260,472,310,456,384],[8,12,4,2,0],.84,-1],
  [[452,165,473,212,518,336,463,397],[14,13,4,2,0],.83,-1],
  [[450,163,496,243,550,352,475,405],[8,14,8,3,0],.68,-1],
  [[451,163,500,217,530,335,510,382],[8,21,10,3,0],.8,-1],
  [[449,164,516,210,542,269,530,377],[7,31,7,3,0],.81,-1],
  [[455,170,493,196,564,282,551,381],[4,27,11,4,0],.72,-1],
 ]);
 c.restore();
 locks([
  [[451,162,380,169,311,313,277,436],[8,29,13,4,0],.73,1],
  [[338,252,298,403,209,539,252,610,263,637,284,655,303,652],[3,12,7,4,2,0],.91,1],
  [[270,449,249,513,214,606,281,649],[1,5,4,0],1,1],
  [[624,321,666,405,635,461,669,505,702,540,705,579,677,627],[4,10,6,3,2,0],.82,-1]
 ]);
}
function strays(){
 seed=390;
 // The lifted roots rise in uneven arcs, lit along the top by the window.
 locks([
  [[454,177,419,131,421,62,344,88],[1,13,25,4,0],.88,1],
  [[456,161,449,97,399,31,352,74],[0,23,12,6,0],.94,1],
  [[446,154,395,100,357,110,286,157],[1,23,19,9,0],.72,1],
  [[471,132,503,78,575,78,604,139],[0,14,20,6,0],.92,-1],
  [[452,174,447,117,401,77,332,107],[0,21,27,12,0],.65,1],
  [[453,154,461,78,396,26,338,90],[1,17,12,7,0],.9,1],
  [[456,149,484,72,532,50,583,101],[1,15,11,4,0],.85,-1],
  [[458,168,441,111,308,83,210,185],[2,20,33,15,0],.72,1],
  [[452,159,472,117,583,110,680,199],[1,11,21,8,0],.76,-1],
  [[462,146,443,140,378,136,313,195],[1,16,15,8,0],.62,1],
  [[455,161,392,154,299,229,269,317],[1,28,14,10,0],.65,1],
  [[448,157,477,116,578,154,611,201],[1,15,17,5,0],.68,-1]
 ]);
 // Separate locks which curl around the ears and drop back below them.
 locks([
  [[268,220,103,295,162,387,101,463],[1,30,21,12,0],.86,1],
  [[181,277,156,310,139,367,120,404],[3,15,11,7,0],.75,1],
  [[353,200,269,226,52,443,134,600],[2,19,28,13,0],.83,1],
  [[232,285,205,366,40,478,131,572],[1,14,21,12,0],.99,1],
  [[299,287,223,426,80,463,154,603],[1,26,32,19,0],.78,1],
  [[299,304,234,400,150,447,168,548,174,592,185,640,209,661],[1,20,29,17,6,0],.67,1],
  [[238,413,134,477,114,640,207,678],[2,28,24,17,0],.79,1],
  [[232,411,156,504,156,601,197,643,228,675,260,675,240,710],[1,20,24,17,9,0],.61,1],
  [[267,407,206,501,151,528,194,639],[4,26,19,14,0],.78,1],
  [[242,603,260,663,340,695,353,727],[2,24,15,6,0],.51,1],

  [[624,332,693,404,816,481,764,613],[1,21,30,14,0],.67,-1],
  [[589,192,681,262,857,427,754,537],[1,14,30,8,0],.84,-1],
  [[697,343,743,391,864,537,789,576],[0,11,19,9,0],.93,-1],
  [[657,378,733,421,831,539,746,647],[1,18,30,12,0],.82,-1],
  [[676,430,721,460,760,500,754,564,749,620,707,665,689,679],[2,17,24,24,11,0],.8,-1],
  [[710,500,761,623,640,652,672,710],[1,25,15,11,0],.72,-1]
 ]);
}
function flyaways(){
 seed=215;
 // Soft contours separated from the darker hair masses.
 for(let a of [
  [212,431,121,559,235,634,236,698],
  [183,394,80,539,194,658,218,631],
  [712,443,812,601,650,679,658,707],
  [722,468,814,564,770,637,706,649],
  [236,447,108,568,223,667,283,669],
  [225,575,262,663,288,679,335,701],
  [277,611,281,663,337,691,352,722],
  [706,488,759,643,684,659,667,714],
  [332,99,372,57,465,6,464,113],
  [410,126,375,71,306,65,269,140],
  [468,105,500,44,556,74,592,120],
  [237,187,220,97,371,52,404,128],
  [231,173,176,217,142,272,166,332],
  [204,255,162,296,73,340,138,406],
  [162,302,62,403,123,435,122,562],
  [610,125,715,178,741,239,715,302],
  [684,219,827,357,695,316,787,475],
  [728,540,797,575,688,645,655,707],
  [725,537,757,610,676,655,689,697],
  [234,587,260,621,183,680,263,683],
  [136,454,78,614,235,651,163,657],
  [459,152,490,32,388,-5,314,99],
  [451,143,484,5,346,35,306,112],
  [462,105,445,38,363,26,329,106],
  [448,162,463,79,333,12,243,146],
  [443,113,412,64,333,69,296,122],
  [456,140,419,56,296,53,242,174],
  [462,148,424,30,211,132,208,202],
  [442,133,386,59,282,75,222,193],
  [457,139,459,61,508,47,541,85],
  [456,140,471,64,513,31,565,115],
  [455,129,508,64,551,41,626,149],
  [450,160,474,65,571,47,662,162],
  [455,129,499,59,636,84,662,184],
  [527,98,590,83,677,146,686,208],
  [460,132,519,76,620,101,666,166],
  [252,151,163,210,145,253,163,307],
  [359,119,254,125,145,201,151,318],
  [311,151,180,168,154,284,125,349],
  [231,234,131,281,94,361,138,401],
  [226,245,122,300,92,366,139,424],
  [193,317,129,385,53,471,102,555],
  [147,366,114,423,50,507,108,572],
  [200,362,112,446,85,603,134,625,154,636,141,573,141,548],
  [282,280,184,372,52,548,139,615],
  [230,359,141,411,85,507,121,562],
  [194,430,110,571,174,666,224,659],
  [186,510,117,607,178,689,205,676],
  [151,455,137,599,223,699,252,672],
  [202,520,193,607,270,676,229,706],
  [608,147,708,205,763,250,740,304],
  [588,115,687,169,743,214,739,302],
  [620,164,713,211,795,357,773,376],
  [644,214,740,252,809,363,759,418],
  [661,278,737,362,841,388,794,488],
  [722,337,764,381,839,413,790,472],
  [675,345,800,390,858,565,794,583],
  [692,374,829,525,804,569,765,605],
  [719,391,803,522,783,618,734,637],
  [668,422,791,460,799,635,723,660],
  [708,452,802,569,752,660,682,672],
  [653,400,758,549,741,663,653,691],
  [724,530,729,605,646,660,678,707]
 ])wisp(a,rnd(2.2,4.6),rnd(.44,.85));
 // Breaks across the fringe and brows.
 for(let a of [
  [305,375,289,458,252,436,216,503],
  [602,268,683,399,629,475,724,490],
  [524,196,624,299,612,389,678,470],
  [436,168,329,181,324,394,270,454],
  [448,169,383,208,382,342,294,413],
  [441,181,376,256,400,301,321,392],
  [449,175,393,274,385,357,344,388],
  [448,159,395,237,401,375,353,386],
  [444,170,421,235,419,318,388,388],
  [444,167,460,257,405,351,407,390],
  [453,166,452,264,442,362,422,386],
  [447,170,463,299,400,332,446,397],
  [446,171,453,246,490,344,465,386],
  [456,168,473,263,501,367,455,392],
  [459,168,491,258,520,350,471,398],
  [451,159,481,217,561,354,488,399],
  [459,180,546,286,538,359,507,392],
  [459,178,565,236,571,311,561,388],
  [467,168,596,252,577,360,627,381],
  [456,164,552,182,625,340,619,394],
  [457,172,560,211,607,319,659,386],
  [351,247,303,436,240,452,238,573],
  [282,429,229,504,212,620,281,660],
  [282,387,261,524,211,625,306,650],
  [630,334,680,404,633,466,697,534],
  [654,416,675,503,732,569,674,632]
 ])wisp(a,rnd(1.6,3.8),rnd(.35,.71));
}
function crown(){
 // Darker interior at the roots, broken light across the upper sides.
 locks([
  [[290,203,347,144,442,125,458,173],[0,19,26,10,0],.76,1],
  [[456,169,420,122,325,259,291,289],[1,18,11,4,0],.68,1],
  [[445,160,455,102,397,91,338,101],[2,17,17,4,0],.5,1],
  [[447,151,465,102,528,108,594,139],[0,17,26,10,0],.51,-1],
  [[434,173,458,109,579,173,607,210],[0,16,25,7,0],.68,-1],
  [[356,127,207,157,154,248,150,344],[1,23,30,19,0],.88,1],
  [[286,191,184,278,104,322,130,402],[2,32,29,15,0],.8,1],
  [[582,134,679,157,733,274,722,305],[1,15,20,13,0],.63,-1],
  [[652,205,737,241,699,320,753,356],[2,19,21,12,0],.87,-1]
 ])
}
// Round wire frames. The V3 rim reflections and amber nose pads are scaled
// independently of the bridge, which now sits level across the nose.
function glasses(){
 for(let d of ['M443 455 Q465 435 497 451','M265 454 Q270 452 281 452','M660 446 Q669 443 674 446']){
  offset(d,1,3,'#773e352b',7.2);L(d,'#47232b',6.8);L(d,'#be855e',3.15);offset(d,0,-1,'#ffe2bc',1.15)
 }
 for(let [x,y,rx,ry] of [[362,462,81.7,79.1],[578,457,82.35,79.6]]){
  at(x,y,-.03,()=>{
   E(1.8,3.8,rx,ry,null,'#99473528',4.3);
   E(0,0,rx,ry,'#ffecd809','#47262a',4.3);
   E(0,0,rx,ry,null,D(-56,-89,67,90,'#ffeecc','#aa715c','#f9d2a9','#a46146'),1.25);
   clip(E(0,0,rx-3,ry-3),()=>{
    P('M-112 2 L-58 63 L-111 48Z','#aac9e92b');
    pen([-78,-8,-78,-36,-51,-68,-37,-67],3,'#fffcec9a');
    pen([59,48,71,38,77,23,77,2],1.6,'#fff9edb3')
   })
  })
 }

 for(let [x,y,t] of [[440,479,.32],[501,475,-.25]]){
  E(x,y,4.6,9.7,G(0,y-10,y+11,'#f1c9ab','#cb8f74'),'#784632',1.6,t);
  E(x-1,y-4,1.45,4.5,'#fff0d091',null,1,t)
 }
 for(let [x,y] of [[276,452],[665,445]]){
  B(x-4,y-4,9,9,'#bc875e',2,'#633634',1.5);
  E(x-1,y-1,2,2,'#fff0c6')
 }
}
function star(){
 at(679,306,-.268,()=>{c.translate(-1067,-172);pin()},.74,.75)
}
function pin(){
 let d='M1075 115 L1089 150 L1122 164 L1095 187 L1092 224 L1061 204 L1026 215 L1034 179 L1013 148 L1050 145Z';
 offset(d,1,5,'#2b1623b0',10);
 let shape=P(d,D(1029,133,1086,216,'#ffe18a','#ffbf53','#f8a532'),'#87432b',6);
 hatch(shape,1008,107,123,116,620,-.82,17,'#b45d1341','#fff7bf80');
 L(d,'#ffe6a0',2.7);
 offset('M1023 152 L1052 149 L1074 122',0,0,'#fff4b7',2.1)
}
// Station wardrobe, in the same materials and colours as the first Moon shot.
// The knit is a plain rib, without a hood, zip or cables.
const jacket='M-43 1368 C-14 1309 -27 1212 16 1143 C33 1063 32 997 71 948 Q99 909 177 895 C241 872 296 856 342 800 L557 795 C611 849 666 871 728 890 C799 895 829 933 846 991 Q864 1035 870 1116 C911 1193 905 1307 938 1370Z';
function fabricFold(a,w,lit=1){
 const row=curve(a);
 shade(row,w,'#0e0a2211');
 shade(row,w*.3,'#0b07170a');
 shade(row,w*.85,alpha('#b9b4df',.036*Math.abs(lit)),t=>profile(w,t)*.6*Math.sign(lit));
 P(strip(row,2,0,.02,.85,.35),'#1410228c');
 for(let i=0;i<23;i++){
  let d=rnd(.4,.86)*Math.sign(lit),start=rnd(.03,.68),end=Math.min(.96,start+rnd(.11,.43));
  P(strip(row,rnd(.9,2.5),t=>profile(w,t)*d,start,end,.78),i%4?'#e7d0df24':'#0f0a1d4f')
 }
}
// Rows of knitted purl stitches follow the load on the two sleeves.
function purl(shape,x0,x1,y0,y1,turn){
 clip(shape,()=>{
  for(let i=x0;i<x1;i+=8.8){
   const q=new Path2D(),phase=rnd(0,2);
   for(let j=y0;j<y1;j+=6.5){
    let y=j+phase+4*Math.sin((i-400)*.02),x=i+turn*(y-1080)*.13+Math.sin(j*.028+i*.006)*3+jitter(.7);
    q.moveTo(x-2.35,y-.7);q.quadraticCurveTo(x-3,y+.65,x+.3,y+4.9);
    q.quadraticCurveTo(x+1.3,y+1.8,x+2.7,y-.2)
   }
   L(q,'#aaa2cd22',rnd(.78,1.6));offset(q,1.3,1.4,'#130d2b43',1.11)
  }
 })
}
function navy(){
 const shell=P(jacket,D(37,936,71,1370,'#564c64','#2f2b43','#231f38','#34334f','#222138'));
 clip(shell,()=>{
  wash(117,959,196,247,'#987d927d',.47);
  wash(774,929,169,245,'#abb0cf70',-.63);
  wash(421,862,246,157,'#0e0d20da');
  wash(230,1194,171,197,'#625c7d5c');
  wash(713,1199,152,225,'#6a648252');
  wash(69,1326,142,263,'#655f8952');
  wash(860,1309,117,220,'#655f894d');
  for(let [a,w,k] of [
   [[23,1175,20,1059,77,935,153,901],49,-1.23],
   [[43,1092,83,999,74,952,127,918],36,.4],
   [[109,921,147,975,134,1113,186,1204],78,1],
   [[87,1004,134,1073,110,1212,154,1349],56,1],
   [[133,1010,165,1083,143,1198,201,1307],54,-.64],
   [[176,917,176,973,235,1126,207,1205],52,-.62],
   [[193,1124,294,1251,228,1287,201,1369],48,-.59],
   [[-15,1231,24,1156,61,1159,91,1098],48,-.87],
   [[-18,1253,11,1227,89,1177,109,1126],33,-1.1],
   [[117,1212,156,1247,131,1287,162,1376],43,.78],
   [[-11,1358,37,1303,71,1308,87,1249],53,-.66],
   [[334,891,244,997,245,1094,295,1151],52,-.58],
   [[758,916,843,931,862,1080,876,1127],65,-1.12],
   [[817,997,859,1078,815,1174,932,1281],52,-1.11],
   [[778,915,721,1018,768,1177,701,1243],74,-1.06],
   [[814,969,744,1071,813,1207,731,1304],51,-.81],
   [[742,1064,719,1210,646,1226,679,1356],60,.7],
   [[697,1150,612,1197,610,1306,586,1376],40,1],
   [[915,1255,881,1229,844,1171,794,1186],53,1],
   [[924,1350,863,1284,820,1256,806,1212],50,.91],
   [[780,1250,738,1294,803,1323,809,1372],50,-.67],
   [[595,859,653,953,670,1051,600,1173],58,.61]
  ])fabricFold(a,w,k);
  for(let path of [
   [160,898,118,932,129,1056,149,1122],
   [739,893,780,935,770,1051,742,1127]
  ]){
   line(path,3.5,'#181426c2');
   let q=curve(path);
   P(strip(q,2.4,5,0,1,.65),'#c2a9bd67');
   for(let i=0;i<20;i++)P(strip(q,1.7,-4,i/20,i/20+.036,.35),'#9387a68a')
  }
  for(let [path,dir] of [
   [[153,902,217,884,248,880,303,839],1],
   [[591,835,634,876,694,879,744,900],1]
  ]){
   const seam=curve(path);
   P(strip(seam,5,3),'#19172dc1');
   P(strip(seam,2,7),'#aaa2c37a');
   for(let j=0;j<16;j++)P(strip(seam,1.4,11*dir,j/16,(j+.65)/16),'#ada5c383')
  }
  hatch(shell,-44,824,1020,575,24515,-.83,21,'#120d2436','#edd8e32b',1.1);
  hatch(shell,-44,835,1000,542,17834,.96,13,'#0c081e27','#c8c7e72a');
  purl(shell,-56,162,910,1389,-1);purl(shell,154,762,811,1360,0);purl(shell,743,965,906,1390,1)
 });
 contour(jacket,'#241b2a',3.7)
}
const rollPath='M314 783 C336 759 377 797 449 794 C517 790 560 757 580 775 C605 816 561 850 608 902 Q553 940 456 942 Q351 942 291 906 C317 880 306 845 307 818 Q302 799 314 783Z';
function ivory(){
 let vest=P('M321 851 C288 965 363 1147 359 1373 H546 C551 1184 620 949 575 849Z',
 D(297,1021,602,1006,'#946454','#e7ba96','#ffe4c5','#fff1d8','#ffe1c2','#e4b595','#98634e'),'#614040',3);
 clip(vest,()=>{
  for(let i=-10;i<=10;i++){
   let x=453+i*16.5;
   let row=curve([x+1.2*i,882,x-2*i,990,x+1.2*i,1150,x-2.2*i,1375]);
   shade(row,8,'#9b59420c');
   P(strip(row,[1.4,2.2,1.5,2.5,1.2],0,0,1,.76),'#92604b77');
   P(strip(row,[1.3,3.3,2.5,2.4,1.4],-4,0,1,.62),'#ffffe5b2');
   for(let j=0;j<54;j++){
    let q=j/54;
    P(strip(row,1.6,(t,u)=>5+4*u,q,q+.015,.35),'#b875543d')
   }
  }
  shade(curve([291,915,373,987,522,988,613,910]),109,'#6334260c');
  shade(curve([298,902,354,953,538,981,609,898]),35,'#7945350f');
  hatch(vest,283,851,361,544,7432,-.84,15,'#a7694a26','#fffade64');
  line([293,916,366,976,530,983,609,910],3.2,'#80504338');
  line([293,911,366,973,530,977,609,905],4.4,'#fff6d966')
 });
 // Back edge of the turtleneck behind the neck.
 let back=P('M312 830 Q291 738 375 734 Q462 713 544 733 Q611 746 584 834Z',
 G(0,729,809,'#ffebce','#a7775c','#653734'),'#734736',3);
 clip(back,()=>{
  for(let i=300;i<593;i+=13)line([i,718,i+4,752,i+11,763,i+4,797],3,'#814d3db0')
 });
 const neck=P('M364 621 Q391 749 370 825 L539 833 Q527 738 545 616Z',
  D(434,683,451,796,'#aa5c46','#e59b71','#ffc499','#ffdbb4'),'#653736',3.5);
 clip(neck,()=>{
  shade(curve([339,644,407,660,420,759,555,650]),79,'#9942310b');
  wash(524,741,47,95,'#ffeac188');
  hatch(neck,358,647,213,174,1536,-.75,17,'#96452721','#ffe9b838',1.15);
  hatch(neck,353,638,217,84,569,1.19,17,'#63212a29','#ffc49b42')
 });
 // Ribbed roll. Its length changes as each rib wraps around the neck.
 let rolled=P(rollPath,D(295,823,603,836,'#c08c6e','#edd0b4','#ffe8cd','#fff3da','#ffe5c7','#e7c2a2','#ab765a'));
 clip(rolled,()=>{
  shade(curve([285,829,351,886,524,916,622,832]),115,'#97563909');
  shade(curve([301,886,350,933,514,964,624,878]),44,'#8d543e09');
  shade(curve([288,762,384,833,489,836,611,749]),37,'#fff9e31a');
  for(let i=-13;i<=13;i++){
   let t=i*.118,dx=Math.sin(t),dy=Math.cos(t);
   let x=448+139*dx,y=753+41*dy-4*dx;
   let q=curve([x+4*dx,y-17,x+19*dx-13*dy,y+26,x-24*dx-7*dy,y+70,x+21*dx+3*dy,905+48*dy]);
   shade(q,11,'#77433008');
   P(strip(q,[1,2.8,1.8,2.1,2],0,0,1,.68),'#a06b4b89');
   P(strip(q,[1,4,3,2.6,2],-3.7,0,1,.71),'#fffbe2b0');
   for(let j=0;j<18;j++){
    let t=j/18;
    P(strip(q,1.65,(v,u)=>2.7+4*u,t,t+.054,.63),'#94543a66');
    P(strip(q,1.58,(v,u)=>9-3*u,t,t+.05,.47),'#fff7d9cd')
   }
  }
  hatch(rolled,280,761,356,207,4378,-.96,16,'#a05c4225','#fffbd642',1);
 });
 contour(rollPath,'#865042',2.8);
 line([312,781,361,752,405,842,579,771],2.4,'#ffdbad')
}
function trim(){
 const bands=[
  ['M308 834 Q248 886 227 884 C335 1010 305 1227 326 1378 H398 C381 1202 394 1012 308 834Z',[307,837,400,1038,372,1177,397,1376],1],
  ['M584 825 Q630 863 679 883 C561 958 587 1222 574 1376 H505 C530 1198 491 1005 584 825Z',[586,824,498,1007,524,1207,507,1373],-1]
 ];
 for(let [d,a,side] of bands){
  let row=curve(a);
  shade(row,52,'#44202c16');
  let band=P(d,G(0,832,1335,'#251b2d','#49445d','#322f4c','#28243d'),'#221a2b',2);
  clip(band,()=>{
   for(let i=0;i<9;i++){
    let q=i*7.6*side;
    P(strip(row,[1,2,2.5,2],q,0,1,.65),'#16112876');
    P(strip(row,[1,2,1.9,1.7],q+3*side,0,1,.69),'#90819f65')
   }
   hatch(band,215,836,486,560,11371,-.61,12,'#120b265a','#b4a8c64a')
  });
  P(strip(row,[1,3,4,3],3*side,0,1,.45),'#100d22ad')
 }
 }
function lanyard(){
 // Lanyard passes behind the standing collar and over the two plackets.
 const strapMask=new Path2D('M50 1390 V949 L288 856 L306 837 Q309 834 314 864 Q331 915 450 916 Q562 915 583 859 L585 834 L621 862 L856 934 V1390Z');
 clip(strapMask,()=>{
 for(let [a,side] of [
  [[340,810,299,831,291,871,302,903,342,1059,393,1197,437,1367],1],
  [[558,811,597,829,607,871,597,908,557,1050,503,1180,463,1367],-1]
 ]){
  let q=curve(a);
  P(strip(q,()=>26,4),'#3421325a');
  let band=P(strip(q,()=>22),G(0,910,1349,'#192644','#35547f','#294371','#293b65'),'#1f1b34',2.4);
  for(let d of [-8.7,8.7])P(strip(q,[.65,1.25,1.45,.9],d),'#b9caec63');
  P(strip(q,[1,2.2,1.2,1.8],side*8,0,1,.28),'#aebbd380');
  for(let j=0;j<137;j++){
   let t=j/138;
   P(strip(q,1.1,(v,u)=>side*(18*u-9),t,t+.011,.26),'#a0a9c938')
  }
  for(let j=0;j<69;j++){
   let t=j/70;
   P(strip(q,.96,side*6.1,t,t+.008),'#b4c8e776')
  }
  hatch(band,278,870,351,503,5375,-.68,9,'#14122a4b','#a1a8d342')
 }
 });
 line([304,827,312,841,308,861,316,875],2.8,'#643732');
 line([585,825,582,841,590,848,581,866],2.7,'#613639');
}
// Fired enamel, with a brushed gold bezel. All coordinates are local to the pin.
function enamel(){
 const rim=D(-37,-44,39,42,'#a66731','#fff1ad','#be742f','#fff6c8','#99512a','#f6c86d','#fff5c0');
 const gold=D(-38,-3,42,14,'#e7ad50','#ffefac','#fcc863','#d88d3b','#ffe094');
 E(0,1.7,46.8,46.8,G(0,-45,50,'#502838','#442533','#995126'),'#180f22',1.6);
 E(0,0,46,46,rim,'#754029',.8);
 E(0,0,44.7,44.7,null,G(0,-45,44,'#fff7cc','#be6f2b','#ffdc85'),.92);
 E(0,0,42.4,42.4,'#633522');
 E(0,0,41.65,41.65,gold);
 const field=E(0,0,40.6,40.6,D(-16,-40,13,38,'#3b4b6c','#242949','#121837','#3a4477'));
 clip(field,()=>{
  wash(-14,-13,32,32,'#3a8aff6b');
  // An orbital arc disappears behind Earth.
  L('M-51 7 C-21 -3 8 -35 51 -27','#ffd783',1.1);
  for(let [x,y,size] of [[-31,-13,1.1],[-23,-28,.72],[1,-33,1.05],[15,-14,.86],[29,-6,.9],[33,4,.7],[-31,6,.88],[4,1,.7]]){
   E(x,y,size,size,'#fff3c5')
  }
  at(21,-17,.31,()=>{
   P('M0 -7 Q.7 -1.1 5.5 0 Q.8 1.1 0 7 Q-.7 1 -5.5 0 Q-.8 -1 0 -7','#ffdd86');
   E(0,0,1.2,1.2,'#fffbe2')
  });
  at(-8,-12,0,()=>{
   E(0,0,16.6,16.6,gold);
   let planet=E(0,0,15.2,15.2,R(-6,-8,24,'#b9eeff','#4f93d1','#12458e','#102253'));
   clip(planet,()=>{
    P('M-17 -6 L-12 -9 -9 -8 -6 -12 -3 -11 -4 -7 -1 -5 -2 -2 -7 -1 -9 3 -7 5 -9 5 -12 1 -14 -2Z M-8 5 L-4 4 1 7 -4 11 -6 16 -7 11Z M4 -13 L9 -12 18 -7 15 -1 11 1 9 -4 5 -3 2 -6Z M5 -1 L9 -1 13 3 9 11 6 7 3 4Z',
     G(0,-15,13,'#cdfff6','#83c9c2','#198cac'));
    P('M-15 -5 Q-7 -16 4 -13 L1 -11 Q8 -12 11 -9 Q4 -10 1 -8 L-3 -8 Q-2 -10 -7 -9 Z M-18 4 Q-9 1 -6 2 Q-1 1 3 -3 Q0 2 -4 3 L-5 4 Q-11 3 -18 6 M1 10 Q8 9 15 2 Q12 9 1 10','#edfcffce');
    P('M1 -16 C12 -5 2 11 -15 11 L-5 18 H19 V-17Z','#0b215962');
    E(0,0,14.7,14.7,null,G(0,-15,10,'#ffffff','#92e9ff','#2381e7'),1.1)
   })
  });
  // Blue shadow between the Earth and the curved lunar horizon.
  P('M-45 14 Q1 -3 45 11 L43 52 H-43Z','#0b122e');
  P('M-45 17 Q-6 -5 45 11 L45 51 H-45Z',gold);
  P('M-45 21 Q-4 -1 45 14 L45 51 H-45Z','#352039');
  const moon=P('M-45 24 Q-3 2 45 17 L45 51 H-45Z',D(0,11,6,42,'#fff0c7','#e9bf89','#ad7256'));
  clip(moon,()=>{
   P('M-42 24 L-25 19 -18 21 -7 16 5 17 12 14 21 17 27 15 41 19 46 8 -40 7Z','#fff4c9');
   P('M-32 35 Q-15 29 -5 31 L2 29 L16 30 L35 27 V44 H-30Z','#b768374d');
   for(let [x,y,w,h] of [[-16,24,5.5,1.8],[9,34,7,2.1],[19,20,4.8,1.35],[-1,18,2.7,.9],[-3,28,1.9,.8],[-24,27,2,1]]){
    E(x,y+.65,w,h,'#ffe7a2');
    E(x,y,w,h,G(0,y-h,y+h,'#a3704c','#d1a16b'))
   }
  });
  hatch(field,-48,-45,96,90,1140,-.83,4.2,'#2c193231','#fff7d842',.32);
  hatch(field,-48,-45,96,90,530,.76,3.1,'#44252922','#fffde532',.27);
  // Subtle reflected light confined to the glass.
  P('M-38 -34 L8 -47 -40 23Z',D(-34,-27,-9,-9,'#ffffff4a','#eff8ff05'));
  E(0,0,40,40,null,G(0,-40,40,'#0a102369','#1c0e1822','#fff9ce4d'),1.2)
 });
 pen([-43,-12,-39,-27,-25,-43,-7,-44],1.45,'#fffcec');
 pen([27,34,39,27,45,11,44,3],1.25,'#fffac4')
}
function badge(){
 wash(675,1060,59,62,'#090a1bc7');
 at(673,1053,-.29,()=>{
  E(0,5,48,48,'#0d0c20a8');
  enamel()
 },.86,.90)
}
function emblem(size=1024){
 seed=382;const art=document.createElement('canvas');art.width=art.height=size;
 c=art.getContext('2d');c.translate(size/2,size/2);c.scale(size/104,size/104);
 c.rotate(-.29);c.lineJoin='round';c.lineCap='round';
 enamel();return art
}
function uniform(){navy();at(0,-13,0,ivory);trim();lanyard()}
const plates=['back','uniform','face','features','hair','badge','glasses','star'];
function drawPlate(name,options){
 const plate=document.createElement('canvas');
 plate.width=width;plate.height=height;
 c=plate.getContext('2d',{willReadFrequently:true});
 c.scale(zoom,zoom);c.translate(90,16);c.lineCap='round';c.lineJoin='round';
 // Head and torso use the same scale, with a small lateral offset for the parting.
 if(name!=='uniform'&&name!=='badge')c.translate(headX,0);
 switch(name){
  case 'glasses':seed=199;glasses();break;
  case 'star':seed=329;star();break;
  case 'back': seed=819;backHair();break;
  case 'uniform': seed=371;uniform();break;
  case 'face': seed=132;face();break;
  case 'features': seed=843;features(options);break;
  case 'hair': seed=573;frontHair();break;
  case 'badge':seed=382;badge();break;
 }
 if(name==='back'||name==='hair')hairTooth(plate);
 finish(plate,name==='face'?1.15:1);
 return plate
}
// Build the grain once in sheet coordinates. Edge disturbance mixes colour
// in proportion to coverage so flyaway hairs stay clean on a dark background.
let grain;
function finish(canvas,gain){
 if(!grain){
  seed=20261231;
  const n=width*height,noise=new Float32Array(n);
  grain=new Float32Array(n*3);
  for(let j=0;j<n;j++)noise[j]=r()-.5;
  for(let i=0;i<n;i++){
   let a=0,b=0;
   for(let k=-6;k<=6;k++){
    a+=noise[i+(Math.round(k*.91)*width-k)]||0;
    b+=noise[i+Math.round(k*.65)+k*width]||0
   }
   grain[i*3]=noise[i]*19+a*8+b*3.1;
   grain[i*3+1]=.23*a;grain[i*3+2]=.24*b
  }
 }
 const ctx=canvas.getContext('2d'),im=ctx.getImageData(0,0,width,height);
 const p=im.data,src=new Uint8ClampedArray(p);
 for(let i=0;i<width*height;i++){
  let j=i*4;
  if(!src[j+3])continue;
  const dx=grain[i*3+1],dy=grain[i*3+2];
  const x=j+(dx<0?-4:4),y=j+(dy<0?-width*4:width*4);
  const a=Math.min(.43,Math.abs(dx)*.68)*(src[x+3]||0)/255;
  const b=Math.min(.43,Math.abs(dy)*.68)*(src[y+3]||0)/255;
  let g=grain[i*3]*(1.22-src[j]*.00345)*gain;
  for(let k=0;k<3;k++){
   let v=src[j+k];
   v+=((src[x+k]??v)-v)*a+((src[y+k]??v)-v)*b;
   p[j+k]=v+g+(255-v)*.06
  }
 }
 ctx.putImageData(im,0,0)
}
function render(options={}){
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(options.paper){
  c=ctx;
  let backdrop=R(870,690,1640,'#ffefdb','#ffebd3','#f7dec4');
  c.fillStyle=backdrop;c.fillRect(0,0,width,height);
  finish(canvas,.55)
 }
 for(const name of options.layers||plates)ctx.drawImage(drawPlate(name,options),0,0);
 return canvas
}
return {render,emblem,plates,width,height,drawExpression,releaseGrain(){grain=null;c=null}}
})();
