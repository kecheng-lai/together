import {stations} from './stations.mjs?v=camp1'
import {broadcast,islands} from './airtime.mjs?v=radio27'
import {lastMidnight} from './logbook.mjs?v=radio27'
import {START,schedule} from './voyage.mjs?v=camp1'
import {ease,sidereal,wrap} from './camera.mjs'
import {localTime,chooseMoment} from './moments.mjs?v=camp1'
import {tr,english} from './language.mjs?v=camp1'

const $=id=>document.getElementById(id)
const name=p=>english?p.en:p.city
const pair=ps=>ps.map(name).join(' · ')
const clock=seconds=>[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60]
  .map(n=>String(n).padStart(2,'0')).join(':')
function write(id,text){
  const node=$(id)
  if(node.textContent!==text)node.textContent=text
}
export function tour(lens,home){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const score=schedule(stations)
  let interlude,segment,onAir
  let away=false,active=false,key,turn,lastSecond,previous,lights,confirmed=0
  const rail=$('journey')
  for(const group of [...score,islands]){
    const tick=document.createElement('i')
    tick.style.left=(group.at-START)/(lastMidnight-START)*100+'%'
    rail.append(tick)
  }
  function leave(){
    if(lens.guides.cue==='air')lens.guides.close()
    if(!lens.story?.personal)$('chime').hidden=true
    $('coda').hidden=true
    active=lens.touring=false
    lens.station=null
    lens.beams=[]
    lights=key=turn=null
    $('flight').classList.remove('touring')
    lens.revision++
  }
  $('follow').onclick=()=>{
    away=active
    if(active)leave()
  }
  lens.confirmLight=()=>{confirmed=performance.now()+4000;lastSecond=null}
  function tick(n,ms){
    const frame=broadcast(score,n)
    const held=lens.story?.hold||(!active&&lens.story?.busy)
    $('follow').hidden=!frame||held
    if(!frame||held){
      if(active)leave()
      return
    }
    write('follow',away?tr('返回航行','Rejoin'):tr('自由探索','Explore'))
    if(away)return
    const {place,group,next,age,transit,progress,speech,count,focus}=frame
    const fraction=transit?(n-group.at-120000)/(next.at-group.at-300000):0
    if(!active){
      if(!lens.guides.active)lens.guides.close()
      home()
      lens.scope?.stop()
      active=lens.touring=true
      $('flight').classList.add('touring')
      $('echo').classList.remove('visible')
      $('update').hidden=true
      lens.go(1)
      lastSecond=null
    }
    lens.station=transit||focus===islands?null:place
    // Ground-fixed aim expressed in the same inertial frame as manual rotation.
    // Ease only the acquisition. Long interludes drift towards the next shore.
    const u=transit&&!reduced?ease(fraction):0
    const to=next?.places[0]??place
    const lon=place.lon+wrap(to.lon-place.lon)*u
    const lat=place.lat+(to.lat-place.lat)*u
    if(key!==place||Math.abs(n-previous)>8000){
      turn={lon:lens.lon,lat:lens.lat,start:ms}
      key=place
      lastSecond=null
    }
    previous=n
    const k=reduced?1:ease((ms-turn.start)/4200)
    const aim=wrap(lon+sidereal(n))
    if(k<1||Math.abs(wrap(aim-lens.lon))>.009||Math.abs(lat-lens.lat)>.009){
      lens.lon=wrap(turn.lon+wrap(aim-turn.lon)*k)
      lens.lat=turn.lat+(lat-turn.lat)*k
      lens.revision++
    }
    // The score marks midnight independently of the count of visitor lamps.
    // All markers use the existing visibility test and the same size.
    const lit=group
    if(lights!==lit||lens.lastPlaces!==lens.places){
      lights=lit
      lens.lastPlaces=lens.places
      const points=new Map((lens.places??[]).map(p=>[p.city,p]))
      for(const p of lit?.places??[])points.set(p.city,p)
      lens.beams=[...points.values()].map(p=>({...p,steady:true,start:ms-Math.min(n-(lit?.at??n-2200),2200)}))
    }
    const second=Math.floor(n/1000)
    if(second===lastSecond)return
    lastSecond=second
    if(onAir!==speech?.id){
      onAir=speech?.id
      if(speech)lens.guides.say('air',speech.lines)
      else if(lens.guides.cue==='air')lens.guides.close()
    }
    $('chime').hidden=!count
    if(count)write('chime',String(count))
    $('coda').hidden=n<lastMidnight+17000
    if(!$('coda').hidden)write('coda',tr('同行','Together')+'  ·  2026.12.31 — 2027.01.01')
    const iso=new Date(n-12*3600000).toISOString()
    const {date,clock:time}=localTime(place.city,n)??{date:iso.slice(0,10),clock:iso.slice(11,16)}
    write('place',name(place))
    write('local',[(place.local!==name(place)?place.local:''),date,time].filter(Boolean).join('  ·  '))
    write('company',focus!==islands&&focus.places.length>1?pair(focus.places):'')
    const post=lens.stories?.find(p=>p.city===place.city&&p.at<=n&&n-p.at<=86400000)
    const passage=place.chapter?.[english?'en':'zh']
    // Unwritten time-zone waypoints have no invented local narrative.
    let text=passage?passage[Math.floor(Math.abs(age)/10000)%2]:''
    if(!passage){
      const coord=(v,positive,negative)=>Math.abs(v).toFixed(2)+'° '+(v<0?negative:positive)
      text=coord(place.lat,'N','S')+'   '+coord(place.lon,'E','W')
    }
    if(post&&(!passage||age%30000>=20000)){
      const when=localTime(place.city,post.at)
      text=tr('访客投稿','Visitor post')+' · '+when.date+' '+when.clock+'\n'+post.activity
    }
    if(place.city==='成都'&&age>=12000&&age<20000)text=passage[Math.floor((age-12000)/4000)]
    if(age<0&&age>=-30000||focus===islands)text=''
    if(focus===islands)write('place',pair(islands.places))
    if(place.city==='成都'&&age>=0&&age<12000)text=tr('刚才那一秒，我们一起走了三十公里。\n新年快乐。','In that second we travelled thirty kilometres together.\nHappy New Year.')
    if(transit){
      // Between scheduled visits, let the changing hemisphere supply one
      // passing vignette, then leave the sky quiet. Never replay lamp events.
      const minute=Math.floor(n/60000)
      if(segment!==minute||interlude?.lang!==english||interlude?.item?.id&&
         !lens.stories?.some(post=>post.id===interlude.item.id)){
        segment=minute
        interlude={lang:english,item:chooseMoment(n,{lon,lat},lens.stories)}
      }
      const item=interlude.item
      const show=item&&second%60<25
      write('company','')
      write('place',show?(english?item.en:item.city):'')
      write('local',show?[(item.id?tr('访客投稿','Visitor post'):tr('此刻的想象','Imagined')),item.id?item.date:'',item.clock].filter(Boolean).join(' · '):'')
      text=show?item.text:''
    }
    if(ms<confirmed)text=tr('你的灯已亮起。','Your lamp is lit.')
    write('passage',text)
    const upcoming=next
    write('ahead',n>=lastMidnight-30000?'':tr('下一次零点','Next midnight')+'  ·  '+pair(upcoming.places)+'  '+clock(Math.ceil((upcoming.at-n)/1000)))
    write('elapsed',clock(Math.max(0,Math.min(93600,Math.floor((n-START)/1000))))+'  /  26:00:00')
    rail.style.setProperty('--progress',progress*100+'%')
    rail.setAttribute('aria-valuenow',Math.floor(progress*93600))
  }
  return {tick,refresh(){lastSecond=null},get following(){return !away},join(){away=false},exit(){away=true;if(active)leave()}}
}
