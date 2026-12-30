// Canvas stage and camera. No story, casting or DOM controls live here.
const MoonStage=(()=>{
 'use strict';
 function throughLens(ctx,width,height,camera,paint){
  const {zoom=1,x=0,y=0,roll=0}=camera;
  ctx.save();
  ctx.translate(width/2+x,height*.45+y);
  ctx.rotate(roll*Math.PI/180);
  ctx.scale(zoom,zoom);
  ctx.translate(-width/2,-height*.45);
  paint();ctx.restore()
 }
 async function create(canvas,{script,cast,backdrop=null,foreground=null,quality=1,procedural=false,
  framing=()=>0,onFrame=()=>{},onLine=()=>{},fps=30}){
  const ctx=canvas.getContext('2d',{alpha:true});
  const models=Object.fromEntries(Object.entries(cast).map(([id,entry])=>[id,entry.model]));
  const director=MoonPerformance.create(script,models),actors={};
  // Insertion order is back to front. A role may be recast without changing cues.
  for(const [id,entry] of Object.entries(cast)){
   actors[id]=await MoonActor.create(entry.model,{density:(entry.density||1)*quality,quality:quality>=.75,procedural})
  }
  const worldWidth=900;
  let playing=false,destroyed=false,handle,timer,last=0,deadline=0,previousLine=null;
  let pointer=null,attention=0;
  function render(frame,dt=0){
   const {width,height}=canvas,H=height*worldWidth/width;
   ctx.setTransform(width/worldWidth,0,0,width/worldWidth,0,0);
   ctx.clearRect(0,0,worldWidth,H);
   throughLens(ctx,worldWidth,H,frame.camera,()=>{
    if(backdrop)backdrop(ctx,worldWidth,H,frame);
    const factor=frame.wait&&pointer&&frame.clock-pointer.at<1.6?1:0;
    attention+=(factor-attention)*(1-Math.exp(-dt*(factor?15:5)));
    for(const [id,actor] of Object.entries(actors)){
     const state=frame.actors[id];
     if(!state)continue;
     const [ex,ey]=actor.model.eyes;
     const {x=.5,y=.45,size=1}=state;
     if(Math.abs(x-.5)*worldWidth>size*actor.model.width*.75+worldWidth*.54)continue;
     let params=state;
     if(pointer?.id===id&&attention>.002){
      const target=MoonActor.actions.lookAt(9*Math.tanh((pointer.x-x)*3),6*Math.tanh((pointer.y-y)*3));
      params=MoonActor.blend(state,[{values:target,weight:attention}])
     }
     ctx.save();
     ctx.translate(x*worldWidth,y*H+framing(H,frame));
     ctx.scale(size,size);ctx.translate(-ex,-ey);
     actor.draw(ctx,params,dt);
     ctx.restore()
    }
    if(foreground)foreground(ctx,worldWidth,H,frame)
   });
   ctx.resetTransform();
   if(frame.line!==previousLine){
    previousLine=frame.line;onLine(frame.line)
   }
   onFrame(frame);
   return frame
  }
  function step(dt=0){
   if(destroyed)throw new Error('Stage disposed');
   return render(director.advance(dt),dt)
  }
  function cancel(){
   cancelAnimationFrame(handle);clearTimeout(timer)
  }
  function schedule(fallback=false){
   if(!playing||document.hidden||destroyed)return;
   handle=requestAnimationFrame(now=>tick(now,false));
   timer=setTimeout(()=>tick(performance.now(),true),fallback?Math.max(1,Math.ceil(deadline-performance.now())):175)
  }
  function tick(now,fallback){
   cancel();
   if(!playing||destroyed||document.hidden)return;
   if(!last||now>=deadline-1){
    const dt=last?Math.max(0,Math.min(.12,(now-last)*.001)):0;
    deadline=(last?Math.max(deadline,now-500/fps):now)+1000/fps;
    last=now;step(dt)
   }
   schedule(fallback)
  }
  function visibility(){cancel();last=0;schedule()}
  document.addEventListener('visibilitychange',visibility);
  function play(){if(!playing&&!destroyed){playing=true;visibility()}}
  function pause(){playing=false;cancel()}
  function restart(){
   director.reset();pointer=null;attention=0;last=0;
   for(const a of Object.values(actors))a.reset();
   return step()
  }
  function dispose(){
   pause();destroyed=true;
   document.removeEventListener('visibilitychange',visibility);
   for(const a of Object.values(actors))a.dispose()
  }
  function point(id,x,y){
   if(!pointer||id!==pointer.id)attention=0;
   pointer={id,x,y,at:director.frame().clock}
  }
  function signal(event){
   if(!director.signal(event))return false;
   step();return true
  }
  step();
  return {step,play,pause,restart,dispose,point,signal,set:director.set,frame:director.frame,
   get playing(){return playing}}
 }
 return {create,throughLens}
})();
