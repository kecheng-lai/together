import {cast,scripts,choices} from './dialogue.mjs?v=camp1'
import {tr,english} from './language.mjs?v=camp1'

const $=id=>document.getElementById(id)
const key='together.guides.1'
export function guides(lens){
  const box=$('radio'),speech=$('speech'),answers=$('answers'),flight=$('flight')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let saved={}
  try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
  const seen=new Set(Array.isArray(saved.seen)?saved.seen:[])
  let muted=!!saved.muted,id='',index=0,elapsed=0,last=0,paused=false,ready,started=false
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
    const menu=id==='choices'
    answers.hidden=!menu
    speech.hidden=menu
    $('pauseLine').hidden=menu
    $('pauseLine').textContent=paused?tr('继续','Resume'):tr('暂停','Pause')
    $('skipLine').textContent=menu?tr('离开对话','Leave'):tr('跳过','Skip')
    box.classList.toggle('inPerson',surface)
    box.classList.toggle('menu',menu)
    if(menu){
      lens.pose=''
      answers.replaceChildren()
      for(const [action,zh,en] of choices){
        const button=document.createElement('button')
        button.textContent=tr(zh,en)
        button.dataset.choice=action
        button.onclick=()=>{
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
      const line=scripts[id][index],actor=cast[line.who]
      speech.style.setProperty('--voice',actor.color)
      speech.querySelector('small').textContent=tr(...actor.name)
      lens.pose=surface&&id!=='sit'?line.who:''
      write()
    }
  }
  function duration(text){return reduced?0:text.length*(english?28:62)}
  function write(){
    const line=scripts[id][index],text=line.read?line.read(lens):tr(...line.text)
    const len=duration(text)
    const copy=elapsed>=len?text:text.slice(0,Math.ceil(text.length*elapsed/len))
    if(speech.lastElementChild.textContent!==copy)speech.lastElementChild.textContent=copy
    return len
  }
  function play(name,at=0){
    if(muted)return
    close()
    id=name
    index=at
    elapsed=0
    last=performance.now()
    lens.speaking=true
    flight.dataset.cue=id
    box.hidden=false
    render()
    if(surface){saved.resume={id,index};save()}
    if(name!=='choices'){
      const line=scripts[id][index]
      lens.onVoice?.(line,cast[line.who])
      if(!reduced)speech.animate?.([{opacity:0},{opacity:1}],{duration:350})
    }
  }
  function finish(skip=false){
    const old=id
    close()
    mark(old)
    if(old==='opening'){
      if(!skip&&document.body.dataset.mode!=='node'){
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
    else if(old==='orbit'&&!skip&&!seen.has('time')&&!seen.has('hint'))play('hint')
    else if(surface){saved.resume=null;save()}
  }
  function advance(){
    if(!id||paused||id==='choices')return
    const len=write()
    if(elapsed<len){elapsed=len;write();return}
    if(index+1<scripts[id].length)play(id,index+1)
    else finish()
  }
  speech.onclick=advance
  $('pauseLine').onclick=()=>{paused=!paused;render()}
  $('skipLine').onclick=()=>finish(true)
  $('muteLine').onclick=()=>{
    muted=true
    if(id==='opening')finish(true)
    else close()
    save()
    refresh()
  }
  $('call').onclick=()=>{
    if(id){close();return}
    muted=false
    save()
    refresh()
    if(surface)resume()
    else play('call')
  }
  function refresh(){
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
  function event(name){
    if(name==='leave'){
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
  function connect(done){
    ready=done
    refresh()
    if(muted||seen.has('opening'))return ready()
    $('arrival').append(box)
    play('opening')
  }
  function tick(ms,blocked=false){
    const dt=Math.max(0,Math.min(ms-last,150))
    last=ms
    if(document.hidden||quiet)return
    if(started){
      const location=lens.touring?'tour':lens.lunar?'moon':lens.z>1.25?'city':lens.z>=.94?'earth':lens.z>.05?'approach':'orbit'
      if(location!==prior){
        const before=prior
        prior=location
        if(location==='tour'||location==='city')close()
        else if(location==='earth'&&before!=='tour'&&!lens.focus)event('earth')
        else if(location==='approach'&&before==='orbit')event('approach')
        else if(location==='orbit'&&!before)event('orbit')
      }
      if(blocked||lens.touring||!$('coda').hidden)return
      if(pendingLamp&&!surface){pendingLamp=false;play('lamp')}
      if(previousNow<lens.target&&lens.now>=lens.target&&!id)event('newYear')
      previousNow=lens.now
    }
    if(!id||paused||id==='choices')return
    if(sitting){
      if(ms<sitting)return
      sitting=0
      box.hidden=false
    }
    elapsed+=dt
    const length=write()
    if(!surface&&elapsed>length+(english?2650:2200))advance()
  }
  return {connect,refresh,event,tick,
    skipFlight(){if(id==='moon')finish(true)},
    begin(){started=true},
    get muted(){return muted}
  }
}
