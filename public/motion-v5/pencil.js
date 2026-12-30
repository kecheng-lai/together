// A pressure-sensitive pencil. Curves keep the same irregularities between frames.
const Pencil=(()=>{
 const PI=Math.PI, mix=(a,b,t)=>a+(b-a)*t,sat=x=>Math.min(1,Math.max(0,x)),S=t=>sat(t)**2*(3-2*sat(t));
 function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
 const sheet=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a};
 function ink(c){
  const P=(d,f,l,w=2)=>{
   const p=typeof d==='string'?new Path2D(d):d;
   if(f){c.fillStyle=f;c.fill(p)}if(l){c.strokeStyle=l;c.lineWidth=w;c.stroke(p)}return p
  };
  const L=(d,l,w)=>P(d,null,l,w);
  function E(x,y,w,h,f,l,b,t=0){const p=new Path2D();p.ellipse(x,y,w,h,t,0,2*PI);return P(p,f,l,b)}
  const tint=(g,cols)=>{cols.forEach((s,i)=>g.addColorStop(i/(cols.length-1),s));return g};
  const G=(x,y,X,Y,...colors)=>tint(c.createLinearGradient(x,y,X,Y),colors);
  const R=(x,y,r,...colors)=>tint(c.createRadialGradient(x,y,0,x,y,r),colors);
  function wash(x,y,w,h,hex,a=0){c.save();c.translate(x,y);c.rotate(a);c.scale(w,h);
   c.fillStyle=R(0,0,1,hex,hex.slice(0,7)+'00');c.fillRect(-1,-1,2,2);c.restore()}
  function clip(p,fn){c.save();c.clip(typeof p==='string'?new Path2D(p):p);fn();c.restore()}
  function at(x,y,a,fn,sx=1,sy=1){c.save();c.translate(x,y);c.rotate(a);c.scale(sx,sy);fn();c.restore()}
  function outline(d,color='#543136',w=2.8){
   L(d,color,w);at(-1.2,.9,0,()=>L(d,color.slice(0,7)+'55',1.1));at(1.1,-.75,0,()=>L(d,color.slice(0,7)+'38',1.4))
  }
  // Tapered cubic with aligned normals. For eyelashes, fabric and hair.
  function pen(a,w,f,skew=0){
   const p=new Path2D(),back=[],[x,y,u,v,h,k,X,Y]=a;
   const n=Math.min(54,Math.floor(7+(Math.hypot(u-x,v-y)+Math.hypot(h-u,k-v)+Math.hypot(X-h,Y-k))/6));
   for(let j=0;j<=n;j++){
    const t=j/n,s=1-t,px=x*s**3+3*u*s*s*t+3*h*s*t*t+X*t**3,py=y*s**3+3*v*s*s*t+3*k*s*t*t+Y*t**3;
    const dx=s*s*(u-x)+2*s*t*(h-u)+t*t*(X-h),dy=s*s*(v-y)+2*s*t*(k-v)+t*t*(Y-k);
    const r=w*.5*Math.pow(Math.sin(t*PI),.57)*(1+skew*(t*2-1))/(Math.hypot(dx,dy)||1);
    if(j===0)p.moveTo(px,py);else p.lineTo(px-r*dy,py+r*dx);
    back.push(px+r*dy,py-r*dx)
   }
   for(let j=back.length-2;j>=0;j-=2)p.lineTo(back[j],back[j+1]);
   p.closePath();P(p,f)
  }
  c.lineJoin=c.lineCap='round';
  return {P,L,E,G,R,wash,clip,at,outline,pen}
 }
 const papers={};
 function grain(key='warm'){
  if(papers[key])return papers[key];
  const skin=key==='skin',cloth=key==='cloth',a=sheet(320,320),c=a.getContext('2d'),r=random(327);
  const im=c.createImageData(320,320),p=im.data;
  for(let i=0;i<p.length;i+=4){
   const n=r()-.5,xyz=n>0?[255,246,224]:(cloth?[27,16,39]:[107,58,36]);
   for(let j=0;j<3;j++)p[i+j]=xyz[j];p[i+3]=Math.abs(n)*(skin?64:102)
  }
  c.putImageData(im,0,0);
  for(let n=0;n<7;n++){
   c.beginPath();
   for(let j=0;j<1330;j++){
    const x=r()*320,y=r()*320,h=r()*16+2,k=(cloth&&n<2?-.61:.82)+(r()-.5)*.21;
    c.moveTo(x,y);c.lineTo(x+h*k,y-h)
   }
   c.strokeStyle=n%3?'#fff5ce20':cloth?'#1c102347':'#aa552225';c.lineWidth=.42+r()*.87;c.stroke()
  }
  papers[key]=a;return a
 }
 const patterns=new WeakMap();
 function paper(c,x,y,w,h,key='warm',amount=.45){
  if(!patterns.has(c))patterns.set(c,{});
  const palette=patterns.get(c);
  c.save();c.globalAlpha*=amount;c.fillStyle=palette[key]??=c.createPattern(grain(key),'repeat');c.fillRect(x,y,w,h);c.restore()
 }
 return {mix,random,sat,S,ink,sheet,paper,grain}
})();
