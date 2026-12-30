// A layered near-frontal portrait. Public coordinates use the model's drawing units.
const MoonActor=(()=>{
 'use strict';
 const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
 const mix=(a,b,x)=>a+(b-a)*x;
 const smooth=x=>clamp(x)**2*(3-2*clamp(x));
 const radians=Math.PI/180;
 function track(keys,t){
  if(typeof keys==='number')return keys;
  if(t<=keys[0][0])return keys[0][1];
  for(let i=1;i<keys.length;i++){
   const [at,value]=keys[i], [start,prev]=keys[i-1];
   if(t<=at)return mix(prev,value,smooth((t-start)/(at-start)))
  }
  return keys.at(-1)[1]
 }
 function sample(tracks,t){
  const result={};
  for(const [key,keys] of Object.entries(tracks))result[key]=track(keys,t);
  return result
 }
 const defaults={breath:.4,blink:0,smile:0,widen:0,pupil:1,browLeft:0,browRight:0,
  slope:0,jaw:0,round:0,spread:0,gazeX:0,gazeY:0,yaw:0,pitch:0,roll:0,lean:0,side:0};
 const ranges={blink:[0,1],blinkLeft:[0,1],blinkRight:[0,1],breath:[0,1],smile:[0,1],widen:[-.9,1.25],
  pupil:[.68,1.23],slope:[-1,1],browLeft:[-1,1],browRight:[-1,1],jaw:[0,1],round:[0,1],spread:[0,1],
  yaw:[-1,1],pitch:[-1,1],roll:[-18,18],lean:[-.6,1],side:[-1,1],gazeX:[-12,12],gazeY:[-7,7]};
 // Low to high priority. Each layer owns only the channels it writes.
 function blend(base,layers){
  const out={...defaults,...base};
  for(const {values,weight=1,mode} of layers){
   for(const [key,value] of Object.entries(values)){
    const from=out[key]??(key.startsWith('blink')?out.blink:0);
    out[key]=mix(from,mode==='add'?from+value:mode==='max'?Math.max(from,value):value,clamp(weight))
   }
  }
  return out
 }
 const actions={
  blink:t=>({blink:MoonMotion.blinkAt(t)}),
  lookAt:(x,y)=>({gazeX:x,gazeY:y}),
  tiltHead:roll=>({roll}),
  nod:t=>({pitch:track([[0,0],[.13,-.13],[.39,.7],[.76,0]],t)}),
  leanForward:lean=>({lean}),
  smile:smile=>({smile}),
  speak:(jaw,round=0,spread=0)=>({jaw,round,spread})
 };
 function brow(ctx,p,side,x,y,lift,paint){
  const height=side<0?p.browLeft:p.browRight;
  ctx.save();ctx.translate(x,y+lift-18*height);ctx.rotate(side*p.slope*.177);
  ctx.translate(-x,-y);paint();ctx.restore()
 }
 // Two joined cubics. Corner lift remains independent of articulation.
 function mouth(c,p,x,y,angle){
  const j=p.jaw,s=p.smile,o=p.round,w=p.spread;
  const a=(43+14*s+10*w-6*j)*(1-.58*o);
  const b=2-17*s, top=2+4*s-j*(18+10*o+3*w), bottom=top+j*(49+9*s+6*o);
  const curve=(z,round)=>[ -a*round,z+(z-b)/3,a*round,z+(z-b)/3,a,b];
  c.save();c.translate(x,y+2*j);c.rotate(angle);
  const path=new Path2D();
  path.moveTo(-a,b);path.bezierCurveTo(...curve(top,.52+.46*o));
  path.bezierCurveTo(a*(.55+.36*o),bottom+(bottom-b)/3,-a*(.56+.36*o),bottom+(bottom-b)/3,-a,b);
  const ramp=(lo,hi,...colors)=>{
   const g=c.createLinearGradient(0,lo,0,hi);
   colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
  };
  const line=(shape,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(shape)};
  c.fillStyle='#ed906a34';c.beginPath();c.ellipse(0,bottom+1,a+6,6,0,0,Math.PI*2);c.fill();
  if(j>.01){
   c.fillStyle=ramp(top,bottom,'#56252a','#8a3934','#bd6252');c.fill(path);
   c.save();c.clip(path);
   const tongue=new Path2D();
   tongue.moveTo(-a,bottom);tongue.quadraticCurveTo(-a*.3,top+j*10,a,bottom-j*16);
   tongue.lineTo(a,70);tongue.lineTo(-a,70);tongue.closePath();
   c.fillStyle=ramp(top,bottom,'#9e493e','#ed8b73','#ffb899');c.fill(tongue);
   line(tongue,'#923832',1.2);
   const teeth=new Path2D(),ty=top+j*(12+5*s+4*w)*(1-o);
   teeth.moveTo(-a,-55);teeth.lineTo(-a,ty-5);teeth.quadraticCurveTo(0,ty+3,a,ty-5);
   teeth.lineTo(a,-55);teeth.closePath();
   if(o<.8){c.fillStyle=ramp(top,ty+1,'#efc9b7','#fff8e8');c.fill(teeth);line(teeth,'#72342b',1)}
   c.restore()
  }
  line(path,'#66302a',1.85+j*.56);
  for(const side of [-1,1]){
   c.save();c.scale(side,1);c.globalAlpha=1-.85*o;
   const flick=new Path2D();flick.moveTo(a+1,b-1.6);flick.quadraticCurveTo(a-3,b+2,a-9,b+1+4*s);
   line(flick,'#6a3229',3.1);c.restore()
  }
  const shine=new Path2D();shine.moveTo(-11,bottom+9);shine.quadraticCurveTo(1,bottom+12,14,bottom+8);
  line(shine,'#fff6e3cb',3);c.restore()
 }
 function sheet(w,h){
  const c=document.createElement('canvas');c.width=Math.ceil(w);c.height=Math.ceil(h);return c
 }
 async function plate(model,layer,density,procedural,sprites){
  const {box:[x,y,w,h],names}=layer,canvas=sheet(w*density,h*density);
  const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';
  for(const name of names){
   let src=sprites?.[name];
   if(!src&&!procedural){
    const n=model.portrait.plates.indexOf(name)+1;
    const image=new Image();image.decoding='async';
    image.src=new URL(String(n).padStart(2,'0')+'-'+name+'.png',model.assets).href;
    try {await image.decode();src=image}catch{ /* Source drawing is the offline fallback. */ }
   }
   if(!src){
    await new Promise(resolve=>setTimeout(resolve,0));
    src=model.portrait.render({layers:[name]})
   }
   const sx=src.width/model.width,sy=src.height/model.height;
   ctx.drawImage(src,x*sx,y*sy,w*sx,h*sy,0,0,canvas.width,canvas.height);
   if(!sprites?.[name]){
    if(src instanceof HTMLCanvasElement)src.width=src.height=1;
    else src.removeAttribute('src')
   }
  }
  return {image:canvas,x,y,w,h}
 }
 function layer(ctx,p){ctx.drawImage(p.image,p.x,p.y,p.w,p.h)}
 // Short vertical strips approximate the curved facial plane. The nose moves
 // furthest, the ears least. Globe, lids, cheeks and rim use the same map.
 function curveFace(ctx,p,cx,turn,n){
  if(Math.abs(turn)<.001){layer(ctx,p);return}
  const {image,x,y,w,h}=p;
  const map=u=>cx+u*(1-.022*turn*turn)+turn*(23-.00046*u*u);
  let a=0,left=map(x-cx);
  for(let i=1;i<=n;i++){
   const b=Math.round(image.width*i/n),right=map(x-cx+w*b/image.width);
   ctx.drawImage(image,a,0,b-a,image.height,left,y,right-left+.55,h);
   left=right;a=b
  }
 }
 const faceKeys=['smile','widen','gazeX','gazeY','blinkLeft','blinkRight','pupil','browLeft','browRight','slope','jaw','round','spread'];
 function expression(model,density){
  const [x,y,w,h]=model.features,canvas=sheet(w*density,h*density);
  const ctx=canvas.getContext('2d'),texture=sheet(canvas.width,canvas.height);
  const g=texture.getContext('2d'),noise=g.createImageData(canvas.width,canvas.height);
  let seed=53;
  for(let i=0;i<noise.data.length;i+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const v=seed>>>24;
   noise.data[i]=noise.data[i+1]=noise.data[i+2]=v>127?255:0;
   noise.data[i+3]=Math.abs(v-128)*.18
  }
  g.putImageData(noise,0,0);
  let last='';
  return {image:canvas,x,y,w,h,update(p){
   const key=faceKeys.map(k=>Math.round(p[k]*(k.startsWith('gaze')?7:80))).join(',');
   if(key===last)return;
   last=key;
   ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.save();ctx.scale(canvas.width/w,canvas.height/h);ctx.translate(model.origin[0]-x,model.origin[1]-y);
   model.portrait.drawExpression(ctx,p);ctx.restore();
   ctx.save();ctx.globalCompositeOperation='source-atop';ctx.drawImage(texture,0,0);ctx.restore()
  }}
 }
 async function create(model,{density=1,procedural=false,quality=1,costume=null,sprites=null}={}){
  const art={};
  density=clamp(density,.45,1.6);
  for(const [key,value] of Object.entries(model.plates)){
   art[key]=await plate(model,value,Math.min(density,value.maxDensity||1.6),procedural,sprites)
  }
  model.portrait.releaseGrain?.();
  if(costume){
   art.body.pin=art.pin;
   costume.prepare(art.body)
  }
  const details=expression(model,Math.max(.72,density));
  const [cx,cy]=model.eyes,[nx,ny]=model.neck;
  let spring=0,velocity=0,ready=false;
  const limit={...ranges,...model.ranges};
  function pose(params){
   const p={...defaults,...params};
   for(const [key,[min,max]] of Object.entries(limit)){
    const fallback=defaults[key]??p.blink;
    p[key]=clamp(Number.isFinite(p[key])?p[key]:fallback,min,max)
   }
   return p
  }
  function draw(ctx,params,dt=0){
   const p=pose(params),air=p.breath-.4,down=p.pitch,turn=p.yaw;
   const lean=p.lean,side=p.side,roll=p.roll*radians;
   const drive=roll+.13*turn+.09*side;
   if(!ready||!quality){spring=drive;velocity=0;ready=true}
   let time=Math.min(.1,dt);
   while(time>0){
    const step=Math.min(time,1/90);
    velocity+=((drive-spring)*model.hair.stiffness-velocity*model.hair.damping)*step;
    spring+=velocity*step;time-=step
   }
   const sway=clamp(spring-drive,-.14,.14)*model.hair.amount;
   const head=(fn)=>{
    ctx.save();
    ctx.translate(nx+side*36+turn*6,ny-5.6*air+down*9+lean*8-p.smile*2);
    ctx.rotate(roll);ctx.scale(1+lean*.082,1+lean*.082);ctx.translate(-nx,-ny);
    fn();ctx.restore()
   };
   const hair=(part,amount)=>{
    ctx.save();ctx.translate(cx+turn*amount*6,cy-213+down*amount*3);
    ctx.rotate(sway*amount);ctx.translate(-cx,213-cy);layer(ctx,part);ctx.restore()
   };
   head(()=>hair(art.back,.84));
   // A planted waist. The upper torso shears towards the neck and the collar
   // follows the ribcage. The badge is bound to the clothing plate.
   ctx.save();ctx.translate(nx+side*36,ny-8.4*air+lean*3);
   ctx.transform(1+.011*air+.026*lean,side*(costume ? .032 : .049),-side*(costume ? .077 : .29),1+.014*air+.018*lean,0,0);
   ctx.translate(-nx,-ny);
   if(costume)costume.torso(ctx,art.body,p);
   else layer(ctx,art.body);
   ctx.restore();
   details.update(p);
   head(()=>{
    const slices=quality?18:8;
    const plane=(part,depth=1)=>{
     ctx.save();ctx.translate(cx,cy+down*12*depth);
     ctx.scale(1,1-.048*down*down+.015*p.jaw);ctx.translate(-cx,-cy);
     curveFace(ctx,part,cx,turn*depth,slices);ctx.restore()
    };
    plane(art.face);plane(details);
    hair(art.hair,.43);
    if(art.accessory)plane(art.accessory,1.06)
   })
  }
  return {model,draw,pose,reset(){ready=false},dispose(){
   for(const part of [...Object.values(art),details])part.image.width=part.image.height=1
  }}
 }
 return {create,defaults,actions,track,sample,blend,smooth,mouth,brow}
})();
