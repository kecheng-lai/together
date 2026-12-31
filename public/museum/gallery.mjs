import {approach} from './approach.mjs'
import {atSite} from './events.mjs'
import {gate,intervention} from './actions.mjs'
import {tr,english} from '../language.mjs?v=camp1'
import {duet,phrasing} from '../duet.mjs?v=station2'

export function gallery(box,item,leave,complete,anchor,setDay){
  box.classList.add('approaching')
  box.dataset.site=item.id
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const {photos,lines}=item
  box.innerHTML=`
    <div class="studio"><canvas class="display" tabindex="0"></canvas>
      <div class="targets"></div><div role="status" class="status"></div></div>
    <header><button class="exit">←　${tr('返回地标','Back to beacon')}</button>
      <h2 id="exhibitTitle"></h2><p></p><small></small></header>
    <button class="resetView">⟳　${tr('复位','Reset view')}</button>
    <button class="narrator"><canvas width="478" height="338"></canvas><span><b></b><em></em></span></button>
    <section class="transport">
      <button class="play"></button><input type="range" min="0" max="1000" step="1">
      <button class="browse">${tr('查看档案','Archive')}　↗</button>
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
  const canvas=el('.display'),panel=el('aside'),bar=el('input'),play=el('.play')
  canvas.setAttribute('aria-label',tr('现场，方向键旋转，加减键缩放','3D scene. Arrow keys rotate, plus and minus zoom.'))
  bar.setAttribute('aria-label',tr('历史重现进度','Reenactment progress'))
  let page=0,frame,model,stopped=false,progress=0,playing=true,last=0
  const action=el('.action'),gates=item.id==='go'?[gate,.78]:[gate]
  let step=0,second,waiting=false,auto=false
  function wait(){
    waiting=true
    run(false)
    play.disabled=bar.disabled=true
    intervention(action,item,model,step,()=>{
      step++
      waiting=false
      play.disabled=bar.disabled=false
      if(step===gates.length){complete();talk(1);auto=true}
      run(true)
    })
  }
  const paint=duet(el('.narrator canvas'),reduced)
  let speaker=0,elapsed=0,score
  function talk(i){
    speaker=i;elapsed=0
    const msg=tr(lines[i*2],lines[i*2+1])
    text('.narrator b',i?'小Work':'小Chat')
    text('.narrator em',msg)
    score=phrasing(msg,english)
  }
  talk(0)
  el('.narrator').onclick=()=>talk(1-speaker)
  function run(state){
    playing=state
    play.textContent=playing?'Ⅱ':progress>=1?'↺':'▶'
    play.setAttribute('aria-label',playing?tr('暂停','Pause'):tr('播放','Play'))
  }
  function photo(i){
    if(!photos.length)return
    page=(i+photos.length)%photos.length
    const [id,zh,en]=photos[page]
    el('img').alt=tr(zh,en)
    el('img').src='museum/photos/'+id+'.jpg'
    text('figcaption',tr(zh,en)+'　·　NASA '+id.toUpperCase())
    text('figure small',(page+1)+' / '+photos.length)
  }
  function fold(){
    panel.hidden=true
    box.classList.remove('reading')
    if(!waiting&&progress<1)run(true)
    canvas.focus()
  }
  function read(i=0){
    run(false)
    auto=false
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
    model?.dispose()
    box.replaceChildren()
    box.classList.remove('reading','approaching')
    box.oncancel=box.onclose=null
    leave()
  }
  bar.value=progress*1000
  bar.oninput=()=>{
    progress=Math.min(bar.valueAsNumber/1000,gates[step]??1)
    bar.value=progress*1000
    run(false)
    if(model&&progress===gates[step])wait()
  }
  run(playing)
  play.onclick=()=>{
    if(progress>=1){progress=0;step=0;model?.change(0);talk(0)}
    run(!playing)
  }
  box.showModal()
  const flight=approach(box,item,anchor||canvas.getBoundingClientRect(),reduced)
  text('.status',tr('正在接近现场…','Approaching…'))
  function loop(ms){
    const dt=Math.min(600,ms-(last||ms))
    last=ms
    if(playing&&model){
      const limit=gates[step]??1
      progress=Math.min(limit,reduced?limit:progress+dt/(item.id==='go'?12000:7200))
      bar.value=Math.round(progress*1000)
      if(progress>=1){
        run(false)
        if(auto){auto=false;setTimeout(()=>{if(!stopped&&progress===1&&panel.hidden)read()},reduced?1650:850)}
      }else if(progress===limit)wait()
    }
    elapsed+=dt

    paint(score,{who:speaker?'work':'chat',index:speaker,elapsed,cue:'record'},dt)
    if(item.id==='go'&&model&&second!==(progress>.53)){
      second=progress>.53
      setDay?.(second)
      text('header p',atSite(item,second)+'　·　'+tr(...item.place)+'　·　'+tr('开局时间','Start of play'))
    }
    model?.draw(progress)
    frame=requestAnimationFrame(loop)
  }
  frame=requestAnimationFrame(loop)
  import('./stage.mjs').then(m=>m.stage(canvas,item,el('.targets'),read,el('.cue'),reduced))
    .then(async stage=>{
      await flight.ready
      if(stopped){stage.dispose();return}
      flight.enter()
      model=stage
      text('.status','')
      canvas.focus()
    }).catch(err=>{
      if(stopped)return
      flight.enter()
      console.warn('Museum exhibit',err)
      text('.status',tr('现场暂不可用，仍可阅读档案。','3D unavailable. The archive is still open.'))
      play.disabled=bar.disabled=el('.resetView').disabled=true
      read()
    })
}
