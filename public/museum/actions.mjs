import {tr} from '../language.mjs?v=camp1'

export const beats={
 summer:[['把研讨会的题目写上黑板','Name the workshop'],['人工智能','Artificial Intelligence']],
 sputnik:[['接通电源，发出第一串信号','Switch on the transmitter'],['接通','Transmit']],
 vostok:[['发射台就绪　·　3　2　1','Site 1 ready　·　3　2　1'],['点火','Ignition']],
 eliza:[['选一句话，送到终端','Send a line to the terminal'],['I feel lonely','I feel lonely'],['I feel happy','I feel happy']],
 rise:[['地球正爬上月球的地平线','Earth is rising over the Moon'],['按下快门','Take the photograph']],
 apollo:[['向右滑动，迈出最后一步','Slide right to take the last step'],['迈步','Step']],
 marble:[['把非洲转向镜头，再拍下地球','Rotate the globe to frame Africa'],['对准非洲','Frame Africa'],['按下快门','Take the photograph']],
 voyager:[['把金唱片装上旅行者一号','Fit the Golden Record'],['安装唱片','Attach record'],['锁紧螺丝','Tighten screw']],
 dot:[['拖动取景框，找到淡蓝色的地球','Drag the finder onto the blue Earth'],['辅助对焦','Assist focus'],['按下快门','Take the photograph']],
 hubble:[['确认太阳能板展开后释放望远镜','Release Hubble into orbit'],['释放机械臂','Release arm']],
 chess:[['第六局　·　执白把王前兵推到 e4','Game 6 · Move White’s king pawn to e4'],['e2 → e4','e2 → e4']],
 iss:[['让团结号与曙光号对接','Dock Unity with Zarya'],['对准接口','Align'],['对接','Dock']],
 alex:[['让两块 GPU 一起训练网络','Train on two GPUs'],['GPU 1','GPU 1'],['GPU 2','GPU 2']],
 go:[['第二局　·　执黑落下第 37 手','Game 2 · Place Black 37'],['提示','Hint'],['落在提示处','Play here']],
 attention:[['“月亮升起来了，它很亮。”　把“它”连向所指的词。','“The Moon rose. It shone.” Connect “it” to its subject.'],['它','It'],['月亮','Moon']],
 webb:[['让主镜的两侧镜翼展开','Unfold both mirror wings'],['左翼','Left wing'],['右翼','Right wing']],
 chat:[['写下你想说的第一句话。仅在这里显示。','Write your first message. Only visible here.'],['发送','Send']]
}
export const gate=.32
export function intervention(box,item,stage,round,done,split=false){
 const id=item.id
 const [title,...labels]=beats[id]
 const prompt=document.createElement('div'),row=document.createElement('div')
 const buttons=labels.map(pair=>{
   const b=document.createElement('button')
   b.textContent=tr(...pair)
   row.append(b)
   return b
 })
 prompt.textContent=split?tr(...title):round?tr('第四局　·　轮到你执白，落下第 78 手','Game 4 · Find White 78'):tr(...title)
 box.replaceChildren(prompt,row)
 box.hidden=false
 const [a,b]=buttons
 let step=0,ended=false
 function finish(answer){
   if(ended)return
   ended=true
   box.hidden=true
   box.replaceChildren()
   stage.setAction(null)
   done(answer)
 }
 stage.setAction((ok)=>{
   if(ok)finish()
   else prompt.textContent=tr('再看看周围的棋子。可以点提示。','Look at the stones nearby, or ask for a hint.')
 })
 if(id==='chat'){
   const input=document.createElement('input')
   input.placeholder=tr('你好，世界。','Hello, world.')
   input.autocomplete='off'
   input.maxLength=50
   input.setAttribute('aria-label',prompt.textContent)
   row.prepend(input)
   a.disabled=true
   input.oninput=()=>a.disabled=!input.value.trim()
   input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)a.click()}
   a.onclick=()=>{stage.change(input.value.trim());input.value='';finish()}
 }else if(id==='apollo'){
   const slide=document.createElement('input')
   slide.type='range';slide.min=0;slide.max=100;slide.value=0
   slide.setAttribute('aria-label',prompt.textContent)
   row.prepend(slide)
   slide.oninput=()=>{
     stage.change(slide.valueAsNumber/100)
     if(slide.valueAsNumber>=98)finish()
   }
   a.onclick=()=>finish()
 }else if(id==='go'){
   b.hidden=true
   a.onclick=()=>{stage.guide();b.hidden=false}
   b.onclick=()=>finish()
 }else if(id==='dot'){
   const finder=document.createElement('div')
   finder.className='finder'
   finder.innerHTML='<i></i><b></b>'
   finder.setAttribute('aria-label',tr('放大取景示意','Magnified view'))
   const note=document.createElement('span')
   note.textContent=tr('放大示意','Magnified view')
   finder.append(note)
   box.prepend(finder)
   const reticle=finder.querySelector('b')
   b.disabled=true
   function focus(x,y){
     reticle.style.left=x*100+'%'
     reticle.style.top=y*100+'%'
     const distance=Math.hypot((x-.735)*finder.clientWidth,(y-.31)*finder.clientHeight)
     b.disabled=distance>18
     finder.classList.toggle('focused',!b.disabled)
   }
   function drag(e){
     const r=finder.getBoundingClientRect()
     focus(Math.min(1,Math.max(0,(e.clientX-r.x)/r.width)),Math.min(1,Math.max(0,(e.clientY-r.y)/r.height)))
   }
   finder.onpointerdown=e=>{finder.setPointerCapture(e.pointerId);drag(e)}
   finder.onpointermove=e=>{if(finder.hasPointerCapture(e.pointerId))drag(e)}
   a.onclick=()=>focus(.735,.31)
   b.onclick=()=>finish()
 }else if(id==='eliza'){
   buttons.forEach((btn,i)=>btn.onclick=()=>{stage.change(i);finish(i)})
 }else if(split){
   // Voyager and AlexNet have dialogue between the two controls.
   const target=round?b:a
   row.replaceChildren(target)
   target.onclick=()=>{if(!round)stage.change(1);finish()}
 }else if(b){
   b.disabled=true
   a.onclick=()=>{a.disabled=true;b.disabled=false;stage.change(++step);b.focus()}
   b.onclick=()=>finish()
 }else a.onclick=()=>finish()
}
