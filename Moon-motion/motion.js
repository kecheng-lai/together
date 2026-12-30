// Shared head-on performance. Time is in seconds, distances in portrait units.
const MoonMotion=(()=>{
 'use strict';
 const duration=12;
 const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
 const smooth=t=>t*t*(3-2*t);
 function ease(time,start,end){return smooth(clamp((time-start)/(end-start)))}
 function track(keys,t){
  for(let i=1;i<keys.length;i++){
   const [a,x]=keys[i-1],[b,y]=keys[i];
   if(t<=b)return x+(y-x)*ease(t,a,b)
  }
  return keys.at(-1)[1]
 }
 // Quick closing phase, brief contact, slower opening.
 function blinkAt(t){
  if(t<0||t>=.265)return 0;
  return ease(t,0,.078)*(1-ease(t,.116,.265))
 }
 // Split the closed lid at t=.5 and reverse its two cubics to make
 // the lower contour. Both edges then meet exactly for either eye shape.
 function eyelids(blink,top,bottom,closed){
  const blend=(a,b)=>a.map((v,i)=>v+(b[i]-v)*blink);
  const [x,y,a,b,d,e,u,v]=closed;
  const upper=blend(top,closed);
  const lower=blend(bottom,[
   u,v,(u+d)/2,(v+e)/2,(u+2*d+a)/4,(v+2*e+b)/4,
   (u+3*d+3*a+x)/8,(v+3*e+3*b+y)/8,(x+2*a+d)/4,(y+2*b+e)/4,(x+a)/2,(y+b)/2,x,y
  ]);
  return {upper,lower}
 }
 const blinks=[1.21,4.56,7.92,8.30,11.12];
 const smiles=[[0,.32],[.8,.25],[1.4,.13],[1.92,.15],[2.8,.84],[3.4,1],
  [4.08,.98],[5.72,.26],[6.55,.04],[7.97,.11],[8.58,.31],[9.44,.92],[10.2,.78],[11.77,.32],[12,.32]];
 const glances=[
  // start, travel, horizontal and vertical destination
  [0,0,0,0],[.65,.16,7.8,-3.0],[1.12,.1,7,-2.6],[1.33,.15,3.4,1.4],
  [2.08,.17,-1,0],[2.72,.12,0,-.7],[3.91,.13,.45,0],[4.60,.18,-8.2,3.8],
  [5.57,.14,-6,5.5],[6.56,.17,-3.1,1.3],[7.08,.18,5.3,-3.7],
  [7.98,.13,3.6,-1.1],[8.4,.16,-.9,0],[9.1,.15,0,-1.2],
  [10.62,.18,-3.9,1.4],[11.17,.15,0,0]
 ];
 function look(t){
  let x=0,y=0;
  for(const [at,travel,h,v] of glances){
   if(t<at)break;
   if(t<at+travel){
    const s=ease(t,at,at+travel);
    return [x+(h-x)*s,y+(v-y)*s]
   }
   x=h;y=v
  }
  return [x,y]
 }
 // Three unequal cycles, each with an easier, longer exhalation.
 const breaths=[[0,0],[1.57,1],[1.75,1],[4.01,0],[5.40,.87],[5.54,.87],
  [7.74,0],[9.40,1],[9.54,1],[12,0]];
 function sample(seconds){
  const t=((seconds%duration)+duration)%duration;
  const [gazeX,gazeY]=look(t);
  return {gazeX,gazeY,smile:track(smiles,t),breath:track(breaths,t),
   blink:Math.max(...blinks.map(start=>blinkAt(t-start)))}
 }
 function sheet(w,h){
  const el=document.createElement('canvas');
  el.width=w;el.height=h;
  return el
 }
 // Fine, fixed grain on the eye and mouth plate. Never resample the full
 // sheet during animation or generate random noise in the playback loop.
 function tooth(w,h){
  const el=sheet(w,h),ctx=el.getContext('2d'),ink=ctx.createImageData(w,h);
  let seed=8841;
  for(let j=0;j<ink.data.length;j+=4){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   const v=seed>>>24;
   ink.data[j]=ink.data[j+1]=ink.data[j+2]=v>127?255:0;
   ink.data[j+3]=Math.abs(v-128)*.19
  }
  ctx.putImageData(ink,0,0);
  return el
 }
 async function create(portrait,canvas,{width=960,paper=true,progress=()=>{}}={}){
  const w=width,h=Math.round(w*1.25),scale=w/1080;
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{alpha:!paper});
  const art={};
  // Reduce the original seeded plates just once. Trim unused vertical
  // margins while keeping the same registration point on every plate.
  // Keep any accessories above the moving eyes in their original order.
  const foreground=portrait.plates.slice(portrait.plates.indexOf('hair')).filter(layer=>layer!=='badge');
  const parts=[['back',['back'],0,1000],['torso',['uniform','badge'],570,1350],
   ['face',['face'],110,750],['foreground',foreground,0,860]];
  if(paper)parts.unshift(['paper',[],0,1350]);
  for(const [key,layers,y0,y1] of parts){
   await new Promise(resolve=>setTimeout(resolve,0));
   const src=portrait.render({layers,paper:key==='paper'});
   const y=Math.floor(y0*scale),dest=sheet(w,Math.ceil(y1*scale)-y);
   const g=dest.getContext('2d');
   g.imageSmoothingQuality='high';g.drawImage(src,0,-y,w,h);
   art[key]={image:dest,y};
   src.width=src.height=1;
   progress(Object.keys(art).length/parts.length)
  }
  // Work in the 1080 by 1350 drawing space. Only this small plate needs
  // repainting for a change in expression.
  const details=sheet(672,512),d=details.getContext('2d'),grain=tooth(672,512);
  let last='';
  function expression(state){
   const signature=[state.gazeX,state.gazeY,state.smile,state.blink].join('/');
   if(last===signature)return;
   last=signature;
   d.clearRect(0,0,details.width,details.height);
   d.save();d.scale(1.6,1.6);d.translate(-245,-320);
   portrait.drawExpression(d,state);d.restore();
   d.save();d.globalCompositeOperation='source-atop';d.drawImage(grain,0,0);d.restore()
  }
  function draw({breath=0,blink=0,smile=.32,gazeX=0,gazeY=0}={}){
   const face={blink:clamp(blink),smile:clamp(smile),gazeX:clamp(gazeX,-9,9),gazeY:clamp(gazeY,-6,6)};
   expression(face);
   const air=clamp(breath),rise=air-.42;
   const headY=(-4.8*rise-1.9*(face.smile-.32))*scale;
   ctx.setTransform(1,0,0,1,0,0);
   if(paper)ctx.drawImage(art.paper.image,0,0);
   else ctx.clearRect(0,0,w,h);
   ctx.drawImage(art.back.image,0,art.back.y+headY);
   // Keep the waist planted, carry the badge with the ribcage and let
   // the head ride a fraction of the shoulder motion.
   const sx=1+rise*.009,sy=1+rise*.024;
   ctx.setTransform(sx,0,0,sy,(1-sx)*w/2,(1-sy)*h);
   ctx.drawImage(art.torso.image,0,art.torso.y);
   ctx.setTransform(1,0,0,1,0,headY);
   ctx.drawImage(art.face.image,0,art.face.y);
   ctx.drawImage(details,335*scale,336*scale,420*scale,320*scale);
   ctx.drawImage(art.foreground.image,0,art.foreground.y);
   ctx.resetTransform()
  }
  draw(sample(0));
  return {draw,frame:seconds=>draw(sample(seconds))}
 }
 function forPortrait(portrait){
  return {create:(canvas,options)=>create(portrait,canvas,options),sample,blinkAt,duration}
 }
 return {forPortrait,eyelids,sample,blinkAt,duration}
})();
