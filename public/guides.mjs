import {FirstContact} from './window/contact.mjs'
import {duet,phrasing,stationDuet} from './duet.mjs?v=relay11'
import {cast,scripts,choices} from './dialogue.mjs?v=radio27'
import {tr,english} from './language.mjs?v=camp1'

const $=id=>document.getElementById(id)
const key='together.guides.1'
export function guides(lens){
  const box=$('radio'),speech=$('speech'),answers=$('answers'),flight=$('flight')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const paint=duet($('pair'),reduced)
  const view=$('stationView')
  const perform=stationDuet(view.querySelector('canvas'),reduced)
  let inStation=false
  perform.prepare?.()
  function station(value){
    inStation=value
    view.hidden=!value
    box.classList.toggle('station',value)
    lens.inStation=value
    lens.sound?.station(value)
  }
  let previousText,score,hold=0
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const seen=new Set(Array.isArray(saved.seen)?saved.seen:[])
  let muted=!!saved.muted,id='',index=0,elapsed=0,last=0,paused=false,ready,started=false
  let scene=null
  const respond=$('respond'),next=$('nextLine'),leave=$('leaveMenu'),mute=$('muteLine')
  const menuOpen=()=>id==='choices'||!!scene?.options
  const manual=()=>scene?scene.manual:surface
  const waiting=()=>id==='opening'&&index===0
  const lines=()=>scene?.lines??scripts[id]
  let surface=false,quiet=false,prior='',pendingLamp=false,previousNow,sitting=0
  function save(){
    try{localStorage.setItem(key,JSON.stringify({muted,seen:[...seen],resume:saved.resume}))}catch{}
  }
  function mark(name){seen.add(name);save()}
  function hide(value){
    quiet=value
    document.body.classList.toggle('quietView',value)
    $('restore').hidden=!value
  }
  $('restore').onclick=()=>hide(false)
  $('silence').onclick=()=>hide(true)
  function close(){
    scene=null
    respond.hidden=next.hidden=leave.hidden=mute.hidden=true
    id=''
    paused=false
    box.hidden=true
    flight.removeAttribute('data-cue')
    lens.speaking=false
    lens.pose=''
    sitting=0
    lens.seated=false
  }
  function render(){
    if(!id)return
    const menu=menuOpen()
    answers.hidden=!menu
    speech.hidden=menu
    $('pauseLine').hidden=menu
    $('pauseLine').textContent=paused?tr('继续','Resume'):tr('暂停','Pause')
    leave.hidden=mute.hidden=!menu||!started
    if(id.startsWith('relay'))mute.hidden=true
    if(['relayDecision','relayMemory','relayTrip','relayWait'].includes(id))leave.hidden=true
    leave.textContent=tr('离开对话','Leave')
    next.textContent=tr('继续','Continue')
    next.hidden=respond.hidden=true
    box.classList.toggle('inPerson',surface)
    box.classList.toggle('menu',menu)
    view.classList.toggle('inspect',id==='opening'&&index===0&&!reduced)
    respond.textContent=tr('我看得到你','I can see you')
    if(id==='relayAnswer'){
      respond.hidden=false
      answers.hidden=true
      mute.hidden=true
      return
    }
    if(scene?.options){
      answers.replaceChildren()
      for(const [key,zh,en,action,dim] of scene.options){
        const button=document.createElement('button')
        button.textContent=tr(zh,en)
        button.dataset.choice=key
        button.className=dim?'asked':''
        button.onclick=()=>{close();action()}
        answers.append(button)
      }
      return
    }
    if(menu){
      lens.pose=''
      answers.replaceChildren()
      for(const [action,zh,en] of [...choices,...(lens.story?[['replay','回望月球 · 初次连接','Replay first contact'],['station','观测站手记','Station log']]:[])]){
        const button=document.createElement('button')
        button.textContent=tr(zh,en)
        button.dataset.choice=action
        button.onclick=()=>{
          if(action==='replay'){close();lens.story.replay();return}
          if(action==='station'){close();lens.story.menu();return}
          play(action)
          if(action==='sit'){
            sitting=performance.now()+(reduced?3200:5900)
            lens.seated=true
            lens.pose=''
            box.hidden=true
          }
        }
        answers.append(button)
      }
    }else{
      const line=lines()[index],actor=cast[line.who]
      speech.dataset.actor=line.who
      speech.style.setProperty('--voice',actor.color)
      speech.querySelector('small').textContent=line.silent?'':tr(...actor.name)
      lens.pose=surface&&id!=='sit'?line.who:''
      write()
    }
  }
  function duration(text){return reduced?0:text.length*(english?28:62)}
  function write(dt=0){
    const line=lines()[index],text=line.read?line.read(lens):tr(...line.text)
    const len=line.silent?0:duration(text)
    const first=id==='opening'&&index<2&&!reduced
    const age=elapsed-(first?(index===0?3350:1510):0)
    const copy=age>=len?text:text.slice(0,Math.ceil(text.length*Math.max(0,age)/len))
    if(dt&&!line.silent&&copy.length>(speech.lastElementChild.textContent||"").length&&!reduced&&copy.trimEnd().length===copy.length)lens.sound?.key()
    // Only release the user interaction after the inspect shot has played.
    respond.hidden=!waiting()||paused||copy!==text||(!reduced&&elapsed<FirstContact.cues[0].duration*1000)
    if(speech.lastElementChild.textContent!==copy||text!==previousText){
      speech.lastElementChild.textContent=copy
      speech.lastElementChild.setAttribute?.('data-rest',text.slice(copy.length))
    }
    if(text!==previousText){
      previousText=text
      score=phrasing(line.silent?'':text,english)
      hold=line.duration??(first&&index===1?FirstContact.cues[2].duration*1000:Math.max(len+(english?2650:2200),reduced?0:score.tail+1250))
    }
    if(Number.isFinite(elapsed)&&!paused)(inStation?perform:paint)(score,{who:line.silent?'rest':line.who,pose:line.pose,elapsed,cue:id,index,next:lines()[index+1]?.who},dt)
    next.hidden=!manual()||waiting()||paused||elapsed<hold||copy!==text
  }
  function play(name,at=0,custom=null){
    // The opening is a story, independent of saved in-flight hints.
    if(muted&&!name.startsWith('relay')&&(started||(!inStation&&name!=='opening')))return
    close()
    scene=custom
    id=name
    index=at
    previousText=undefined
    elapsed=0
    last=performance.now()
    lens.speaking=true
    flight.dataset.cue=id
    box.hidden=false
    render()
    if(surface&&!scene){saved.resume={id,index};save()}
    if(name!=='choices'&&!scene?.options){
      const line=lines()[index]
      lens.onVoice?.(line,cast[line.who])
      if(!reduced)speech.lastElementChild.animate?.([{opacity:.35},{opacity:1}],{duration:155})
    }
  }
  function finish(){
    const old=id,callback=scene?.done
    close()
    if(callback){callback();return}
    mark(old)
    if(old==='opening'){
      if(document.body.dataset.mode!=='node'){
        const invitation=document.createElement('div')
        const line=scripts.opening.at(-1)
        invitation.id='invitation'
        invitation.textContent=tr(...line.text)
        $('who').prepend(invitation)
      }
      flight.append(box)
      ready()
    }else if(old==='home')lens.scope.home()
    else if(surface&&old!=='choices'&&!muted)play('choices')
    else if(old==='orbit'&&!seen.has('time')&&!seen.has('hint'))play('hint')
    else if(surface){saved.resume=null;save()}
  }
  function advance(){
    if(index+1<lines().length)play(id,index+1,scene)
    else finish()
  }
  respond.onclick=()=>{
    if(id==='relayAnswer'){const yes=scene.options[0][3];close();yes();return}
    if(!waiting()||respond.hidden||paused)return
    lens.sound?.start()
    advance()
  }
  next.onclick=()=>{
    if(id&&!next.hidden&&manual()&&!paused&&!menuOpen()&&elapsed>=hold)advance()
  }
  $('pauseLine').onclick=()=>{if(id&&!menuOpen()){paused=!paused;render()}}
  leave.onclick=()=>{if(started&&!leave.hidden&&menuOpen())finish()}
  mute.onclick=()=>{
    if(!started||mute.hidden||!menuOpen())return
    station(false)
    muted=true
    close()
    save()
    refresh()
  }
  $('call').onclick=()=>{
    if(!started||id||lens.story?.inStory||lens.archive?.pending)return
    lens.archive?.clear()
    muted=false
    save()
    refresh()
    if(surface)resume()
    else if(lens.story)lens.story.menu()
    else play('call')
  }
  function refresh(){
    const title=view.querySelector('small')
    if(title)title.textContent=tr('月 球 观 测 站','LUNAR STATION')+'　　/　　LIVE'
    $('call').classList.toggle('off',muted)
    $('call').title=muted?tr('重新开启领航','Enable guides'):tr('呼叫领航员','Call the guides')
    $('call').setAttribute('aria-label',$('call').title)
    const invitation=$('invitation')
    if(invitation)invitation.textContent=tr(...scripts.opening.at(-1).text)
    render()
  }
  function resume(){
    const r=saved.resume
    if(r&&choices.some(([a])=>a===r.id&&a!=='home')&&scripts[r.id][r.index])play(r.id,r.index)
    else if(seen.has('meet'))play('choices')
    else play('meet',r?.id==='meet'&&scripts.meet[r.index]?r.index:0)
  }
  function event(name,point){
    if(name==='lamp'&&lens.story){lens.story.lit(point);return}
    if((lens.story?.introducing||lens.story?.inStory||lens.archive?.pending)&&!scene)return
    if(scene&&name!=='leave'&&name!=='landed')return
    if(name==='leave'){
      station(false)
      surface=false
      hide(false)
      close()
      return
    }
    if(name==='landed'){
      surface=true
      close()
      if(!muted)resume()
      return
    }
    if(name==='lamp'){pendingLamp=!seen.has('lamp')&&!muted&&id!=='lamp';return}
    if(name==='city'){close();mark('earth');return}
    if(name==='mastered'){if(!seen.has('hint'))mark('hint');if(id==='hint')close();return}
    if(muted||surface||lens.touring||seen.has(name)||id===name||!Object.hasOwn(scripts,name))return
    if(name==='time'){
      mark('hint')
      if(lens.lunar){mark(name);return}
    }
    if(name==='moon'||name==='time'||name==='earth'||name==='approach')mark('orbit')
    play(name)
  }
  function depart(){
    close()
    station(false)
    flight.append(box)
    ready()
  }
  function connect(done,windowShot=false){
    ready=done
    refresh()
    $('arrival').append(box)
    if(lens.story)lens.story.connect(depart,windowShot)
    else play('opening')
  }
  function tick(ms,blocked=false){
    const dt=Math.max(0,Math.min(ms-last,150))
    last=ms
    if(document.hidden||quiet||lens.archive?.active)return
    if(started){
      const location=lens.touring?'tour':lens.lunar?'moon':lens.z>1.25?'city':lens.z>=.94?'earth':lens.z>.05?'approach':'orbit'
      if(scene||lens.story?.introducing||lens.story?.inStory)prior=location
      if(location!==prior){
        const before=prior
        prior=location
        if(location==='tour'||location==='city')close()
        else if(location==='earth'&&before!=='tour'&&!lens.focus)event('earth')
        else if(location==='approach'&&before==='orbit')event('approach')
        else if(location==='orbit'&&!before)event('orbit')
      }
      if((blocked||lens.touring)&&!scene||!$('coda').hidden||lens.story?.modal||lens.story?.busy)return
      if(pendingLamp&&!surface&&!inStation){pendingLamp=false;play('lamp')}
      if(!lens.story&&previousNow<lens.target&&lens.now>=lens.target&&!id)event('newYear')
      previousNow=lens.now
    }
    if(inStation&&scene?.options)perform(null,null,dt)
    if(!id||paused||id==='choices'||scene?.options)return
    if(sitting){
      if(ms<sitting)return
      sitting=0
      box.hidden=false
    }
    elapsed+=dt
    write(dt)
    if(!waiting()&&!manual()&&elapsed>=hold)advance()
  }
  function windowQuestions(done){
    ready=done
    $('arrival').append(box)
    lens.story.windowQuestions(depart)
  }
  return {station,windowQuestions,connect,refresh,event,tick,close,
    say(name,lines,done=close,manual=false){play(name,0,{lines,done,manual})},
    choose(name,options,done=close){play(name,0,{options,done})},
    get active(){return !!scene},
    get cue(){return id},
    begin(){started=true;lens.sound?.start()},
    get muted(){return muted}
  }
}
