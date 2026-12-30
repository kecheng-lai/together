// A scene is JSON data. The idle clock runs even when a cue is waiting.
// No browser APIs here: simulation, preview and recording use the same clock.
const MoonPerformance=(()=>{
 'use strict';
 const {track,sample,blend,smooth,actions}=MoonActor;
 function idle(t,phase,blinks){
  const u=(t+phase)*Math.PI*2/4.26;
  const values={breath:.49-.44*Math.cos(u+.17*Math.sin(u)),roll:.47*Math.sin(u*.63),
   pitch:.032*Math.sin(u*.7),yaw:.025*Math.sin(u*.5),side:.038*Math.sin(u*.43)};
  if(blinks){
   const time=(t+phase)%12;
   values.blink=MoonMotion.sample(time).blink
  }
  return values
 }
 function speak(keys,t){
  for(let i=1;i<keys.length;i++){
   const a=keys[i-1],b=keys[i];
   if(t<=b[0]){
    const k=smooth((t-a[0])/(b[0]-a[0]));
    return actions.speak(...[1,2,3].map(j=>a[j]+(b[j]-a[j])*k))
   }
  }
  return actions.speak(0)
 }
 function actor(model,cue,t,clock,line){
  const local=cue.loop?t%cue.loop:t;
  const layers=[];
  for(const entry of cue.layers||[]){
   const preset=model.expressions[entry.expression];
   if(!preset)throw new Error('Unknown expression '+entry.expression);
   layers.push({values:preset,weight:track(entry.weight,local)})
  }
  if(line?.mouth)layers.push({values:speak(line.mouth,t-line.start)});
  const rest=idle(clock,cue.offset||0,cue.autoBlink);
  const blink=rest.blink||0;
  delete rest.blink;
  layers.push({values:rest,mode:'add'});
  for(const [start,length=.265] of cue.blinks||[]){
   layers.push({values:actions.blink((local-start)*.265/length),mode:'max'})
  }
  layers.push({values:{blink},mode:'max'});
  return blend(sample(cue.tracks,local),layers)
 }
 function create(script,models){
  let index=0,t=0,clock=0,from=null;
  const extra=new Map();
  const current=()=>script.cues[index];
  function frame(){
   const cue=current(),actors={};
   const line=cue.lines?.find(l=>l.start<=t&&t<l.end);
   const heldLine=cue.wait?.holdLine?script.cues[index-1]?.lines?.at(-1):null;
   const k=from?smooth(t/(cue.blend||.2)):1;
   for(const [id,data] of Object.entries(cue.actors)){
    const next=actor(models[id],data,t,clock,line?.actor===id?line:null);
    const previous=from?.actors[id];
    const layers=extra.get(id)||[];
    const base=k<1&&previous?blend(previous,[{values:next,weight:k}]):next;
    actors[id]=blend(base,layers)
   }
   const camera=sample(cue.camera||{},t);
   return {id:cue.id,t,clock,actors,camera,line:line||null,heldLine,wait:cue.wait||null,final:!!cue.final}
  }
  function enterNext(){
   from=frame();t=0;index++
  }
  function advance(dt){
   if(!Number.isFinite(dt)||dt<0)throw new RangeError('Expected a non-negative time step');
   while(current().duration!=null&&t+dt>=current().duration&&index+1<script.cues.length){
    const remaining=current().duration-t;
    clock+=remaining;t+=remaining;dt-=remaining;enterNext()
   }
   clock+=dt;t+=dt;
   if(from&&t>=(current().blend||.2))from=null;
   return frame()
  }
  function signal(event){
   if(!current().wait||current().wait.event!==event||index+1>=script.cues.length)return false;
   enterNext();return true
  }
  function reset(){index=0;t=clock=0;from=null;extra.clear()}
  function set(id,layers){
   if(!Object.hasOwn(models,id))throw new Error('Unknown actor '+id);
   if(layers==null)extra.delete(id);
   else extra.set(id,Array.isArray(layers)?layers:[{values:layers}])
  }
  return {advance,frame,signal,reset,set}
 }
 return {create,idle,speak}
})();
