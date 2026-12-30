// This entry point alone knows the roles, scenery and browser controls.
async function firstContact(){
 const el=id=>document.getElementById(id);
 const canvas=el('scene'),root=canvas.parentElement,play=el('play'),again=el('again'),answer=el('answer');
 const query=new URLSearchParams(location.search),swap=query.has('swap');
 const names=swap?['小 Work','小 Chat']:['小 Chat','小 Work'];
 const cast={
  partner:{model:swap?ChatModel:WorkModel,density:.76},
  lead:{model:swap?WorkModel:ChatModel,density:1.45}
 };
 const economy=query.has('low')||navigator.deviceMemory<=2;
 const manual=query.has('manual')||matchMedia('(prefers-reduced-motion: reduce)').matches;
 function resize(){
  const w=Math.min(economy?450:840,Math.ceil(canvas.clientWidth*Math.min(devicePixelRatio,2)));
  canvas.width=w;canvas.height=Math.round(w*canvas.clientHeight/canvas.clientWidth)
 }
 resize();
 const room=drawObservatory();
 let oldId,oldLine;
 function onFrame(frame){
  if(frame.id!==oldId){
   oldId=frame.id;root.dataset.cue=frame.id;
   root.classList.toggle('waiting',!!frame.wait);answer.hidden=!frame.wait;
   if(frame.wait){
    answer.querySelector('span').textContent=frame.wait.label;
    canvas.style.cursor='pointer'
   }else canvas.style.cursor='';
  }
  // Use simulation time for fades too: CSS and the compositor can suspend
  // independently in embedded webviews. Seeking must also reveal the prompt.
  const line=frame.line||frame.heldLine;
  const alpha=frame.wait?1:line?MoonActor.smooth((frame.t-line.start)/.15):0;
  const amount=frame.wait ? .35+.65*MoonActor.smooth(frame.t/.26) : 0;
  const panel=el('subtitle').parentElement;
  if(alpha!==Number(panel.style.opacity)||!panel.style.opacity)panel.style.opacity=alpha;
  if(answer.style.opacity!==String(amount)){
   el('subtitle').style.transform='translateY('+(-24*amount)+'%)';
   answer.style.opacity=amount;
  }
  if(line===oldLine)return;
  oldLine=line;
  el('subtitle').hidden=!line;
  if(line){
   el('speaker').textContent=line.actor==='lead'?names[0]:names[1];
   el('words').textContent=line.text
  }
 }
 const stage=await MoonStage.create(canvas,{
  cast,script:FirstContact,quality:economy ? .65 : 1,fps:query.has('smooth')?60:30,
  procedural:document.documentElement.hasAttribute('data-offline')||query.has('draw'),
  backdrop(ctx,width,height){
   ctx.drawImage(room.wall,-90,Math.min(-28,-45+(height-1600)*.095))
  },
  framing(height,frame){return (frame.camera.reveal||0)*Math.max(0,height-1600)*.28},
  foreground(ctx,width,height,frame){
   const k=frame.camera.reveal;
   if(k)ctx.drawImage(room.desk,-90,height*(1-.17*k)-212+155*(1-k))
  },
  onFrame,
  onLine(line){root.dispatchEvent(new CustomEvent('moon:line',{detail:line,bubbles:true}))}
 });
 function playing(next){
  if(next)stage.play();else stage.pause();
  play.title=next?'暂停':'播放';play.setAttribute('aria-label',play.title);
  el('symbol').setAttribute('d',next?'M8 6v12M16 6v12':'M7 5l11 7-11 7z')
 }
 function respond(){
  if(stage.signal('answer')){
   if(answer===document.activeElement)play.focus({preventScroll:true});
   playing(true)
  }
 }
 again.onclick=()=>{stage.restart();playing(true)};
 play.onclick=()=>playing(!stage.playing);
 answer.onclick=canvas.onclick=respond;
 canvas.onpointermove=e=>{
  if(!root.classList.contains('waiting'))return;
  const r=canvas.getBoundingClientRect();
  stage.point('lead',(e.clientX-r.x)/r.width,(e.clientY-r.y)/r.height)
 };
 document.addEventListener('keydown',e=>{
  if(e.repeat||e.target.closest('button,input,textarea'))return;
  if(e.code==='Space'){e.preventDefault();play.click()}
  if(e.key==='Enter')respond();
  if(e.code==='KeyR')again.click()
 });
 window.addEventListener('resize',()=>{resize();stage.step()});
 el('loading').hidden=true;again.disabled=play.disabled=false;
 canvas.setAttribute('aria-label',names[0]+' 正在检查月球观测站的摄像机');
 playing(!manual);
 window.firstStage=stage
}
firstContact().catch(error=>{
 document.getElementById('loading').textContent='观测站未能连接，请检查角色和动作文件是否齐全。';
 console.error(error)
});
