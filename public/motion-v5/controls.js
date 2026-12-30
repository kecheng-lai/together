// All requests stay relative to this page, including on GitHub Pages.
const motionAssets=['wall','uniform','badge','chat-back','chat-face','chat-glasses','chat-hair','chat-star','work-back','work-face','work-hair'];
async function start(){
 const $=id=>document.getElementById(id),canvas=document.querySelector('canvas');
 const images={};
 await Promise.all(motionAssets.map(async key=>{
  const img=new Image();
  img.decoding='async';
  img.src=key.includes('-')?'motion-v5/heads/'+key+'.png':'motion-v4/'+key+'.webp';
  await img.decode();
  images[key]=img
 }));
 function layers(name){
  const result={uniform:images.uniform,badge:images.badge};
  for(const key of motionAssets)if(key.startsWith(name+'-'))result[key.slice(name.length+1)]=images[key];
  return result
 }
 await boot({wall:images.wall},[layers('chat'),layers('work')]);
 // MoonActor has cached the cropped plates. Only the wall is still needed.
 for(const key of motionAssets)if(key!=='wall')delete images[key];
 $('load').hidden=true;
 const tabs=[...document.querySelectorAll('[data-at]')];
 let t=0,playing=false,last=null,rate=1,dragId=null,gesture='';
 function update(){
  window.seek(t);
  $('range').value=t;$('clock').textContent=t.toFixed(2)+' s';
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===(t<4.5?0:t<9.35?1:2))));
 }
 function stopPointer(){
  dragId=null;gesture='';lab.target=null
 }
 function switchPlay(on){
  playing=on;last=null;$('play').textContent=on?'暂停':'播放';
  if(on){lab.drag=null;stopPointer()}
 }
 function move(time){
  switchPlay(false);stopPointer();lab.drag=null;t=Number(time);update()
 }
 $('play').onclick=()=>switchPlay(!playing);
 $('range').oninput=e=>move(e.target.value);
 for(const b of tabs)b.onclick=()=>{move(b.dataset.at);switchPlay(true)};
 for(const id of ['zoom','clean','room','slow','bones']){
  const b=$(id);b.onclick=()=>{
   const enabled=b.getAttribute('aria-pressed')!=='true';b.setAttribute('aria-pressed',String(enabled));
   if(id==='slow')rate=enabled?.5:1;
   else if(id==='room')lab.paper=!enabled;
   else lab[id]=enabled;
   if(id==='bones')b.textContent=enabled?'隐藏骨骼':'查看骨骼';
   update()
  }
 }
 function pos(e){
  const r=canvas.getBoundingClientRect(),{ox,oy,z}=lab.transform;
  return {x:((e.clientX-r.left)*900/r.width-ox)/z,y:((e.clientY-r.top)*1600/r.height-oy)/z}
 }
 let offset;
 canvas.onpointerdown=e=>{
  if(dragId!==null)return;
  const {x,y}=pos(e);
  const wrist=lab.wrists.reduce((a,b)=>Math.hypot(x-a.x,y-a.y)<Math.hypot(x-b.x,y-b.y)?a:b);
  dragId=e.pointerId;canvas.setPointerCapture(dragId);
  if(Math.hypot(x-wrist.x,y-wrist.y)<(lab.wrists.length===2?103:173)){
   switchPlay(false);gesture='arm';offset={x:wrist.x-x,y:wrist.y-y};lab.drag={...wrist}
  }else{gesture='look';lab.target={x,y}}
  update()
 };
 canvas.onpointermove=e=>{
  if(dragId!==e.pointerId)return;
  const p=pos(e);
  if(gesture==='arm'&&lab.drag){
   lab.drag.x=Math.max(33,Math.min(867,p.x+offset.x));
   lab.drag.y=Math.max(370,Math.min(1260,p.y+offset.y))
  }else if(gesture==='look')lab.target=p;
  update()
 };
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>{
  if(e.pointerId!==dragId)return;
  stopPointer();update()
 };
 $('save').onclick=()=>{
  switchPlay(false);
  const bones=lab.bones;
  try{
   lab.bones=false;lab.transparent=true;update();
   const a=document.createElement('a');a.download='同行-'+t.toFixed(2)+'s.png';a.href=canvas.toDataURL('image/png');a.click()
  }finally{lab.bones=bones;lab.transparent=false;update()}
 };
 document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&e.target===document.body){e.preventDefault();switchPlay(!playing)}
 });
 document.addEventListener('visibilitychange',()=>{last=null;stopPointer()});
 function frame(ts){
  if(playing&&!document.hidden&&(last===null||ts-last>=1000/32)){
   if(last!==null)t=(t+Math.min(.15,(ts-last)*.001)*rate)%14;
   last=ts;update()
  }
  requestAnimationFrame(frame)
 }
 const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
 if(!motion)t=1.24;
 update();switchPlay(motion);
 requestAnimationFrame(frame)
}
start().catch(e=>{console.error(e);document.getElementById('load').textContent='画面加载失败，请刷新页面重试。'})
