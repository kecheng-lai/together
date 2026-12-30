// Expressions painted over the original, unlettered face layers.
// Lids share endpoints and a single closed curve. The iris is occluded by both lids.
const Portrait=(()=>{
 const {ink,S,mix,random,paper,sheet}=Pencil;
 function expression(c,p,work){
  const {at,pen,E,G,wash,clip,P}=ink(c),berry='#723f3a',brown='#4a2c2a';
  const g=()=>random(58),joy=p.smile;
  function eye(x,y,dir,blink,brow){
   const closed=S(blink),o=1-closed;
   at(x,y,.008*dir,()=>{
    const b=-72-brow*17;
    const by=b-p.slope*14;
    const r=g();
    wash(14,49,75,31,'#f47d6354',.03);
    for(let j=0;j<13;j++){
     const dx=-33+j*7+r()*3,dy=36+6*r()+.004*dx*dx;
     pen([dx,dy,dx+3,dy+3,dx+6,dy+13,dx+6,dy+19*r()+5],1.5+r(),'#c8564659')
    }
    wash(12,b+6,65,15,'#b05e453d');
    const browline=[-51,by+8,-31,b-8,27,b-(work?4:14),61,b+11+p.slope*9];
    pen(browline,work?9:7.6,'#5e3833',-.21);
    for(let j=0;j<9;j++)pen(browline.map((a,i)=>a+5*(r()-.5)+(i%2?6*r()-3:2)),.55+r(),'#42242d8a');
    const top=-(work?38:53)-p.widen*11+joy*3,low=(work?30:43)+p.widen*4-joy*5;
    const y0=mix(11-joy*3,10,o),y1=mix(7-joy*6,work?-4:4,o);
    const y2=mix(-5-5*joy,top+2,o),y3=mix(-9*joy-3,top-4,o);
    const up=[-51,y0,-38,y2,33,y3,51,y1],dn=[-51,y0,mix(-38,-35,o),mix(y2,low,o),mix(33,33,o),mix(y3,low+2,o),51,y1];
    const mask=new Path2D();
    mask.moveTo(up[0],up[1]);mask.bezierCurveTo(...up.slice(2));
    mask.bezierCurveTo(dn[4],dn[5],dn[2],dn[3],dn[0],dn[1]);
    wash(10,top*.74+14*closed,70,24,'#9f54464a');
    if(o>.001){
     P(mask,G(0,-37,0,21,'#966150','#dac1b0','#fff9ec','#fff9ec','#fce6d6'));
     clip(mask,()=>{
      const ix=-2.1+dir*p.gazeX,iy=-2+p.gazeY;
      const size=p.pupil*(work?.9:.99);
      at(ix,iy,0,()=>{
       const iris=E(0,0,30,34,G(0,-32,3,33,work?'#221720':'#2d1a20','#513030',work?'#794938':'#91543a',work?'#cd8d58':'#db9050'),'#412427',3.1);
       clip(iris,()=>{
        for(let i=0;i<92;i++){
         const a=i*.077,dx=Math.sin(a),dy=Math.cos(a),q=r()*10;
         pen([dx*13,dy*14,dx*22,dy*21,dx*26-2,dy*25,dx*(32-q),dy*(37-q)],.4+r()*2.3,i%2?'#ffe6af50':'#4b262783')
        }
        wash(-4,27,23,17,'#ffc5749e');
        E(0,-3,15.75,22,G(0,-23,0,17,'#281921','#391f23','#512d27'));
        wash(2,-15,37,19,'#2922379e');
        pen([-23,14,-19,27,-7,27,3,28],3.1,'#ffe4a3b3');
        E(-12*dir,-13,7.2,8.3,'#fffaf0');E(-20*dir,-5,2.4,2.9,'#f9eadc');
        E(12*dir,14,3,4.2,'#fbeaca');E(18*dir,12,1.65,1.65,'#ffefd9');
       })
      },size,size);
      pen(up,18,'#4a22264a',.15)
     });
     pen(dn,1.85,'#934637af',.2)
    }
    // Outer canthus, soft fold, and a few outlying lashes.
    pen(up,work?9:7.5,brown,.34);
    pen(up.map((v,i)=>v-(i%2?10+o*4:0)),2.5,'#86473990');
    pen([25,y3*.53,42,y3*.42,44,y1+6,62,y1-7],7,brown,.14);
    pen([36,y3*.42,48,y1+1,55,y1-13,57,y1-18],3.6,brown);
    pen([30,y3*.52,39,y3*.39,42,y1-14,46,y1-21],2.65,'#552f2d');
    for(let j=0;j<5;j++)pen(up.map((v,i)=>v+(r()-.5)*(i%2?9:7)),1.45,'#4a272b9e');
    wash(16,27,36,7,'#ba604023');
   },dir,1)
  }
  if(work){eye(361,467,-1,p.blinkLeft,p.browLeft);eye(532,462,1,p.blinkRight,p.browRight)}
  else{eye(356,449,-1,p.blinkLeft,p.browLeft);eye(552,446,1,p.blinkRight,p.browRight)}
  const round=p.round;
  at(work?454:462,work?581:572,work?-.018:-.035,()=>{
   const w=(work?36:39)+joy*11+p.spread*16-round*29,t=p.jaw;
   const corner=2-joy*12,curved=3+joy*8,upper=curved-t*18,lower=curved+t*(52+round*29);
   const lip=[-w,corner,-w*.68,upper+2,w*.61,upper,w,corner-1];
   wash(0,lower*.67+5,w*.89,11,'#c04c3955');
   wash(0,lower*.67+8,w*.38,3,'#fff6d6eb');
   if(t>.004){
    const m=new Path2D();m.moveTo(-w,corner);m.bezierCurveTo(...lip.slice(2));
    m.bezierCurveTo(w*.62,lower+1,-w*.54,lower+4,-w,corner);
    P(m,G(0,-4,0,lower,'#70332e','#a95447','#df8163'),berry,2.4);
    clip(m,()=>{
     E(-6,lower*.74+2,w*.76,lower*.32,'#e79581');
     if(round<.48)E(-1,-11-t*9,w*.96,21.3,'#fff7e6')
    })
   }
   pen(lip,4.1-.9*t,'#66332e');
   pen(lip.map((n,j)=>j%2?n+1.45:n+.9),1.15,'#572a2b72');
   pen([-w-3,corner-5,-w+2,corner+1,-w+7,corner+4,-w+12,corner+6],3.6,berry);
   pen([w+3,corner-5,w-3,corner+2,w-6,corner+4,w-13,corner+6],3.7,berry)
  })
 }
 // Paint a second set of flowing tips into the spring-driven hair plate only once.
 function hair(src,work){
  const a=sheet(1080,1350),c=a.getContext('2d'),{pen,at}=ink(c),r=random(5921);
  function lock(curve,w,s=1){
   const jitter=(n,d=0)=>curve.map((x,i)=>x+(i%2?d*n:n)+(r()-.5)*(n*.42+3));
   pen(curve,w,'#473030',-.19);
   pen(curve,w*.83,'#674c46',-.18);
   for(let i=0;i<w*2.35;i++){
    let width=(r()-.5)*w,dx=r()-.5;
    const b=curve.map((x,j)=>x+((j%2?s*width*.49:width)*[.63,1.16,1.07,.31][j>>1])+(r()-.5)*5);
    pen(b,.45+r()*2.1,dx<-.12?'#251320b8':dx>.28?'#ffc79966':'#482b31df',r()-.5)
   }
   pen(jitter(w*.58,.32*s),1.6,'#42242bc9');
   pen(jitter(w*-.56,-.27*s),1.4,'#563133bd')
  }
  if(!work){
   for(const side of [-1,1])at(540,side===1?-5:18,0,()=>{
    lock([163,246,362,292,442,425,246,558],51,1);
    lock([260,359,316,410,421,605,248,690],58,-1);
    lock([255,384,404,436,411,604,334,660],14);
    lock([206,451,386,527,292,728,163,707],46);
    lock([174,714,362,688,351,534,239,481],22);
    pen([310,396,479,516,361,693,270,710],3.4,'#392328ae');
    pen([242,615,323,704,187,736,163,694],2.2,'#392328ab');
   },side,1)
  }
  c.drawImage(src,0,0);
  if(!work){
   lock([504,114,402,33,574,-18,582,69],6,1);
   lock([484,107,477,48,582,10,620,100],3.5);
   lock([336,254,306,207,223,255,211,344],9);
   lock([598,154,720,120,774,341,902,285],13);
   pen([646,223,737,239,917,409,950,298],2.8,'#512d35');
   for(const side of [1,-1])at(540,side===1?3:22,side===1?-.029:.026,()=>{
    lock([145,222,209,344,426,473,273,634],20,-1);
    lock([264,318,321,451,471,508,360,604],12);
    lock([257,481,319,567,261,658,212,677],17);
    lock([230,548,318,656,226,754,158,675],18,-1);
    lock([267,414,300,566,457,547,319,677],side===1?12:5);
    lock([198,245,264,277,392,366,417,332],side===1?4:1);
    lock([204,440,313,585,239,660,189,697],15);
    lock([232,406,329,543,382,556,407,527],5);
    pen([183,673,266,801,401,573,306,509],3.7,'#4e2a31cf');
    if(side===1)pen([257,294,331,315,407,543,456,463],2.1,'#4c2b2f');
    pen([214,661,292,702,289,719,359,672],1.9,'#492531bc');
    pen([211,328,260,431,362,546,279,623],3,'#e3ac8473');
    pen([223,473,267,546,269,640,188,647],3,'#361526ad')
    lock([221,558,289,604,282,685,209,691],10);
    lock([90,690,210,790,199,619,287,536],5);
    if(side===-1){
     lock([312,345,376,367,463,321,420,294],4);
     lock([277,537,332,626,399,530,377,512],12);
     pen([178,649,256,789,401,626,388,592],4,'#4f3333d1')
    }
   },side,1)
  }else{
   lock([383,224,282,287,177,558,302,689],10);
   lock([727,262,800,381,830,529,737,630],7);
   lock([453,194,395,338,425,421,477,428],7)
  }
  c.globalCompositeOperation='source-atop';paper(c,0,0,1080,820,'warm',.27);
  return a
 }
 return {expression,hair}
})();
