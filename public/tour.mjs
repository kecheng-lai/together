import {stations} from './stations.mjs?v=camp1'
import {START,END,position,schedule} from './voyage.mjs?v=camp1'
import {ease,sidereal,wrap} from './camera.mjs'
import {localTime,chooseMoment} from './moments.mjs?v=camp1'
import {tr,english} from './language.mjs?v=camp1'

const $=id=>document.getElementById(id)
const opening=[
  ['过去的一年里，\n我们在这颗星球上，各自生活。','Over the past year, each of us has lived\nour own life on this planet.'],
  ['而接下来的二十五个小时，\n我们将一起迎接新年的到来。','For the next twenty-five hours,\nwe’ll welcome the new year together.'],
  ['请随我们航行。','Come sail with us.']
]
const closing=[
  ['有人刚刚醒来。\n有人正在工作。','Someone has just woken up.\nSomeone is at work.'],
  ['有人在拥抱自己的爱人。\n有人独自度过了这个夜晚。','Someone is holding a loved one.\nSomeone spent the night alone.'],
  ['从太平洋深处的第一座小岛，\n到最后一片有人居住的陆地。','From the first small island in the Pacific\nto the last inhabited shore.'],
  ['我们用了二十五个小时。','It took us twenty-five hours.'],
  ['终于，所有人都抵达了2027年。','At last, we have all arrived in 2027.'],
  ['新年快乐，同行的人。','Happy New Year, fellow travellers.']
]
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
  let interlude,segment
  let away=false,active=false,key,turn,lastSecond,previous,lights,confirmed=0
  const rail=$('journey')
  for(const group of score){
    const tick=document.createElement('i')
    tick.style.left=(group.at-START)/(END-START)*100+'%'
    rail.append(tick)
  }
  function leave(){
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
    const frame=position(score,n)
    $('follow').hidden=!frame
    if(!frame){
      const ended=active&&n>=END
      if(active)leave()
      if(ended){
        const final=score.at(-1).places
        lens.beams=final.map(p=>({...p,start:ms}))
        $('coda').hidden=false
      }
      if(!$('coda').hidden){
        const line=closing[Math.floor((n-END)/5500)]
        if(line)write('coda',tr(...line))
        else $('coda').hidden=true
      }
      away=false
      return
    }
    write('follow',away?tr('返回航行','Rejoin'):tr('自由探索','Explore'))
    if(away)return
    const {place,group,next,age,transit,fraction,progress}=frame
    if(!active){
      home()
      lens.scope?.stop()
      active=lens.touring=true
      $('flight').classList.add('touring')
      $('echo').classList.remove('visible')
      $('update').hidden=true
      lens.go(1)
      lastSecond=null
    }
    lens.station=transit?null:place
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
    const lit=group.at<=n?group:score.at(-2)
    if(lights!==lit||lens.lastPlaces!==lens.places){
      lights=lit
      lens.lastPlaces=lens.places
      const points=new Map((lens.places??[]).map(p=>[p.city,p]))
      for(const p of lit.places)points.set(p.city,p)
      lens.beams=[...points.values()].map(p=>({...p,steady:true,start:ms-Math.min(n-lit.at,2200)}))
    }
    const second=Math.floor(n/1000)
    if(second===lastSecond)return
    lastSecond=second
    const {date,clock:time}=localTime(place.city,n)
    write('place',name(place))
    write('local',[(place.local!==name(place)?place.local:''),date,time].filter(Boolean).join('  ·  '))
    write('company',group.places.length>1?pair(group.places):'')
    const post=lens.stories?.find(p=>p.city===place.city&&p.at<=n&&n-p.at<=86400000)
    const passage=place.chapter?.[english?'en':'zh']
    // Unwritten time-zone waypoints have no invented local narrative.
    let text=passage?passage[Math.floor(age/10000)%2]:''
    if(!passage){
      const coord=(v,positive,negative)=>Math.abs(v).toFixed(2)+'° '+(v<0?negative:positive)
      text=coord(place.lat,'N','S')+'   '+coord(place.lon,'E','W')
    }
    if(post&&(!passage||age%30000>=20000)){
      const when=localTime(place.city,post.at)
      text=tr('访客投稿','Visitor post')+' · '+when.date+' '+when.clock+'\n'+post.activity
    }
    if(place.city==='成都'&&age>=12000&&age<20000)text=passage[Math.floor((age-12000)/4000)]
    if(n<START+18000)text=tr(...opening[Math.floor((n-START)/6000)])
    if(place.city==='成都'&&age<12000)text=tr('刚才那一秒，我们一起走了三十公里。\n新年快乐。','In that second we travelled thirty kilometres together.\nHappy New Year.')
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
    const upcoming=group.at>n?group:next
    write('ahead',tr('下一次零点','Next midnight')+'  ·  '+pair(upcoming.places)+'  '+clock(Math.ceil((upcoming.at-n)/1000)))
    write('elapsed',clock(Math.floor((n-START)/1000))+'  /  25:00:00')
    rail.style.setProperty('--progress',progress*100+'%')
    rail.setAttribute('aria-valuenow',Math.floor(progress*90000))
  }
  return {tick,refresh(){lastSecond=null},exit(){if(active){away=true;leave()}}}
}
