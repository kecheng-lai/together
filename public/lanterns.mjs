import {cities} from './cities.mjs'
import {ease,wrap} from './camera.mjs'

const $=id=>document.getElementById(id)
export function lanterns(api,lens){
  const modal=$('lantern'),query=$('searchCity'),list=$('locations'),wish=$('wish'),activity=$('activity')
  const note=$('echo'),reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let total=0,places=[],events=[],next=Infinity,noteEnd=0,lastRead=0,serial=0
  let startLat=0,chosen='',busy=false,requestKey,showAt=null,rotation=0
  const seen=new Map()
  lens.beams=[]
  function populate(){
    const key=query.value.trim()
    list.replaceChildren()
    for(const {city} of cities){
      if(!city.includes(key)&&city+'市'!==key)continue
      const button=document.createElement('button')
      button.type='button'
      button.textContent=city
      button.setAttribute('aria-pressed',String(city===chosen))
      button.onclick=()=>{
        chosen=city
        for(const b of list.children)b.setAttribute('aria-pressed',String(b===button))
        $('join').disabled=busy
        $('hint').textContent='已选择'+city
      }
      list.append(button)
    }
    if(!list.childElementCount)list.textContent='还没有收录这座城市'
  }
  query.oninput=()=>{
    chosen=''
    $('join').disabled=true
    $('hint').textContent='请选择一座城市'
    populate()
    list.scrollTop=0
  }
  $('light').onclick=()=>{
    if(lens.showing)return
    populate()
    document.body.style.touchAction='auto'
    modal.style.top="";modal.showModal()
  }
  modal.onclose=()=>{document.body.style.touchAction='none'}
  $('dismiss').onclick=()=>modal.close()
  function collect(ms){
    const old=new Map(lens.beams.filter(b=>b.steady).map(b=>[b.city,b]))
    lens.beams=places.map((p,i)=>old.get(p.city)||{...p,steady:true,
      start:Math.min(ms,showAt+2300)+4300*i/Math.max(places.length,1)})
  }
  async function refresh(){
    const revision=++serial
    try{
      const data=await api('lights')
      if(revision!==serial)return
      ;({events,places,total}=data)
      lens.stories=data.stories??[]
      lastRead=performance.now()
      $('litCount').textContent=total+' 次点灯　·　'+places.length+' 座城市'
      if(lens.showing)collect(lastRead)
    }catch{ /* Leave the last verified snapshot on screen. */ }
  }
  function play(event,ms,own=false){
    seen.set(event.id,ms)
    lens.beams=[{...event,start:ms}]
    note.textContent=own?'你在'+event.city+'点亮了一盏灯':event.wish?
      event.city+'　·　「'+event.wish+'」':'有人在'+event.city+'点亮了一盏灯'
    note.classList.add('visible')
    noteEnd=ms+(event.wish?7200:4500)
    next=ms+8500+Math.random()*3600+27000/Math.sqrt(Math.max(1,total))
  }
  $('sendLight').onsubmit=async e=>{
    e.preventDefault()
    if(!chosen||busy)return
    if([...wish.value].length>42){$('hint').textContent='寄语最多 42 个字';return}
    if([...activity.value].length>42){$('hint').textContent='生活片段最多 42 个字';return}
    busy=true
    $('join').disabled=true
    requestKey??=Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('')
    try{
      const {event}=await api('lights',{city:chosen,key:requestKey,wish:wish.value.trim(),activity:activity.value.trim()})
      requestKey=null
      modal.close()
      wish.value=activity.value=''
      if(!lens.showing)play(event,performance.now(),true)
      refresh()
    }catch(err){
      $('hint').textContent=err.message==='429'?'请过一会儿再点灯':err.message==='400'?'请检查所填文字中的特殊字符':'连接中断，请重试'
    }finally{busy=false;$('join').disabled=!chosen}
  }
  function start(){
    refresh()
    next=performance.now()+5200
    setInterval(()=>{if(!document.hidden)refresh()},20000)
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()})
  }
  function celebrate(ms){
    showAt=ms
    startLat=lens.lat
    lens.showing=true
    $('flight').classList.add('celebrating')
    $('flight').inert=true
    modal.close()
    document.querySelector('dialog[open]')?.close()
    lens.go(1)
    lens.beams=[]
    note.classList.remove('visible')
    collect(ms+2300)
    refresh()
  }
  function tick(ms,live=true){
    if(lens.showing){
      const age=ms-showAt
      const angle=reduced?0:360*ease((age-4300)/16500)
      lens.lat=startLat+(8-startLat)*ease(age/4400)
      lens.lon=wrap(lens.lon+angle-rotation)
      rotation=angle
      lens.revision++
      $('verse').classList.toggle('visible',age>9200&&age<20000)
      $('greeting').classList.toggle('visible',age>14200&&age<20000)
      if(age>=21500){
        lens.showing=false
        $('flight').classList.remove('celebrating')
        $('flight').inert=false
        lens.beams=[]
        next=ms+9000
      }
      return
    }
    if(ms>noteEnd)note.classList.remove('visible')
    if(lens.beams.length&&ms-lens.beams[0].start>=5000)lens.beams=[]
    if(!live||lens.moment||ms<next||document.querySelector('dialog[open]'))return
    for(const [id,time] of seen)if(ms-time>120000)seen.delete(id)
    const pool=events.filter(e=>!seen.has(e.id))
    const nearby=lens.z>1.7?pool.filter(e=>e.city==='成都'):[]
    const candidates=nearby.length?nearby:pool
    if(!candidates.length){next=ms+3000;return}
    play(candidates[Math.floor(Math.random()*candidates.length)],ms)
  }
  return {start,celebrate,tick}
}
