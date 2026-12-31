import {approach} from './approach.mjs?v=order1'
import {atSite} from './events.mjs'
import {gate,intervention} from './actions.mjs?v=relay11'
import {tr,english} from '../language.mjs?v=camp1'
import {duet,phrasing,stationDuet} from '../duet.mjs?v=relay11'

import {sceneScore,scoreFor,playLength} from './score.mjs?v=relay11'

const stageModule=()=>import('./stage.mjs?v=relay12')
export function warm(id){
  if(typeof window==='undefined'||navigator.connection?.saveData)return
  stageModule().then(m=>m.prefetch(id)).catch(()=>{})
}

export function gallery(box,item,leave,complete,anchor,setDay,lens,prepareNext){
  box.classList.add('approaching')
  box.dataset.site=item.id
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const {photos,id}=item
  box.innerHTML=`
    <div class="studio"></div>
    <div class="loading"><div role="status" class="status"></div>
      <div class="recovery" hidden><button class="retry"></button><button class="continue"></button></div>
    </div>
    <img class="still" hidden alt=""><canvas hidden class="stationShot" width="720" height="1280"></canvas>
    <div class="journal" hidden></div>
    <header><button class="exit">←　${tr('返回航行视图','Back to view')}</button>
      <h2 id="exhibitTitle"></h2><p></p><small></small></header>
    <button class="resetView">⟳　${tr('复位','Reset view')}</button>
    <div class="narrator"><canvas width="478" height="338"></canvas><span><b></b><em></em></span></div>
    <section class="transport">
      <button class="play"></button><progress max="1000" value="0"></progress>
      <button class="onward" hidden></button><button class="browse">${tr('查看档案','Archive')}　↗</button>
    </section>
    <div class="cue"></div><div class="action" hidden role="group"></div>
    <aside hidden><button class="fold">${tr('合上档案','Close archive')}　×</button><h3></h3>
      <figure><img alt=""><figcaption></figcaption>
      <div><button class="prev">‹</button><small></small><button class="next">›</button></div></figure>
      <p></p><a target="_blank" rel="noreferrer"></a></aside>`
  const el=s=>box.querySelector(s),text=(s,v)=>el(s).textContent=v
  text('h2',tr(...item.title))
  text('header p',atSite(item)+'　·　'+tr(...item.place))
  text('header small',tr('现场示意　/　拖动环绕，双指或滚轮缩放','Reconstruction　/　Drag to orbit, pinch or scroll to zoom'))
  const panel=el('aside'),bar=el('progress'),play=el('.play')
  const recovery=el('.recovery')
  let canvas,controller,timer
  text('.retry',tr('重新加载','Retry'))
  text('.continue',tr('仅看剧情','Continue without 3D'))
  bar.setAttribute('aria-label',tr('历史重现进度','Reenactment progress'))
  let page=0,frame,model,stopped=false,progress=0,playing=true,last=0
  const action=el('.action'),next=el('.onward'),still=el('.still'),journal=el('.journal')
  const station=el('.stationShot'),portrait=stationDuet(station,reduced)
  const paint=duet(el('.narrator canvas'),reduced)
  const split=id==='alex'||id==='voyager'
  const limits=id==='go'?[gate,.78]:split?[gate,gate]:[gate]
  const caption=el('.narrator em')
  let step=0,second,waiting=false,resume=false,onward=false,finished=false
  let cues=sceneScore(id),cursor=0,elapsed=0,score,copy='',beat,delay=0
  let greeting,detour=false
  function wait(){
    waiting=true
    run(false)
    play.disabled=true
    intervention(action,item,model,step,answer=>{
      if(id==='eliza')cues=sceneScore(id,answer)
      step++
      if(step===limits.length)prepareNext?.()
      cursor++
      waiting=false
      play.disabled=false
      delay=reduced?0:split&&step===1?550:id==='go'&&step===1?650:1100
      run(true)
    },split)
  }
  function start(line){
    beat=line
    elapsed=0
    if(line.rest)return
    const {index,who}=line
    if(!detour){
      station.hidden=!(id==='summer'&&index>=38&&index<=53||id==='attention'&&index>=25&&index<54)
      box.classList.toggle('twoshot',!station.hidden)
      if((id==='attention'&&(index===25||index===41))||(id==='dot'&&index===24))journal.hidden=true
      if(id==='summer'&&index===38)lens.story.chatWrote()
    }
    copy=tr(...line.text)
    if(who==='screen'){
      if(id==='attention'&&(index===38||index===39))journal.textContent+='\n'+copy
      else journal.textContent=copy
      journal.hidden=false
      copy=''
    }else if(id==='summer')journal.hidden=true
    text('.narrator b',copy?(who==='work'?'小Work':who==='chat'?'小Chat':'小Chat · 小Work'):'')
    caption.textContent=''
    score=phrasing(copy,english)
  }
  function speak(dt){
    elapsed+=dt
    if(beat.rest){
      if(id==='attention'&&beat.index===40)journal.textContent=journal.textContent.split('\n').at(-1)
    }else{
      const part=reduced?copy:copy.slice(0,Math.ceil(elapsed/(english?28:62)))
      if(caption.textContent!==part){
        caption.textContent=part
        if(!reduced&&part.trimEnd()===part)lens.sound?.key()
      }
    }
    if(elapsed>=playLength(beat,english)){
      beat=null
      if(detour){
        greeting.shift()
        detour=greeting.length>0
      }else cursor++
    }
  }
  function advance(dt){
    if(beat){speak(dt);return}
    if(!detour&&lens.story.takeGreeting()){
      greeting=scoreFor('home',24,26)
      detour=true
    }
    if(detour){start(greeting[0]);return}
    if(id==='summer'&&cues[cursor]?.index===38&&lens.story.ripple(box,dt))return
    if(delay>0){delay-=dt;return}
    // Do not talk over a half-written blackboard or an unfinished orbit.
    if(step===limits.length&&['summer','alex','chess','vostok','marble','rise','dot','apollo','webb','chat','hubble','attention'].includes(id)&&progress<.97)return
    const line=cues[cursor]
    if(line?.action){if(progress===limits[step])wait();return}
    if(line){start(line);return}
    if(progress<1)return
    finished=true
    run(false)
    bar.value=1000
    const end=complete()
    if(end==='finale'){box.close();return}
    next.hidden=false
    next.textContent=end==='next'?tr('下一站　›','Next　›'):tr('返回地球','Return')
    next.onclick=()=>{onward=end==='next';box.close()}
  }
  function run(state){
    playing=state
    play.textContent=playing?'Ⅱ':finished?'↺':'▶'
    play.setAttribute('aria-label',playing?tr('暂停','Pause'):tr('播放','Play'))
  }
  function photo(i){
    if(!photos.length)return
    page=(i+photos.length)%photos.length
    const [id,zh,en]=photos[page]
    el('figure img').alt=tr(zh,en)
    el('figure img').src='museum/photos/'+id+'.jpg'
    text('figcaption',tr(zh,en)+'　·　NASA '+id.toUpperCase())
    text('figure small',(page+1)+' / '+photos.length)
  }
  function fold(){
    panel.hidden=true
    box.classList.remove('reading')
    if(!waiting&&!finished&&resume)run(true)
    canvas.focus()
  }
  function read(i=0){
    resume=playing
    run(false)
    photo(i)
    panel.hidden=false
    box.classList.add('reading')
    panel.scrollTop=0
    el('.fold').focus()
  }
  text('aside h3',tr(...item.title))
  text('aside p',tr(...item.note))
  el('a').href=item.url
  text('aside a',tr('查阅原始资料','Source material')+'　↗')
  el('figure').hidden=!photos.length
  el('figure div').hidden=photos.length<2
  el('.prev').onclick=()=>photo(page-1)
  el('.next').onclick=()=>photo(page+1)
  el('.prev').setAttribute('aria-label',tr('上一张','Previous'))
  el('.next').setAttribute('aria-label',tr('下一张','Next'))
  el('.fold').onclick=fold
  el('.browse').onclick=()=>panel.hidden?read(page):fold()
  el('.resetView').onclick=()=>model?.reset()
  el('.exit').onclick=()=>box.close()
  box.oncancel=e=>{if(!panel.hidden){e.preventDefault();fold()}}
  box.onclose=()=>{
    flight.restore()
    stopped=true
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    controller?.abort()
    box.replaceChildren()
    box.classList.remove('reading','approaching')
    box.oncancel=box.onclose=null
    lens.story.endRipple(box)
    box.classList.remove('twoshot','greeting')
    leave(onward)
  }
  bar.value=progress*1000
  run(playing)
  play.onclick=()=>{
    if(!panel.hidden)return
    if(finished){
      progress=step=cursor=delay=0
      finished=false
      cues=sceneScore(id)
      station.hidden=still.hidden=journal.hidden=next.hidden=true
      model.change(0)
      model.reset()
      lens.story.endRipple(box)
    }
    run(!playing)
  }
  box.showModal()
  const flight=approach(box,item,anchor||box.getBoundingClientRect(),reduced)
  function loop(ms){
    const dt=Math.min(600,ms-(last||ms))
    last=ms
    if(!box.open||stopped)return
    if(playing&&model&&!document.hidden){
      const limit=limits[step]??1
      // The second Go match must start after the dialogue on Black 37.
      const cap=(id==='go'&&step===1&&cues[cursor]?.index<7) ? .52 : limit
      progress=Math.min(cap,reduced?cap:progress+dt/(id==='go'?12000:7200))
      bar.value=Math.round(cursor/cues.length*1000)
      if(step&&progress>=.97&&still.hidden&&photos.length&&['rise','marble','dot','apollo'].includes(id)){
        const [photo,zh,en]=photos[0]
        still.alt=tr(zh,en)
        still.src='museum/photos/'+photo+'.jpg'
        still.hidden=false
      }
      advance(dt)
    }
    if(waiting&&panel.hidden&&!detour&&lens.story.takeGreeting()){
      greeting=scoreFor('home',24,26)
      detour=true
      box.classList.add('greeting')
      action.inert=true
    }
    if(waiting&&detour&&panel.hidden){
      if(!beat)start(greeting[0])
      speak(dt)
      if(!detour){box.classList.remove('greeting');action.inert=false}
    }
    if(score&&panel.hidden&&(playing||waiting||finished)){
      const line={who:beat?.who||'rest',index:beat?.index,pose:beat?.pose,elapsed,cue:id}
      if(station.hidden)paint(score,line,dt)
      else portrait(score,line,dt)
    }
    if(item.id==='go'&&model&&second!==(progress>.53)){
      second=progress>.53
      setDay?.(second)
      text('header p',atSite(item,second)+'　·　'+tr(...item.place)+'　·　'+tr('开局时间','Start of play'))
    }
    model?.draw(progress)
    frame=requestAnimationFrame(loop)
  }
  frame=requestAnimationFrame(loop)
  // Let visitors read the archive or leave while a heavy model streams.
  play.disabled=el('.resetView').disabled=true
  flight.ready.then(()=>{if(!stopped)flight.enter()})
  function recover(message){
    text('.status',message)
    recovery.hidden=false
  }
  async function load(retry=false){
    clearTimeout(timer)
    controller?.abort()
    controller=new AbortController()
    const {signal}=controller
    recovery.hidden=true
    text('.status',tr('正在加载模型，可先查看档案','Loading model · Archive available'))
    const studio=el('.studio')
    studio.innerHTML='<canvas class="display" tabindex="0" inert></canvas><div class="targets" inert></div>'
    canvas=el('.display')
    canvas.setAttribute('aria-label',tr('现场，方向键旋转，加减键缩放','3D scene. Arrow keys rotate, plus and minus zoom.'))
    const targets=el('.targets')
    timer=setTimeout(()=>recover(tr('模型加载较慢，可以继续等待。','Still loading. You can wait or retry.')),10000)
    try{
      const module=await stageModule()
      if(signal.aborted)return
      const stage=await module.stage(canvas,item,targets,read,el('.cue'),reduced,{signal,retry})
      if(signal.aborted)return
      stage.draw(0)
      await flight.ready
      if(signal.aborted)return
      clearTimeout(timer)
      model=stage
      last=0
      canvas.inert=targets.inert=false
      play.disabled=el('.resetView').disabled=false
      recovery.hidden=true
      text('.status','')
      if(panel.hidden)canvas.focus()
    }catch(err){
      if(signal.aborted)return
      clearTimeout(timer)
      controller.abort()
      flight.enter()
      console.warn('Museum exhibit',id,err)
      recover(tr('三维现场加载失败，仍可查看档案。','3D unavailable. The archive is still available.'))
    }
  }
  el('.retry').onclick=()=>load(true)
  el('.continue').onclick=()=>{
    clearTimeout(timer)
    controller.abort()
    recovery.hidden=true
    text('.status','')
    el('.studio').replaceChildren()
    model={reset(){},draw(){},change(){},guide(){},setAction(){}}
    last=0
    play.disabled=false
  }
  load()
}
