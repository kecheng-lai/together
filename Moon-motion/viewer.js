// Shared controls for the two offline portrait viewers.
async function showMoonPortrait(motion,name){
 'use strict';
 document.querySelector('main').innerHTML=`
<header>
 <div class="name"><svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="10.5"/><path d="M16 5.5c-3 2-4 6-2 10s6 6 11 5"/><ellipse cx="16" cy="16" rx="16" ry="5" transform="rotate(-33 16 16)"/><path d="M25 2v6m-3-3h6"/></svg>小 ${name}</div>
 <span class="station">月球观测站</span>
</header>
<article>
 <figure>
  <canvas id="portrait" width="960" height="1200" aria-label="小 ${name} 的动态半身像。移动鼠标或拖动手指引导视线，轻点让她微笑。"></canvas>
  <div id="load" role="status"><span>正在绘制小 ${name}</span><progress max="1" value="0"></progress></div>
 </figure>
 <input id="seek" type="range" aria-label="循环进度（秒）" min="0" max="${motion.duration}" step="0.01" value="0" disabled>
 <nav aria-label="动作控制">
  <button id="play" disabled><svg viewBox="0 0 20 20" aria-hidden="true"><path id="symbol" d="M4 2h4v16H4zM12 2h4v16h-4z"/></svg><span>暂停</span></button>
  <button id="blink" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9q10 10 20 0M6 12l-2 3m6-1-1 4m5-4 1 4m3-6 2 3"/></svg>眨眼</button>
  <button id="smile" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M8 10h.1M16 10h.1M8 14q4 5 8 0"/></svg>微笑</button>
  <button id="follow" aria-pressed="true" disabled><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/><circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2"/></svg>跟随</button>
 </nav>
</article>
<footer><span id="hint">在画面上移动鼠标或滑动手指，引导视线</span><time id="clock">00 / ${motion.duration} s</time></footer>
`;

 const el=id=>document.getElementById(id);
 const canvas=el('portrait'),play=el('play'),seek=el('seek'),follow=el('follow');
 const rig=await motion.create(canvas,{
  width:Math.max(720,Math.min(1280,Math.ceil(canvas.clientWidth*devicePixelRatio/4)*4)),
  progress:ratio=>el('load').querySelector('progress').value=ratio
 });
 const duration=motion.duration;
 let time=0,playing=null,handle,timer,lastTime=0,blink=-10,smile=-10;
 let pointer=null,weight=0,dx=0,dy=0,drag=null;
 let enableFollow=true;
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 function paint(dt){
  const pose=motion.sample(time);
  const target=enableFollow&&pointer&&time-pointer.time<2.1?1:0;
  const speed=1-Math.exp(-dt*22);
  weight+=(target-weight)*(1-Math.exp(-dt*(target?18:6)));
  if(pointer){dx+=(pointer.x-dx)*speed;dy+=(pointer.y-dy)*speed}
  pose.gazeX+=(dx-pose.gazeX)*weight;
  pose.gazeY+=(dy-pose.gazeY)*weight;
  pose.blink=Math.max(pose.blink,motion.blinkAt(time-blink));
  const age=time-smile,amount=smooth(age/.48)*(1-smooth((age-1.32)/.85));
  pose.smile+=(1-pose.smile)*amount;
  rig.draw(pose);
  const t=(!playing&&time===duration)?duration:time%duration;
  seek.value=t;
  seek.style.setProperty('--at',100*t/duration+'%');
  el('clock').textContent=String(Math.floor(t)).padStart(2,'0')+' / '+duration+' s'
 }
 // Some embedded viewers expose requestAnimationFrame without delivering
 // frames. Fall back to a clock only while the document is visible.
 function cancel(){
  cancelAnimationFrame(handle);clearTimeout(timer)
 }
 function schedule(fallback=false){
  if(!playing||document.hidden)return;
  handle=requestAnimationFrame(now=>tick(now,false));
  timer=setTimeout(()=>tick(performance.now(),true),fallback?33:180)
 }
 function tick(now,fallback){
  cancel();
  if(!playing||document.hidden)return;
  const dt=lastTime?Math.max(0,Math.min(.10,(now-lastTime)*.001)):0;
  lastTime=now;time+=dt;paint(dt);
  schedule(fallback)
 }
 function run(next){
  if(playing===next)return;
  playing=next;lastTime=0;
  cancel();schedule();
  el('symbol').setAttribute('d',playing?'M4 2h4v16H4zM12 2h4v16h-4z':'M4 2l14 8-14 8z');
  play.querySelector('span').textContent=playing?'暂停':'播放'
 }
 play.onclick=()=>run(!playing);
 el('blink').onclick=()=>{blink=time;run(true)};
 function respond(){smile=time;run(true)}
 el('smile').onclick=respond;
 follow.onclick=()=>{
  enableFollow=!enableFollow;follow.setAttribute('aria-pressed',String(enableFollow));
  el('hint').textContent=enableFollow?'在画面上移动鼠标或滑动手指，引导视线':`视线自动移动，轻点画面让小 ${name} 微笑`;
  if(!enableFollow)pointer=null;
  run(true)
 };
 function point(e){
  if(!enableFollow)return;
  const box=canvas.getBoundingClientRect();
  pointer={x:Math.tanh(((e.clientX-box.left)/box.width-.5)*4)*9,
           y:Math.tanh(((e.clientY-box.top)/box.height-.355)*4)*6,time}
 }
 canvas.onpointerdown=e=>{
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
  canvas.setPointerCapture(e.pointerId);point(e)
 };
 canvas.onpointermove=e=>{
  if(drag&&Math.hypot(drag.x-e.clientX,drag.y-e.clientY)>8){drag.moved=true;run(true)}
  point(e)
 };
 canvas.onpointerup=e=>{
  if(drag&&drag.id===e.pointerId&&!drag.moved)respond();
  drag=null
 };
 canvas.onpointercancel=()=>{drag=pointer=null};
 canvas.onpointerleave=e=>{if(e.pointerType==='mouse'&&!drag)pointer=null};
 seek.oninput=()=>{
  run(false);time=Number(seek.value);pointer=null;weight=0;blink=smile=-10;
  paint(0)
 };
 document.addEventListener('keydown',e=>{
  if(e.code==='Space'&&!e.repeat&&!e.target.matches('button,input')){
   e.preventDefault();run(!playing)
  }
 });
 document.addEventListener('visibilitychange',()=>{cancel();lastTime=0;schedule()});
 el('load').hidden=true;
 for(const control of document.querySelectorAll('button,input'))control.disabled=false;
 run(!matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function showMotionError(error){
 document.querySelector('main').textContent='绘制失败。请检查角色脚本与 Moon-motion 目录，或打开单文件离线版。';
 console.error(error)
}
