import {chronicle} from './museum/route.mjs?v=1'
import {observatory} from './observatory.mjs?v=museum1'
import {ticks} from './museum/events.mjs'
import {firstDay,date,stamp,day} from './logbook.mjs?v=radio27'
import {mailbox} from './mailbox.mjs'
import {locationLights} from './location.mjs?v=radio27'
import {guides} from './guides.mjs?v=museum1'
import {language,tr,english} from './language.mjs?v=camp1'
import {tour} from './tour.mjs?v=radio27'
import {lanterns} from './lanterns.mjs?v=radio27'
import {arrival} from './arrival.mjs?v=camp1'
import {Orbit} from './orbit.mjs'
import {Timeline,zoomSpan} from './time.mjs'
import {dial} from './dial.mjs?v=museum1'
import {scene} from './scene.mjs?v=museum1'
import {cameraControls} from './camera.mjs?v=camp1'

const $=id=>document.getElementById(id)
const pad=n=>String(n).padStart(2,'0')
const modeName=document.body.dataset.mode
const preview=modeName==='preview',letters=modeName==='node'
const digits=document.querySelectorAll('#count b')
const dialog=document.querySelector('dialog')
let target=Date.parse('2026-12-31T16:00:00Z'),offset,orbit,draw,met,seq=0
let entered=false,session='',visitor=''
if(location.hash)history.replaceState(null,'',location.pathname+location.search)

async function identify(name){
  const data=await api('identify',{name})
  if(!data.session)throw Error('session')
  session=data.session
  visitor=name
}
async function readLetter(){
  try{return await api('letter',{session})}
  catch(err){
    // Process restart or idle expiry. Retry with the same name in this tab.
    if(err.message!=='401')throw err
    await identify(visitor)
    return api('letter',{session})
  }
}
let span=3.5*day,mode='day',drag=null,toastUntil=0,unlocked=false,lastUi=-1,lastT,tracked=false
const line=new Timeline(stamp(firstDay))
const blocked=()=>lens.story?.modal||lens.story?.returning||lens.touring||dialog.open||$('lantern').open||$('mailbox').open||lens.showing
const lens=cameraControls(()=>entered&&!blocked(),()=>{drag=null})
lens.guides=guides(lens)
// A future ground scene sends this only once its Shahe shot has arrived.
addEventListener('together:shahe',()=>{if(entered&&lens.z>=1.72)lens.guides.event('shahe')})
const lamps=lanterns(api,lens)
function focusPoint(p,mail=false){
  voyage?.exit()
  lens.scope?.stop()
  lens.go(1)
  lens.guides.event('city')
  lens.focus={p,local:!mail,mail,lon:lens.lon,lat:lens.lat,start:performance.now()}
  lens.revision++
}
const localLights=locationLights({api,lens,preview,focus:focusPoint})
const mail=preview?null:mailbox(api,lens,p=>focusPoint(p,true))
let voyage
try{voyage=tour(lens,()=>{endDrag();line.home();tracked=false})}
catch{console.warn('Time zone data unavailable')}
lens.story=observatory(lens,line,voyage,toast,()=>endDrag())
lens.archive=chronicle(lens,line,()=>span)
if(!letters){
  document.querySelector('.entry').hidden=true
  $('who').querySelector('h2').textContent='一起去看看地球吧。'
  $('anonymous').textContent='出发'
}
if(preview){
  $('who').querySelector('p').textContent='预览版 · 倒计时使用设备时间'
}
language(()=>{
  lastUi=lastFrame=-Infinity
  lens.revision++
  lens.guides.refresh()
  lamps.relabel()
  localLights.render()
  mail?.relabel()
  voyage?.refresh()
  if(unlocked)greet()
})
function greet(){
  $('heading').textContent=tr('2027 · 新年快乐','2027 · Happy New Year')
  $('letter').hidden=!letters
  $('count').hidden=document.querySelector('.units').hidden=true
}
const now=()=>performance.now()+offset
function toast(s){
  $('alert').textContent=s;$('alert').style.opacity=1;toastUntil=performance.now()+1600
}
async function api(path,post){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000)
  try{
    const r=await fetch('/api/'+path,{cache:'no-store',signal:controller.signal,...(post?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(post)
    }:{})})
    const data=await r.json()
    if(!r.ok)throw Error(''+r.status)
    return data
  }finally{clearTimeout(timeout)}
}
let syncId=0
async function sync(){
  if(preview){offset=Date.now()-performance.now();return}
  const id=++syncId
  let best=Infinity
  for(let i=0;i<3;i++){
    const a=performance.now()
    try{
      const data=await api('time'),b=performance.now()
      if(id!==syncId)return
      if(data.rehearsal){
        document.title=tr('跨年彩排 · 同行','Rehearsal · Together')
        document.body.dataset.rehearsal='true'
      }
      if(b-a<best){best=b-a;offset=data.now-(a+b)/2;target=data.target}
    }catch{
      if(offset===undefined){toast(tr('正在等待服务器校时','Waiting for server time'));setTimeout(sync,3000)}
      break
    }
  }
}
function depart(){
  entered=true
  lens.guides.begin()
  if(!preview)lamps.start()
  localLights.start()
  mail?.start()
  sync()
  setInterval(sync,60000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  addEventListener('online',sync)
  document.body.style.touchAction='none'
}
async function init(){
  try{
    const res=await fetch('orbit.bin')
    if(!res.ok)throw Error()
    orbit=new Orbit(await res.arrayBuffer())
  }catch{toast(tr('星历加载失败，请刷新重试','Could not load the ephemeris. Refresh to retry.'));return}
  draw=scene(orbit,met,lens)
  lastUi=-1
}
const sceneReady=init()
const opening=new URLSearchParams(location.search).get('opening')
const standardArrival=()=>arrival(letters?identify:async()=>{},depart,lens.guides.connect)
if(opening==='window'||opening==='earth'){
  $('credits').hidden=$('skipCredits').hidden=true
  import('./window/opening.mjs?v=window1').then(({windowOpening,aimAtEarth})=>{
    windowOpening({direct:opening==='earth',async enter(){
      await sceneReady
      if(!draw)throw Error('Orbit unavailable')
      if(letters)await identify('')
      $('lightHere').checked=false
      voyage?.exit()
      const flight=$('flight')
      flight.removeAttribute('inert')
      flight.removeAttribute('aria-hidden')
      depart()
      const deadline=performance.now()+15000
      const waitFor=async ready=>{
        while(!ready()){
          if(performance.now()>deadline)throw Error('Earth not ready')
          await new Promise(resolve=>requestAnimationFrame(resolve))
        }
      }
      await waitFor(()=>offset!==undefined)
      aimAtEarth(lens,now())
      await waitFor(()=>lens.limit===0||(lens.z===1&&!$('locate').hidden))
    }})
  }).catch(()=>{
    $('credits').hidden=$('skipCredits').hidden=false
    standardArrival()
  })
}else standardArrival()
function show(title,text,withDate=false){
  dialog.querySelector('h2').textContent=title
  dialog.querySelector('article').textContent=text
  $('meet').hidden=!withDate
  if(!dialog.open){document.body.style.touchAction='auto';dialog.showModal()}
}
$('close').onclick=()=>dialog.close()
dialog.onclose=()=>{seq++;document.body.style.touchAction='none'}
function information(){
  if(english){
    show('Together'+(preview?' · Preview':''),(preview?'This preview uses device time. Lights are local only. Letters are disabled.\n\n':'')+
      'Drag right to look back. Double-tap the ruler to switch between days and years. Select a date to jump. The countdown follows Beijing time.\n\nTap Earth or zoom in, drag to rotate, then choose Visit Chengdu. Press Esc to go back. Tap the Moon or its phase to approach. Drag to orbit or choose Earthrise. During the voyage choose Explore or Rejoin.\n\nImagined scenes are fictional. Visitor posts are reviewed and show the local submission time.\n\nOrbits and distance use JPL DE440s. Bodies and distances are scaled for the screen. Clouds, city lights, traffic and solar activity are simulations. Earth imagery by NASA, solar texture by SDO, cloud maps by Solar System Scope. Chengdu uses Copernicus, NASA VIIRS and OpenStreetMap. See credits for details.\n\n',!!met)
    const link=document.createElement('a')
    link.href='credits.txt';link.target='_blank';link.rel='noopener';link.textContent='Sources and licences'
    dialog.querySelector('article').append(link)
    return
  }
  show(preview?'同行 · 预览':'同行',(preview?'本页使用设备时间，仅可在本机点灯，不提供私人信件。\n\n':'')+'我们已经很久没有见面了。\n不过，这一路我们倒是一公里也没少同行。\n\n向右拖动，回到过去。双击刻度可切换日与年，点日期可精确定位。轻触月球或地心月相即可靠近，拖动环绕，选择「回望地球」观看地升。跨年倒计时按北京时间独立运行。\n\n地球位置和里程来自 NASA / JPL DE440s，以太阳为原点，沿地心轨迹积分。轨道经过投影，天体按画面需要放大。地球自转由浏览时间决定。月球轨道与自转采用近似历算，地月间距压缩显示，月面使用 NASA LROC 彩色地图与 LOLA 高程，云层与太阳活动为艺术模拟。太空视角下的月面亮暗随镜头变化，近景的地心月相显示从地球看到的受光比例。'+(met?'\n\n相识里程从相识日北京时间零点估算。':'')+'\n\n地表与夜灯来自 NASA Blue Marble、Black Marble，太阳纹理来自 NASA / SDO AIA 304 Å。云图来自 Solar System Scope，按 CC BY 4.0 缩放并转码。渲染基于 Three.js、Photosphere 与 glsl-studies。\n\n',!!met)
  const link=document.createElement('a')
  link.href='credits.txt';link.target='_blank';link.rel='noopener';link.textContent='素材来源与许可'
  dialog.querySelector('article').append(
    '点击地球或在画面内滚轮、双指缩放。近景拖动可环绕地球，点击暖白光点或「前往成都」进入城市。Esc 返回上一级。跨年航行时，可选择自由探索，再返回航行。\n\n',
    '城市旁标有「此刻的想象」的文字是创作片段，不计入点灯。访客投稿经审核后展示，日期与时间为投稿时的城市当地时间。\n\n',
    '成都影像采用 Copernicus Sentinel-2、Copernicus DEM 与 NASA VIIRS 夜光，路网 © OpenStreetMap contributors（ODbL）。建筑轮廓与分类来自 SinoBF-1（李卓鸿等，CC BY-NC 4.0），楼高参考 CNBH-10m（Wanben Wu，CC BY 4.0）。建筑比例有所夸张，灯光和车流为模拟。\n\n',
    link)
}
$('about').onclick=information
$('meet').onclick=()=>{voyage?.exit();if(offset!==undefined)line.seek(met,now());dialog.close()}
$('letter').onclick=async()=>{
  const id=++seq
  show(tr('新年信笺','New Year letter'),tr('正在确认投递时间…','Checking delivery time…'))
  try{
    const data=await readLetter()
    if(id!==seq)return
    met=data.met&&stamp(data.met)>=line.min&&stamp(data.met)<=now()?stamp(data.met):undefined
    lastUi=-1
    show(tr('新年好','Happy New Year'),data.body,!!met)
  }catch(e){
    if(id!==seq)return
    const locked=e.message==='423'
    if(locked&&unlocked){
      setTimeout(()=>{if(id===seq&&dialog.open)$('letter').click()},900)
    }
    show(locked?tr('这封信还在路上','Still on its way'):tr('暂时无法取信','Could not retrieve letter'),locked?
      tr('北京时间 2027 年 1 月 1 日零点，\n我们一起拆开它。','Open at midnight on January 1, 2027 (Beijing time).'):
      e.message==='429'?tr('尝试太频繁了，请稍后重新打开信笺。','Please wait before opening again.'):tr('请检查网络，稍后重新打开信笺。','Check your connection and try again.'))
  }
}
function seek(t){
  if(offset===undefined)return
  lens.story.moved()
  lens.guides.event('mastered')
  line.seek(t,now())
}
function changeMode(m){
  if(mode===m)return
  mode=m
  span=m==='day'?3.5*day:365.25*day
  lastFrame=-Infinity
  if(!line.live&&offset!==undefined)seek(line.read(now()))
  lastUi=-1
}
$('ruler').ondblclick=()=>changeMode(mode==='day'?'year':'day')
function step(n){
  if(offset===undefined)return
  const t=line.read(now()),d=new Date(t+day/3)
  if(mode==='day')seek(t+n*day)
  else{
    const month=d.getUTCMonth()
    d.setUTCFullYear(d.getUTCFullYear()+n)
    if(d.getUTCMonth()!==month)d.setUTCDate(0)
    seek(d.getTime()-day/3)
  }
}
$('home').onclick=()=>{line.home();toastUntil=0}
$('picker').onchange=e=>{
  if(e.target.value){seek(stamp(e.target.value));e.target.blur()}
}
addEventListener('keydown',e=>{
  if(entered&&!lens.story.modal&&lens.touring&&!dialog.open&&!$('lantern').open&&!$('mailbox').open&&e.key==='Escape'){voyage.exit();return}
  if(!entered||blocked()||e.target.matches('input'))return
  if(e.key==='i'||e.key==='I')information()
  if(e.shiftKey&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))changeMode('year')
  if(e.key==='ArrowLeft')step(-1)
  if(e.key==='ArrowRight')step(1)
  if(e.key==='Home')line.home()
})
const fingers=new Map()
let pinch
const resolution=()=>span/Math.max(1,$('scale').clientWidth)
function magnify(ratio){
  span=zoomSpan(span,ratio)
  mode=span>105*day?'year':'day'
  lastFrame=lastUi=-Infinity
}
function gap(){
  const [a,b]=fingers.values()
  return Math.max(6,Math.hypot(a.x-b.x,a.y-b.y))
}
addEventListener('wheel',e=>{
  if(!entered||blocked()||e.target.matches('input')||e.target.closest('#radio')||offset===undefined)return
  e.preventDefault()
  if(!e.target.closest('footer'))return lens.wheel(e)
  const px=(e.deltaY||e.deltaX)*[1,16,480][e.deltaMode]
  if(e.ctrlKey||e.metaKey)return magnify(Math.exp(-.007*px))
  if(e.shiftKey)changeMode('year')
  if(px)seek(line.read(now())+Math.sign(px)*Math.min(60,Math.abs(px)*.38)*resolution())
},{passive:false})
addEventListener('pointerdown',e=>{
  if(!entered||blocked()||e.button!==0||offset===undefined||e.target.closest("#allDates,#chronicle,#landmark,#returnLight,#openMail,#floatingPosts,#update,#language,#follow,#radio,#call,#story,#labels,#silence,#land,#restore"))return
  if(e.target.closest('#ruler')||fingers.size){
    if(fingers.size>=2)return
    $('ruler').setPointerCapture?.(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2){
      pinch=gap()
      drag=null
      if(!line.live)seek(line.read(now()))
      return
    }
  }else if(lens.pointer(e)||e.target.closest('button,label,dialog'))return
  if(e.shiftKey)changeMode('year')
  drag={x:e.clientX,y:e.clientY,id:e.pointerId,startX:e.clientX,startY:e.clientY,scale:fingers.has(e.pointerId)}
  if(!line.live)seek(line.read(now()))
})
addEventListener('pointermove',e=>{
  const finger=fingers.get(e.pointerId)
  if(finger){
    finger.x=e.clientX;finger.y=e.clientY
    if(fingers.size===2){
      const d=gap()
      magnify(d/pinch)
      pinch=d
      return
    }
  }
  if(drag?.id!==e.pointerId||blocked())return
  const dx=drag.x-e.clientX,dy=drag.y-e.clientY
  const px=finger?dx:Math.abs(dx)>Math.abs(dy)?dx:dy
  if(px){
    lens.story.moved()
    line.move(px,now(),performance.now(),resolution())
    if(!line.live&&!drag.taught){drag.taught=true;lens.guides.event('time')}
  }
  drag.x=e.clientX;drag.y=e.clientY;drag.last=performance.now()
})
function endDrag(e){
  if(e?.pointerId!==undefined)fingers.delete(e.pointerId)
  else fingers.clear()
  if(e?.pointerId!==undefined&&drag?.id!==e.pointerId)return
  if(drag?.scale&&e?.type==='pointerup'&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<5&&!blocked()){
    const rect=$('scale').getBoundingClientRect()
    const near=line.read(now())+(e.clientX-rect.left-rect.width/2)*resolution()
    const match=lens.archive.nearest(near,resolution()*12)
    if(match>=0){
      drag=null
      lens.story.readTick(match)
      return
    }
  }
  if(drag&&!line.live&&(e?.type!=='pointerup'||performance.now()-drag.last>90))seek(line.read(now()))
  drag=null
}
for(const key of ['pointerup','pointercancel','blur'])addEventListener(key,endDrag)
document.addEventListener('visibilitychange',()=>{if(document.hidden)endDrag()})

const ruler=dial($('scale'))

let lastFrame=-100, lastDate=''
function frame(mono){
  requestAnimationFrame(frame)
  if(mono>toastUntil)$('alert').style.opacity=0
  if(!entered){lens.guides.tick(mono);return}
  if(offset===undefined||document.hidden)return
  const n=now()
  lens.now=n
  lens.target=target
  lens.story.tick(n,mono)
  voyage?.tick(n,mono)
  localLights.tick()
  if(!lens.story.modal&&(!drag||line.overshoot))line.tick(n,mono,!drag&&!fingers.size&&!lens.archive.active)
  lens.story.timeTick(n,mono,!!drag||fingers.size)
  if(line.overshoot>.01){
    if(mono>toastUntil-1250)toast(tr('未来尚未发生','The future is still ahead'))
    if(!tracked&&line.read(n)>=n-1000)tracked=true
  }else if(tracked){if(line.read(n)>=n-1500)line.home();tracked=false}
  const seconds=Math.max(0,Math.ceil((target-n)/1000))
  const t=line.read(n)
  lens.time=t
  lens.live=line.live
  lens.busy=!!(lens.speaking||lens.focus||lens.lunar||drag||fingers.size||blocked()||line.overshoot||mono<toastUntil)
  lamps.tick(mono,line.live&&update.hidden)
  lens.tick(mono,t)
  lens.guides.tick(mono,blocked())
  if(seconds===0&&!unlocked){unlocked=true;greet()}
  if(seconds>0&&unlocked){
    unlocked=false
    $('letter').hidden=true
    $('count').hidden=document.querySelector('.units').hidden=false
    $('heading').textContent=tr('距离 2027 年还有','Until 2027')
  }
  lens.archive.tick(t)
  if(draw&&!lens.archive.open){
    // The archive predates the DE440s table. Repeat the orbital phase only
    // for the illustration. Mileage and the server clock stay on real dates.
    const year=365.25636*day
    const sample=t<orbit.min?t+Math.ceil((orbit.min-t)/year)*year:t
    draw(t,orbit.at(sample),met,mono,!!drag)
  }
  if(lens.touring)return
  const moving=Math.abs(t-lastT)>200
  if(moving||line.overshoot||mono-lastFrame>240){
    ruler(t,n,line.overshoot,span,ticks,lens.story.closed,lens.archive.seen)
    lastFrame=mono
  }
  if(mono-lastUi<100&&!moving)return
  lastUi=mono;lastT=t
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
  digits.forEach((b,i)=>{const v=pad(values[i]);if(b.textContent!==v)b.textContent=v})
  const clock=new Date(t+day/3).toISOString().slice(11,16)
  if($('civil').textContent!==clock)$('civil').textContent=clock
  const key=date(t)
  if(key!==lastDate){
    $('daytext').textContent=(key<'2000-01-01'?tr('示意 ','≈ '):'')+key.replaceAll('-','.')
    $('scale').setAttribute('aria-valuetext',key+' '+clock)
    $('scale').setAttribute('aria-valuenow',Math.floor((t-line.min)/day))
    $('scale').setAttribute('aria-valuemax',Math.floor((n-line.min)/day))
    $('picker').value=key
    lastDate=key
  }
  $('picker').max=date(n)
  if(!orbit||!draw)return
  const p=orbit.at(t)
  const shared=met&&t>=met
  if(met&&t<met){
    $('route').textContent=tr('那时，我们还没有遇见','We had yet to meet')
    $('km').textContent=''
    $('distance').lastChild.textContent=''
  }else{
    $('distance').lastChild.textContent=tr(' 公里',' km')
    $('route').textContent=shared?(line.live?tr('相识以来，已同行约','Since we met'):tr('到这天，已同行约','Travelled together')):unlocked?tr('新年以来已航行','Since New Year'):tr('地球还需航行','Earth has left to travel')
    const km=shared?p.s-orbit.at(met).s:Math.abs(orbit.at(target).s-orbit.at(n).s)
    $('km').textContent=n>orbit.max?'—':Math.round(km).toLocaleString('en-US')
  }
}
requestAnimationFrame(frame)
// Embedded browsers may resize only the visual viewport for the keyboard.
// Leave the 3D surface alone during pinch gestures outside text inputs.
function viewport(){
  const v=window.visualViewport
  const h=v&&v.scale===1?Math.min(innerHeight,v.height):innerHeight
  document.documentElement.style.setProperty('--visible-height',h+'px')
  document.documentElement.toggleAttribute('data-short',h<510)
  if($('paper').open&&document.activeElement?.matches('textarea,input'))document.activeElement.scrollIntoView({block:'nearest'})
  if($('mailbox').open){
    $('mailbox').style.top=(v?.offsetTop||0)+'px'
    if(document.activeElement?.matches('#postText'))document.activeElement.scrollIntoView({block:'nearest'})
  }
  if($('lantern').open){
    $('lantern').style.top=(v?.offsetTop||0)+Math.max(8,(h-$('lantern').offsetHeight)/2)+'px'
    if(document.activeElement?.matches('#lantern input'))document.activeElement.scrollIntoView({block:'nearest'})
  }
}
window.visualViewport?.addEventListener('resize',viewport)
addEventListener('resize',viewport)
addEventListener('pageshow',()=>{viewport();if(entered)sync()})
viewport()
for(const box of document.querySelectorAll('dialog')){
  if(typeof box.showModal!=='function'){
    Object.defineProperty(box,'open',{get:()=>box.hasAttribute('open')})
    box.showModal=()=>{box.setAttribute('open','');box.classList.add('legacy');viewport()}
    box.close=()=>{if(box.open){box.removeAttribute('open');box.dispatchEvent(new Event('close'))}}
    addEventListener('keydown',e=>{if(e.key==='Escape'&&box.open)box.close()})
  }
}

// Only check a same-origin release marker. Do not reload a tab on its own.
const update=$('update'),release=new URL(import.meta.url).searchParams.get('v')
let checking=false,announced='',pending='',dismiss
function quiet(){
  return entered&&!document.hidden&&!blocked()&&!drag&&!fingers.size&&!lens.moment&&
    !lens.busy&&!lens.beams.length&&!$('echo').classList.contains('visible')&&Math.abs(target-now())>60000&&
    !$('wish').value&&!$('activity').value
}
async function checkRelease(){
  if(checking||!entered||document.hidden||!release)return
  checking=true
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000)
  try{
    const response=await fetch('index.html',{cache:'no-store',signal:controller.signal})
    if(!response.ok)return
    const version=(await response.text()).match(/src="main\.mjs\?v=([\w.-]+)"/)?.[1]
    if(version)pending=version===release||version===announced?'':version
  }catch{ /* offline: keep this version running */ }
  finally{clearTimeout(timeout);checking=false}
}
// Queue a release detected during a scene, a form edit or the midnight show.
setInterval(()=>{
  if(!pending||!quiet())return
  announced=pending
  pending=''
  update.style.bottom=(innerHeight-document.querySelector('footer').getBoundingClientRect().top+8)+'px'
  update.hidden=false
  clearTimeout(dismiss)
  dismiss=setTimeout(()=>update.hidden=true,12000)
},1000)
update.onclick=()=>{if(quiet())location.reload()}
addEventListener('pointerdown',event=>{if(event.target!==update)update.hidden=true})
addEventListener('keydown',event=>{if(event.target!==update)update.hidden=true})
setInterval(checkRelease,180000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkRelease()})
addEventListener('online',checkRelease)

