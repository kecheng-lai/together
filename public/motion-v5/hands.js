// One wrist-local model from palm to dorsal view. All lengths are in model units.
const Atelier=(()=>{
 const {S,mix,sat,ink,paper}=Pencil;
 const digits=[
  [-52,-134,12.6, 42,29,24,-.32,.016],
  [-21,-149,14.4, 54,43,30,-.115,-.012],
  [13,-156,15, 57,47,34,.041,-.024],
  [46,-150,14.5, 55,42,29,.222,-.046],
  [38,-54,18.9, 44,40,32,.34,.69]
 ];
 function joints(a){
  const {rotation:r,splay:u,phase:m}=a;
  const sn=Math.sin(r),cs=Math.cos(r),edge=sn*sn;
  const span=Math.hypot(cs,sn*.36);
  // Shorter outer fingers curl first. Distal joints lag the wrist.
  const fingers=digits.map(([x,y,w,l,k,h,abduct,bias],i)=>{
   const thumb=i===4;
   const spread=thumb?.92+abduct*u:mix(bias,abduct,u);
   let X=x,Y=y,Z=thumb?14:-.003*x*x;
   const nodes=[],depth=()=>Z*cs-X*sn;
   const project=(radius)=>nodes.push([X*cs+Z*sn,Y,radius,depth()]);
   project(w*1.08);
   for(let j=0;j<3;j++){
    const d=[l,k,h][j];
    const bend=thumb?
     [.04,.21,.07][j]+.26*edge:
     (.06+(.1+.011*i)*edge+.037*(i-1.8)*m)*[.55,1.42,2.3][j]+.03*Math.sin(i+m*2);
    const rad=spread+(thumb?[-.104,-.413,-.68][j]:[.05,.081,-.16][j]*(1.5-i)*u*.37+m*(.021+j*.013)*u);
    X+=Math.sin(rad)*Math.cos(bend)*d;
    Y-=Math.cos(rad)*Math.cos(bend)*d;
    Z+=Math.sin(bend)*d;
    project(w*(thumb?[.9,.84,.72]:[1,.9,.79])[j])
   }
   return {nodes,depth:nodes[1][3],i}
  });
  return {fingers,cs,sn,span,edge}
 }
 function fingerPath(nodes){
  const p=new Path2D(),flanks=[];
  for(const sign of [1,-1]){
   const pts=nodes.map(([x,y,r],i)=>{
    const a=nodes[Math.max(0,i-1)],b=nodes[Math.min(3,i+1)],u=Math.atan2(b[0]-a[0],a[1]-b[1]);
    return [x+sign*Math.cos(u)*r,y+sign*Math.sin(u)*r,u]
   });
   flanks.push(pts)
  }
  const [a,b]=flanks;
  p.moveTo(...a[0].slice(0,2));
  function edge(v,t,j){
   const s=j===0?.34:.23,dx=(t[0]-v[0])*s,dy=(t[1]-v[1])*s;
   p.bezierCurveTo(v[0]+dx-(j===0?2:0),v[1]+dy,t[0]-dx-1.3,t[1]-dy,t[0],t[1])
  }
  for(let j=0;j<3;j++)edge(a[j],a[j+1],j);
  const phi=a[3][2],sx=Math.sin(phi)*nodes[3][2]*1.41,sy=-Math.cos(phi)*nodes[3][2]*1.41;
  p.bezierCurveTo(a[3][0]+sx,a[3][1]+sy,b[3][0]+sx,b[3][1]+sy,b[3][0],b[3][1]);
  for(let j=3;j>0;j--)edge(b[j],b[j-1],j);
  return p
 }
 function hand(c,a){
  const {P,pen,L,at,E,G,wash,clip,outline}=ink(c);
  const {cs,sn,span,edge,fingers}=joints(a);
  const dark='#6b3831',dorsal=cs<0,side=dorsal?-1:1;
  const h=46-11*edge;
  const palm=new Path2D();
  palm.moveTo(-h,38);palm.bezierCurveTo(-h+6,-23,-h-7,-27,-62*span-4,-82);
  palm.quadraticCurveTo(-74*span-2,-104,-65*span,-144);
  palm.bezierCurveTo(-20*span,-168,41*span,-168,61*span,-158);
  palm.bezierCurveTo(72*span,-126,74*span+8,-90,64*span+3,-60);
  palm.bezierCurveTo(h+6,-35,h-2,-30,h,38);palm.closePath();
  const base=(fn)=>at(0,0,0,fn,side,1);
  const fill=G(-73,0,70,0,'#d39379','#f9c8af','#ffdbc0','#ffe2c9','#f5c6a9','#e3a590');
  // The thumb is occluded behind the metacarpals at the narrowest aspect.
  const thumbVisibility=1-S((.17-cs)/.4)*S((cs+.64)/.39);
  const parts=fingers.map(v=>({...v,path:fingerPath(v.nodes)})).sort((q,w)=>q.depth-w.depth);
  // Unify the contour before applying colour. Finger bases have no transverse cuts.
  base(()=>{P(palm,fill);outline(palm,dark,3.05)});
  for(const f of parts){
   c.save();if(f.i===4)c.globalAlpha*=thumbVisibility;
   outline(f.path,dark,3.15);c.restore()
  }
  base(()=>{
   P(palm,fill);
   clip(palm,()=>{
    wash(2,-81,72,89,'#fff5dcd4');wash(-41,-94,45,79,'#e47c6741');
    wash(27,-38,42,55,'#e97a6455');
    wash(0,6,67,27,'#7d41435e');
    c.save();c.globalAlpha*=S(Math.abs(cs)/.45);
    at(0,0,0,()=>{
     if(!dorsal){
      pen([-58,-116,-18,-128,8,-108,20,-105],2.5,'#ad5c489e');
      pen([-58,-117,-17,-121,1,-102,0,-99],1,'#fffae8');
      pen([-50,-88,-22,-104,5,-99,43,-78],2.3,'#b9635396');
      pen([46,-97,12,-88,12,-48,4,-35],2.9,'#b2614894');
      pen([36,-86,20,-74,23,-45,9,-37],5,'#fff2dbba');
      for(let i=0;i<6;i++)pen([-60+i*2,-79+i*2,-42+i,-70,-43+i,-61,-33+i,-56],1.25,'#b66d5255')
     }else{
      for(let j=-2;j<=1;j++){
       const x=j*29+13;
       pen([x*.57,-32,x*.93,-84,x,-92,x,-145],3,'#b6775e57');
       pen([x*.57-5,-32,x*.93-7,-84,x-6,-92,x-6,-145],5,'#fff6df48')
      }
     }
    },span,1);
    c.restore();paper(c,-80,-178,170,223,'skin',.81)
   })
  });
  for(const f of parts){
   const {path:p,nodes:n,i}=f,[x,y,w]=n[0],[u,v]=n[1],[X,Y,R]=n[3];
   const d=Math.hypot(X-x,Y-y)||1,dx=(y-Y)/d*w,dy=(X-x)/d*w;
   const thumb=i===4;
   c.save();if(thumb)c.globalAlpha*=thumbVisibility;
   const shade=G(x-dx,y-dy,x+dx,y+dy,'#e4a189','#fac8ac','#ffdac0','#ffe1c7','#f3bda1');
   P(p,shade);
   clip(p,()=>{
    wash(X,Y,R*2.1,R*2.6,'#e7726851');
    for(let j=1;j<=2;j++){
     const [U,V,r]=n[j];
     wash(U,V,r*1.25,r*1.28,'#d46a5947');
     pen([U-r*.72,V+3,U-r*.5,V+1,U+r*.3,V-2,U+r*.73,V],1.45,dorsal?'#bb735473':'#a8584671');
     pen([U-r*.5,V-1,U-r*.3,V-3,U+.2*r,V-5,U+.41*r,V-4],1.2,'#cd825d77')
    }
    paper(c,Math.min(x,X)-48,Y-30,Math.abs(X-x)+95,y-Y+41,'skin',.76);
    const shine=S((-cs+(thumb?.28:0))/.71);
    if(shine>0){
     c.globalAlpha*=shine;
     const a=Math.atan2(X-n[2][0],n[2][1]-Y);
     at(X,Y,a,()=>{
      P('M-7 -5Q-2 -10 7 -5Q10 2 7 11Q0 15 -7 11Q-9 2 -7 -5','#fce4d3','#bd7b609e',1.35);
      pen([-6,-4,-3,-7,2,-6,6,-5],2.9,'#fff8e9');
      E(3,3,1.6,3.5,'#fffbf6')
     },R/12,R/12)
    }
   });
   // Feather the metacarpal junction; depth ordering separates crossed fingers.
   const fade=G(x,y,X,Y,'#f3c69f00','#a86750b8',dark,dark);
   L(p,fade,2.05);
   wash(x,y,w*1.08,w*1.65,'#ffdbc1ed');
   if(thumb&&cs>.2)wash(x+4,y-11,18,27,'#ffdec6c4',.32);
   c.restore()
  }
 }
 function band(c){
  const {P,pen,L,G}=ink(c);
  const gold=G(-61,0,62,1,'#c28c54','#f5d999','#b47943','#ffebb6','#bd8d5b');
  P('M-63 -66 Q-18 -48 62 -63 L64 -8 Q6 3 -62 -6Z','#ffebd2','#483342',2);
  P('M-65 -67Q-14 -50 65 -70L64 -13Q19 1 -64 -10Z',G(-64,0,62,0,'#2a223b','#49455c','#393950','#241e36'),'#271c32',3);
  L('M-62 -29Q0 -16 64 -31',gold,3.9);
  L('M-62 -35Q0 -22 64 -37',gold,1.5);
  L('M-62 -60Q0 -43 64 -62','#dfd3c98a',1.8);
  for(let i=-60;i<61;i+=5)pen([i,-54-i*i*.002,i+1,-43,i+1,-29,i+1,-8-i*i*.002],1,'#dedcee46');
  P('M8 -26L19 -30L23 -42L27 -30L38 -27L27 -23L23 -11L19 -23Z',gold,'#492e34',1.5)
 }
 function sleeve(c,s,e,fore){
  const {P,L,G,outline,clip,wash,pen,at}=ink(c);
  const x=e[0]-s[0],y=e[1]-s[1],d=Math.max(1,Math.hypot(x,y)),w=fore?88:103;
  at(s[0],s[1],Math.atan2(-x,y),()=>{
   const b=new Path2D();
   if(fore){
    b.moveTo(-89,5);
    b.bezierCurveTo(-92,-48,-66,-83,-15,-84);
    b.bezierCurveTo(53,-88,84,-65,87,-12);
    b.quadraticCurveTo(104,d*.25,81,d*.49);
    b.quadraticCurveTo(83,d*.56,73,d*.63);
    b.quadraticCurveTo(82,d*.66,74,d*.72);
    b.bezierCurveTo(87,d*.79,67,d-42,62,d-21);
    b.quadraticCurveTo(0,d-2,-60,d-18);
    b.quadraticCurveTo(-77,d-40,-72,d*.82);
    b.quadraticCurveTo(-88,d*.76,-79,d*.67);
    b.quadraticCurveTo(-95,d*.56,-88,d*.42);
    b.bezierCurveTo(-100,d*.31,-87,d*.24,-92,d*.18);b.quadraticCurveTo(-98,d*.1,-89,5)
   }else{
    b.moveTo(-104,2);b.bezierCurveTo(-108,-133,93,-148,103,-14);
    b.bezierCurveTo(115,d*.17,101,d*.33,96,d*.46);
    b.quadraticCurveTo(102,d*.58,92,d*.69);
    b.quadraticCurveTo(99,d*.79,84,d*.88);
    b.bezierCurveTo(91,d+115,-104,d+98,-87,d*.92);
    b.quadraticCurveTo(-103,d*.78,-94,d*.63);
    b.bezierCurveTo(-106,d*.47,-99,d*.23,-104,2)
   }
   b.closePath();
   const cols=['#251d35','#3d3653','#514761','#615771','#433b56','#2f2a42'];
   if(!fore)cols.reverse();
   P(b,G(-w,0,w,0,...cols));outline(b,'#2b2239',3.5);
   clip(b,()=>{
    wash(fore?-52:53,d*.72,62,d*.95,'#1b112a87',-.12);
    wash(fore?34:-38,d*.22,62,d*.67,'#b0a6c443',.13);
    wash(15,fore?-32:-54,109,73,fore?'#171027b9':'#dbcfd348',-.09);
    for(const [h,dir,slant,volume] of (fore?[[.10,-1,.17,.97],[.14,1,.8,.9],[.28,-1,.27,1.18],[.43,1,-.27,.67],[.66,-1,.18,.92],[.73,1,.33,.88],[.81,-1,-.08,1]]:[[.18,-1,-.12,.55],[.32,1,.22,.77],[.55,-1,.35,.78],[.69,1,.41,1],[.78,-1,.59,1],[.85,1,.21,.88]])){
     at(dir*w,h*d,dir*slant,()=>{
      P('M-32 -19Q41 -6 152 73Q64 44 4 36Z',G(2,-10,26,53,'#10091c58','#21142f9d','#d5c2d331','#130d1f00'));
      pen([-11,1,56,11,104,62,150,71],8,'#1c183297',-.6);
      pen([-11,19,28,30,61,24,112,61],5,'#d0bed24a',-.42);
      pen([3,24,29,33,63,32,94,47],2,'#b49fc54d');
     },-dir*volume,volume*sat(d/224))
    }
    if(fore){
     pen([-74,85,-29,128,52,109,81,154],3.8,'#e1cfe661');
     pen([76,74,72,187,34,d-88,55,d-65],4,'#21193263');
     at(0,d,0,()=>{
      pen([-81,-137,-39,-71,0,-95,71,-84],16,'#1c123072');
      pen([-80,-115,-19,-63,48,-97,78,-80],7,'#9c8cb465')
     })
    }else{
     L('M-102 16C-41 -32 47 -38 109 -2','#19152783',3);
     L('M-102 22C-41 -26 47 -32 109 4','#b6b2c467',2.2);
     pen([-99,-30,-65,19,-72,109,-68,172],9,'#ead9ec33');
     pen([71,13,43,142,14,151,-15,241],12,'#2216334f')
    }
    paper(c,-150,-118,310,d+240,'cloth',.72)
   });
   if(fore)at(0,d,0,()=>band(c))
  })
 }
 function prepare(body){
  MoonArms.prepare(body);
  const c=body.tailored.getContext('2d'),{at,pen,wash}=ink(c);
  c.save();c.setTransform(1,0,0,1,0,-580);c.globalCompositeOperation='source-atop';
  for(const dir of [-1,1])at(540,0,0,()=>{
   wash(246,938,129,89,'#f5d6bb32',.14);
   wash(199,1255,109,139,'#8e7a9247',.13);
   wash(263,1457,85,193,'#10091f5c',.26);
   wash(115,966,40,185,'#100b1d72',.28);
   wash(47,907,46,93,'#a2644757',-.26);
   pen([277,1021,280,1079,239,1139,247,1241],8,'#1911245f');
   pen([300,1074,222,1190,305,1234,202,1388],13,'#cab8be26');
   pen([309,1277,241,1311,206,1435,88,1515],19,'#1812293a');
   pen([323,1237,249,1292,248,1367,111,1495],10,'#bba5c72b');
   pen([275,1547,253,1586,178,1620,76,1697],24,'#98849c2c');
   pen([263,1568,231,1626,152,1642,96,1696],16,'#1a142948')
  },dir,1);
  paper(c,0,604,1080,1570,'cloth',.23);c.restore()
 }
 function drawLower(c,a){
  const {at,wash}=ink(c),{w,e,angle,sign,handScale:k}=a;
  at(w[0],w[1],angle,()=>{
   if(a.rotation>1.8){
    c.save();c.globalAlpha*=S((a.rotation-1.8)/1.1);
    wash(8,-113,117,220,'#31172d99',.01);wash(4,-202,79,126,'#33182c91',.06);c.restore()
   }
   hand(c,a)
  },sign*k,k);
  sleeve(c,e,w,true)
 }
 return {prepare,torso:MoonArms.torso,joints,drawUpper:(c,a)=>sleeve(c,a.s,a.e,false),drawLower}
})();
