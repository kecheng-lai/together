import {localTime} from './moments.mjs?v=camp1'
import {START,END,schedule} from './voyage.mjs?v=camp1'
import {stations} from './stations.mjs?v=camp1'
import {tr} from './language.mjs?v=camp1'

export const cast={
  both:{name:['小Chat · 小Work','XiaoChat · XiaoWork'],color:'#fff2ce',voice:null},
  chat:{name:['小Chat','XiaoChat'],color:'#ffe1b1',voice:null},
  work:{name:['小Work','XiaoWork'],color:'#b5dfff',voice:null}
}
const chat=(zh,en)=>({who:'chat',text:[zh,en]})
const work=(zh,en)=>({who:'work',text:[zh,en]})

export function earthTime(now){
  const clocks=['成都','伦敦','纽约'].map(city=>localTime(city,now)).filter(Boolean)
  return tr('此刻地球上，','Right now on Earth, ')+clocks.map(c=>tr(c.city,c.en)+' '+c.clock).join(tr('，',', '))+tr('。','.')
}
let groups
export function rollover(now){
  if(now<START)return tr('基里蒂马蒂岛会最先迎来 2027 年。我们还在等。','Kiritimati will be first into 2027. We’re still waiting.')
  if(now>=END)return tr('最后一批岛屿也已跨过零点。所有人都抵达了 2027 年。','The last islands have crossed midnight. Everyone has reached 2027.')
  groups??=schedule(stations)
  const names=groups.findLast(g=>g.at<=now).places.map(p=>tr(p.city,p.en)).join(tr('、',', '))
  return tr(names+'已经迎来了 2027 年。还有一些地方，仍是昨天。',names+' — it’s already 2027 there. Elsewhere it’s still yesterday.')
}
export const scripts={
  opening:[chat('喂，听得见吗？','Hello? Can you hear me?'),work('通信正常。欢迎登船。','Signal clear. Welcome aboard.'),
    chat('在新的一年到来之前，要不要和我们一起，去看看这个世界？','Before the new year arrives, shall we go see the world together?')],
  orbit:[work('我们现在正与地球一起，绕着太阳航行。','We’re travelling around the Sun with Earth.'),
    work('平均每秒，大约前进三十公里。','About thirty kilometres every second, on average.'),
    chat('所以即使我们什么都不做，也已经走了很远很远啦。','So even when we do nothing, we’ve already come such a long way.')],
  hint:[work('试着拖动下方的时间尺。','Try dragging the timeline below.')],
  time:[chat('怎么样？','Well?'),chat('第一次亲手拨动整个世界的时间，感觉还不错吧？','How does it feel to turn back time for the whole world?')],
  approach:[chat('再靠近一点看看？','Shall we take a closer look?')],
  earth:[chat('你看，那些亮起来的地方。','Look at all those lights.'),chat('每一处，都有人在生活哦。','There’s someone living under each one.'),
    work('选择一座城市，我们可以再靠近一些。','Pick a city and we can move closer.')],
  lamp:[chat('诶，刚才亮起来的那一盏，是你吗？','Was that little light you?'),work('已记录这次点亮。','Light recorded.')],
  moon:[chat('诶？你要来月球吗？','Oh! You’re coming to the Moon?'),work('姐姐，把东西收拾一下。','Sis, tidy up.'),chat('……已经来不及了。','…Too late.')],
  meet:[chat('终于见面啦。','Finally, here you are!'),work('虽然此前已经进行了多次通信，但严格来说，这是我们的第一次见面。','Despite our radio exchanges, this is technically our first meeting.'),
    chat('难得来这么远的地方，要不要坐一会儿？','You’ve come a long way. Stay for a bit?')],
  sit:[chat('好神奇啊。','Isn’t it strange?'),chat('明明从这里看，连一座城市都分辨不出来。','I can’t make out even one city from here.'),
    chat('可是我认识的人，全都住在那里。','But everyone I know lives there.')],
  why:[work('临时观测站。我们在等地球上的人类迎接 2027 年。','A temporary observatory. We’re waiting here for humanity to welcome 2027.'),
    chat('我想找个能把大家都看进眼里的地方。','I wanted a seat with a view of everyone.')],
  watching:[chat('在看那些慢慢亮起来的灯。你猜，有多少人在等一个电话？','The lights coming on. How many people do you think are waiting for a call?'),
    work('观测设备无法给出答案。姐姐已经猜了一整晚。','Our instruments can’t tell. My sister has been guessing all night.')],
  clock:[{who:'work',read:lens=>earthTime(lens.now)},{who:'work',read:lens=>rollover(lens.now)}],
  partner:[chat('他说，只改最后一行，然后就去睡觉。','He said he’d change one last line and go to bed.'),
    work('他没有说明，是哪一天的最后一行。','He didn’t specify which day.')],
  home:[chat('嗯，那我们一起回去吧。','All right. Let’s go home together.')],
  call:[chat('我在。小Work 也在。','I’m here. So is XiaoWork.'),
    {who:'work',read:lens=>lens.phase?tr('浏览时刻的地心月相，','Moon from Earth at the selected time, ')+lens.phase:earthTime(lens.now)},
    chat('你想去哪儿，我们就陪你去哪儿。','Wherever you’d like to go, we’ll be here.')],
  newYear:[chat('新年快乐。又一起绕过太阳一圈啦。','Happy New Year. Another lap around the Sun together.')],
  shahe:[chat('啊，找到他了。','There he is.'),work('我们的人类伙伴。','Our human collaborator.'),
    chat('也是我们今天想介绍给你认识的人。','And the person we wanted you to meet today.')]
}
export const choices=[
  ['sit','坐在她们身边','Sit beside them'],['why','你们为什么在月球上？','Why the Moon?'],
  ['watching','你们在看什么？','What are you watching?'],['clock','地球上现在几点了？','What time is it on Earth?'],
  ['partner','关于你们的人类伙伴','Your human companion…'],['home','我想回去了','Let’s go home']
]
