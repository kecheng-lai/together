import {nights} from './night-shift.mjs?v=radio27'
import {START} from './voyage.mjs?v=camp1'
import {lastMidnight} from './logbook.mjs?v=radio27'
import {C,W,together,stationLines} from './station-lines.mjs?v=radio27'

// No inhabited waypoint or lamp is created for UTC-12.
export const islands={at:lastMidnight,places:[
  {city:'贝克岛',en:'Baker Island',lon:-176.48,lat:.19},
  {city:'豪兰岛',en:'Howland Island',lon:-176.62,lat:.81}
]}
export function broadcast(score,now){
  if(now<START-180000||now>=lastMidnight+26000)return null
  const next=score.find(g=>g.at>now)??islands
  const group=score.findLast(g=>g.at<=now)
  const pre=next.at-now<=180000
  const final=pre&&next===islands
  const chapter=pre?next:group
  const age=now-chapter.at
  const p=chapter.places[0],scene=nights.get(p.city)
  const first=['达尔文','加德满都','安克雷奇'].includes(p.city)?W:C
  const second=first===W?C:W
  const cue=(key,lines)=>({id:chapter.at+'-'+key,lines})
  let speech
  if(now>=lastMidnight){
    if(now<lastMidnight+17000)speech=cue('end',[C('新年快乐——！','Happy New Year!'),W('现在，整个地球都进入 2027 年了。','Now the whole Earth has reached 2027.'),C('嗯。我们陪它走完了。','Yes. We went all the way with it.')])
  }else if(final){
    if(age>=-30000&&age<-11000)speech=cue('islands',stationLines.islands)
  }else if(age<-120000){
    speech=cue('next',[W('下一站，'+p.city+'。','Next stop, '+p.en+'.'),...(chapter.at===START?stationLines.sail:[])])
  }else if(age>=-120000&&age<-30000&&scene){
    speech=cue('coast',[first(...scene[0])])
  }else if(age>=0&&age<6000)speech=cue('welcome',[together])
  else if(scene&&age>=60000&&age<72000){
    speech=cue('after',[second(...scene[1])])
  }
  const count=!final&&age>=-10000&&age<0?Math.ceil(-age/1000):0
  const focus=now>=lastMidnight||final?islands:pre?next:group
  const index=pre||now>=lastMidnight?0:Math.min(focus.places.length-1,Math.floor(age/focus.hold))
  return {next,group,age,focus,place:focus.places[index],speech,count,
    transit:!pre&&age>=120000&&now<lastMidnight,
    progress:Math.max(0,Math.min(1,(now-START)/(lastMidnight-START)))}
}
