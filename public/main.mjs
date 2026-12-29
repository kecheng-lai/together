import {lanterns} from './lanterns.mjs'
import {arrival} from './arrival.mjs'
import {Orbit} from './orbit.mjs'
import {Timeline} from './time.mjs'
import {dial,daySpacing} from './dial.mjs'
import {scene} from './scene.mjs'
import {cameraControls} from './camera.mjs'

const $=id=>document.getElementById(id),day=86400000
const date=t=>new Date(t+8*3600000).toISOString().slice(0,10)
const stamp=s=>Date.parse(s+'T00:00:00+08:00')
const pad=n=>String(n).padStart(2,'0')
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
let mode='day',drag=null,toastUntil=0,unlocked=false,lastUi=-1,lastT,tracked=false
const line=new Timeline(stamp('2000-01-01'))
const blocked=()=>dialog.open||$('lantern').open||lens.showing
const lens=cameraControls(()=>entered&&!blocked(),()=>{drag=null})
const lamps=lanterns(api,lens)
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
async function sync(){
  let best=Infinity
  for(let i=0;i<3;i++){
    const a=performance.now()
    try{
      const data=await api('time'),b=performance.now()
      if(data.rehearsal){
        document.title='跨年彩排 · 同行'
        document.body.dataset.rehearsal='true'
      }
      if(b-a<best){best=b-a;offset=data.now-(a+b)/2;target=data.target}
    }catch{
      if(offset===undefined){toast('正在等待服务器校时');setTimeout(sync,3000)}
      break
    }
  }
}
arrival(identify,()=>{
  entered=true
  lamps.start()
  sync()
  setInterval(sync,60000)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  addEventListener('online',sync)
  document.body.style.touchAction='none'
})
async function init(){
  try{
    const res=await fetch('orbit.bin')
    if(!res.ok)throw Error()
    orbit=new Orbit(await res.arrayBuffer())
  }catch{toast('星历加载失败，请刷新重试');return}
  draw=scene(orbit,met,lens)
  lastUi=-1
}
init()
function show(title,text,withDate=false){
  dialog.querySelector('h2').textContent=title
  dialog.querySelector('article').textContent=text
  $('meet').hidden=!withDate
  if(!dialog.open){document.body.style.touchAction='auto';dialog.showModal()}
}
$('close').onclick=()=>dialog.close()
dialog.onclose=()=>{seq++;document.body.style.touchAction='none'}
function information(){
  show('同行','我们已经很久没有见面了。\n不过，这一路我们倒是一公里也没少同行。\n\n向右拖动，回到过去。双击刻度可切换日与年，点日期可精确定位。跨年倒计时按北京时间独立运行。\n\n位置和里程来自 NASA / JPL DE440s，以太阳为原点，沿地心轨迹积分。轨道经过投影，天体按画面需要放大。初始镜头朝向东亚，自转按浏览时间变化，光照、云层与太阳活动均为艺术模拟。'+(met?'\n\n相识里程从相识日北京时间零点估算。':'')+'\n\n地表与夜灯来自 NASA Blue Marble、Black Marble，太阳纹理来自 NASA / SDO AIA 304 Å。云图来自 Solar System Scope，按 CC BY 4.0 缩放并转码。渲染基于 Three.js、Photosphere 与 glsl-studies。\n\n',!!met)
  const link=document.createElement('a')
  link.href='credits.txt';link.target='_blank';link.rel='noopener';link.textContent='素材来源与许可'
  dialog.querySelector('article').append(
    '点击地球或在画面内滚轮、双指缩放。近景拖动旋转，点击暖白光点进入成都。Esc 返回上一级。底部时间尺始终可用。\n\n',
    '成都影像采用 Copernicus Sentinel-2、Copernicus DEM 与 NASA VIIRS 夜光，路网 © OpenStreetMap contributors（ODbL）。灯光为艺术合成。\n\n',
    link)
}
$('about').onclick=information
$('meet').onclick=()=>{if(offset!==undefined)line.seek(met,now());dialog.close()}
$('letter').onclick=async()=>{
  const id=++seq
  show('新年信笺','正在确认投递时间…')
  try{
    const data=await readLetter()
    if(id!==seq)return
    met=data.met&&stamp(data.met)>=line.min&&stamp(data.met)<=now()?stamp(data.met):undefined
    lastUi=-1
    show('新年好',data.body,!!met)
  }catch(e){
    if(id!==seq)return
    const locked=e.message==='423'
    if(locked&&unlocked){
      setTimeout(()=>{if(id===seq&&dialog.open)$('letter').click()},900)
    }
    show(locked?'这封信还在路上':'暂时无法取信',locked?
      '北京时间 2027 年 1 月 1 日零点，\n我们一起拆开它。':
      e.message==='429'?'尝试太频繁了，请稍后重新打开信笺。':'请检查网络，稍后重新打开信笺。')
  }
}
function seek(t){
  if(offset===undefined)return
  line.seek(t,now())
}
function changeMode(m){
  if(mode===m)return
  mode=m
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
  if(!entered||blocked()||e.target.matches('input'))return
  if(e.key==='i'||e.key==='I')information()
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')changeMode(e.shiftKey?'year':'day')
  if(e.key==='ArrowLeft')step(-1)
  if(e.key==='ArrowRight')step(1)
  if(e.key==='Home')line.home()
})
function move(px){
  if(offset===undefined)return
  line.move(mode==='day'?px*24/daySpacing($('scale').clientWidth):px,now(),performance.now(),mode)
}
addEventListener('wheel',e=>{
  if(!entered||blocked()||e.target.matches('input'))return
  e.preventDefault()
  if(!e.target.closest('footer'))return lens.wheel(e)
  if(e.shiftKey)changeMode('year')
  const px=(e.deltaY||e.deltaX)*[1,16,480][e.deltaMode]
  if(px){
    const amount=Math.sign(px)*Math.min(24,Math.abs(px)*.24)
    if(offset===undefined)return
    // Trackpads provide inertia. Avoid integrating it a second time.
    const n=now()
    line.seek(line.read(n)+amount*(mode==='day'?day/24:365.25*day/240),n)
  }
},{passive:false})
addEventListener('pointerdown',e=>{
  if(lens.pointer(e))return
  if(!entered||blocked()||e.button!==0||e.target.closest('button,label,dialog')||offset===undefined)return
  if(e.shiftKey)changeMode('year')
  drag={x:e.clientX,y:e.clientY,id:e.pointerId}
  if(!line.live)seek(line.read(now()))
})
addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return
  const dx=drag.x-e.clientX,dy=drag.y-e.clientY
  if(dx||dy)move(Math.abs(dx)>Math.abs(dy)?dx:dy)
  drag.x=e.clientX;drag.y=e.clientY;drag.last=performance.now()
})
for(const key of ['pointerup','pointercancel','blur'])addEventListener(key,()=>{
  if(drag&&performance.now()-drag.last>90&&!line.live)seek(line.read(now()))
  drag=null
})

const ruler=dial($('scale'))
let lastFrame=-100, lastDate=''
function frame(mono){
  requestAnimationFrame(frame)
  if(mono>toastUntil)$('alert').style.opacity=0
  if(!entered||offset===undefined||document.hidden)return
  const n=now()
  if(!drag||line.overshoot)line.tick(n,mono)
  if(line.overshoot>.01){
    if(mono>toastUntil-1250)toast('未来尚未发生')
    if(!tracked&&line.read(n)>=n-1000)tracked=true
  }else if(tracked){if(line.read(n)>=n-1500)line.home();tracked=false}
  const seconds=Math.max(0,Math.ceil((target-n)/1000))
  if(seconds===0&&!unlocked&&n-target<30000){
    drag=null
    line.home()
    lamps.celebrate(mono)
  }
  const t=line.read(n)
  lamps.tick(mono)
  lens.tick(mono,t)
  if(seconds===0&&!unlocked){
    unlocked=true;$('heading').textContent='2027 · 新年快乐'
    $('letter').hidden=false
  }
  if(draw)draw(t,orbit.at(t),met,mono,!!drag)
  const moving=Math.abs(t-lastT)>200
  if(moving||line.overshoot||mono-lastFrame>240){
    ruler(t,n,line.overshoot,mode)
    lastFrame=mono
  }
  if(mono-lastUi<100&&!moving)return
  lastUi=mono;lastT=t
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60]
  digits.forEach((b,i)=>{const v=pad(values[i]);if(b.textContent!==v)b.textContent=v})
  const key=date(t)
  if(key!==lastDate){
    $('daytext').textContent=key.replaceAll('-','.')
    $('scale').setAttribute('aria-valuetext',key)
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
    $('route').textContent='那时，我们还没有遇见'
    $('km').textContent=''
    $('distance').lastChild.textContent=''
  }else{
    $('distance').lastChild.textContent=' 公里'
    $('route').textContent=shared?(line.live?'相识以来，已同行约':'到这天，已同行约'):unlocked?'新年以来已航行':'地球还需航行'
    const km=shared?p.s-orbit.at(met).s:Math.abs(orbit.at(target).s-orbit.at(n).s)
    $('km').textContent=n>orbit.max?'—':Math.round(km).toLocaleString('en-US')
  }
}
requestAnimationFrame(frame)
