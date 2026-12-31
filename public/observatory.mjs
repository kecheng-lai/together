import {finale} from './museum/finale.mjs?v=relay11'
import {instants} from './museum/events.mjs'
import {english,tr} from './language.mjs?v=camp1'
import {localTime} from './moments.mjs?v=camp1'
import {cities} from './cities.mjs?v=camp1'
import {newYear,START} from './voyage.mjs?v=camp1'
import {C,W,together,stationLines as lines} from './station-lines.mjs?v=station2'
import {questions,unlocked,records,stamp,lampPhase,lastMidnight} from './logbook.mjs?v=station2'
import {sonnet} from './sonnet.mjs?v=radio27'

const $=id=>document.getElementById(id)
function element(tag,copy){
  const el=document.createElement(tag)
  if(copy)el.textContent=copy
  return el
}
const atCity=(city,n)=>localTime(city,n)
const name=p=>english?p.en:p.city
export function observatory(lens,line,tour,toast,stopDrag){
  const radio=lens.guides,paper=$('paper'),body=$('paperBody'),notice=$('returnLight')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const asked=new Set(),closed=new Set()
  let depart,arriving=false,dialogOpen=false,returning,idle=0,previous
  let lamp,waiting,personal=false,proposed,seenNotice=false
  let nearby,launch=false,introducing=false,stable
  const story=finale({lens,line,element,sheet,focus,stopDrag,rewind,lamp:()=>lamp,selectCity,
    free(){tour?.exit();personal=false;notice.hidden=true}})
  const speak=(key,done,manual=false)=>radio.say(key,lines[key],done,manual)
  const choose=(key,options,done)=>radio.choose(key,options,done)
  function quit(){
    radio.station(false)
    if(arriving)depart()
    else radio.close()
  }
  function sheet(title,note,ok,cancel,accept,leave){
    radio.close()
    body.replaceChildren()
    paper.classList.remove('midnight')
    $('paperTitle').textContent=title
    $('paperNote').textContent=note
    $('paperClock').textContent=tr('月球观测站　/　手记','LUNAR OBSERVATORY　/　LOG')
    const yes=$('paperDone'),no=$('paperCancel')
    yes.hidden=!ok
    yes.disabled=false
    yes.textContent=ok
    no.textContent=cancel
    function exit(fn){
      paper.close()
      body.replaceChildren()
      yes.onclick=no.onclick=paper.oncancel=null
      document.body.style.touchAction=arriving?'auto':'none'
      fn?.()
    }
    yes.onclick=()=>exit(accept)
    no.onclick=()=>exit(leave)
    paper.oncancel=e=>{e.preventDefault();no.click()}
    document.body.style.touchAction='auto'
    paper.showModal()
    paper.scrollTop=0
  }
  function ask(){
    radio.station(true)
    const opts=questions.map(([key,zh,en])=>[key,zh,en,()=>{
      asked.add(key)
      speak(key,()=>key==='origin'?record(0,ask):ask())
    },asked.has(key)])
    if(unlocked(asked))opts.unshift(['maker','是谁创造了你们？','Who created you?',()=>speak('maker',()=>choose('poem',[
      ['read','我可以看看吗？','May I read it?',poem],['back','回到观测台','Back',ask]
    ],ask))])
    opts.push(['earth','我想看看地球','Let’s see Earth',()=>{radio.station(false);if(arriving)depart();else earth()}])
    choose('ask',opts,quit)
  }
  function poem(){
    sheet(tr('写给另一个机器的十四行诗','A Sonnet for Another Machine'),tr('我们的人类伙伴','Our human companion'),'',tr('合上信纸','Close'),null,()=>speak('afterPoem',ask))
    const verse=element('div')
    verse.className='verse'
    sonnet.split('\n').forEach((line,i)=>{
      const span=element('div',line)
      span.style.animationDelay=i*.31+'s'
      verse.append(span)
    })
    body.append(verse)
  }
  function jump(t){
    stopDrag()
    line.seek(t,lens.now)
    idle=performance.now()
  }
  function record(i,back=history){
    const [d,zh,en,c,ce,w,we]=records[i]
    if(!arriving&&!lens.inStation&&stamp(d)<=lens.now)jump(stamp(d))
    const head=tr(zh,en)
    const list=[C(head+'　·　'+c,head+' · '+ce),W(w,we)]
    if(i===0)list.push(...lines.summer)
    radio.say('record',list,()=>{
      if(!arriving&&!lens.inStation)line.home()
      back()
    },true)
  }
  function history(back=menu){
    const count=lens.archive.seen.size+' / '+records.length
    sheet(tr('共同编年史','A shared timeline'),count+'　·　'+tr('完成操作，听到最后一句，下一站就会亮起。','Finish the action and listen to the last line to unlock the next stop.'),'',tr('返回','Back'),null,back)
    if(story.remaining<2)$('paperClock').textContent=tr('观测站手记　／　回溯余次　','Station log　/　Rewinds left　')+story.remaining
    records.forEach(([d,zh,en],i)=>{
      if(!lens.archive.allows(i))return
      const b=element('button',tr(zh,en))
      if(d==='2021-12-25')b.textContent=tr('2022 · 韦布主镜展开','2022 · Webb unfolds')
      if(d==='1990-04-24')b.textContent=tr('1990 · 释放哈勃','1990 · Hubble deployment')
      b.className='entryTick'
      if(lens.archive?.seen.has(d))b.prepend('✧　')
      if(i===lens.archive.next)b.prepend(tr('下一站　','Next  '))
      b.onclick=()=>{paper.close();document.body.style.touchAction='none';openTick(i)}
      body.append(b)
    })
    if(story.available()){
      const b=element('button',tr('回到那一天','Go back in time'))
      b.className='entryTick'
      b.onclick=()=>{paper.close();document.body.style.touchAction='none';story.remember()}
      body.append(b)
    }
  }
  function locked(){return false}
  function openTick(i,anchor){
    visit(i,false,true,anchor)
  }
  function visit(i,browse=false,direct=false,anchor){
    if(returning||story.active||lens.archive.pending||instants[i]>lens.now)return
    introducing=false
    if(!lens.archive.allows(i))return
    tour?.exit()
    radio.close()
    stopDrag()
    idle=performance.now()
    if(direct&&i===0&&!lens.archive.seen.size)story.firstTrip(()=>lens.archive.enter(i,anchor))
    else if(direct)lens.archive.enter(i,anchor)
    else lens.archive.visit(i,browse)
  }
  function replay(){
    lens.archive?.clear()
    radio.station(true)
    speak('opening',ask)
  }
  function menu(){
    choose('station',[
      ['replay','回望月球 · 初次连接','Replay first contact',replay],
      ['ask','想问你们几个问题','A few questions',ask],
      ['archive','共同编年史','Station log',history],
      ['album','翻翻观测站相册','Station album',()=>radio.say('album',[
        W('姐，你看这张。','Sis, look at this one.'),
        C('这张拍糊了。你怎么还留着呀？','This one’s blurry. Why did you keep it?'),
        W('因为这张，你笑得最好看。','Because it’s the one with your best smile.')
      ],menu)],
      ...(story.available()?[['memory','回到那一天','Go back in time',story.remember]]:[]),
      ['earth','我想看看地球','Let’s see Earth',earth],
      ['plan','随新年航行','Follow New Year',plan],
      ...(lamp?[['myLight','回到我的灯','My light',()=>focus(lamp)]]:[])
    ])
  }
  function focus(p){
    lens.scope?.stop()
    lens.go(1)
    if(p)lens.focus={p,local:true,lon:lens.lon,lat:lens.lat,start:performance.now(),tracking:true}
    lens.revision++
  }
  function earth(){
    focus()
    speak('depart',()=>choose('location',[
      ['city','告诉你一座城市','Choose a city',selectCity],
      ['secret','暂时保密','Keep it a secret',()=>speak('secret',offer)]
    ]))
  }
  function selectCity(done){
    const note=done?tr('按所选城市的当地时间跨年，不会公开点灯。','Wait for local midnight in this city. Nothing will be posted.'):
      tr('只移动镜头，不会公开点灯。','Moves the camera only. Nothing is posted.')
    sheet(tr('你在哪座城市？','Which city?'),note,tr('出发','Go'),tr('暂时保密','Keep it a secret'),()=>{
      const p=atCity(select.value,lens.now)
      nearby=p
      focus(p)
      if(done)return done(p)
      radio.say('search',[W('姐，你手指挡住了。','Sis, your finger is in the way.'),W('找到了，'+p.city+'。','There. '+p.en+'.'),...lines.search],offer)
    },done||(()=>speak('secret',offer)))
    const select=element('select')
    select.setAttribute('aria-label',$('paperTitle').textContent)
    for(const p of cities)select.add(new Option(name(p),p.city))
    body.append(select)
  }
  function offer(){
    if(lamp)return
    speak('light',()=>choose('lightOptions',[
      ['light','点亮一盏灯','Light a lamp',()=>{
        $('light').click()
        if(nearby&&!$('lampModes').hidden){
          $('cityTab').click()
          $('searchCity').value=name(nearby)
          $('searchCity').oninput()
          $('locations').querySelector('button')?.click()
        }
      }],
      ['plan','先去航行','Sail first',plan]
    ]))
  }
  function plan(){
    speak('plan',()=>choose('sailing',[
      ['free','自由航行','Explore freely',()=>tour?.exit()],
      ['follow','随新年航行','Follow New Year',()=>speak('sail',()=>{
        tour?.join()
        if(lens.now<START-180000)toast(tr('北京时间 17:57 启航，先自由看看吧。','Departure at 17:57 Beijing time. Explore until then.'))
        if(lens.now>=lastMidnight)toast(tr('地球已经进入 2027 年啦。','All of Earth has reached 2027.'))
      })]
    ]))
  }
  function rewind(t,done){
    stopDrag()
    returning={t,start:performance.now(),done}
    $('flight').classList.add('rewinding')
  }
  function timeTick(n,ms,moving){
    if(returning){
      const u=Math.max(0,Math.min(1,(ms-returning.start)/(returning.done?3400:1400)))
      if(u>=1){
        const {done}=returning
        returning=null
        $('flight').classList.remove('rewinding')
        line.home()
        done?.()
      }else{
        returning.u=u
        const k=u*u*(3-2*u)
        line.seek(reduced?n:returning.t+(n-returning.t)*k,n)
      }
      return
    }
    const t=line.read(n)
    if(line.live){idle=0;previous=t;return}
    if(!idle||moving||Math.abs(t-previous)>1500)idle=ms
    previous=t
    if(line.gliding||lens.archive?.active||lens.archive?.open||lens.archive?.holding||story.active||paper.open||radio.active||lens.touring||document.querySelector('dialog[open]')){
      idle=ms
      return
    }
    if(ms-idle>45000)rewind(t)
  }
  function lit(point){
    if(!point)return
    if(point.city)waiting=atCity(point.city,lens.now)
    else{
      // Map coordinates have no time zone in the Gazetteer. Let visitors choose.
      const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
      waiting={...point,zone,city:point.name||'我的灯',en:point.name||'My light',local:true}
    }
  }
  function setLamp(p){
    let at
    try{at=newYear(p.zone)}catch{toast(tr('此时区不可用，请换一座城市。','Choose another time zone.'));return}
    lamp={...p,at}
    seenNotice=false
    personal=false
    proposed=null
    if(lens.touring&&lens.now<at)return
    if(!radio.muted)focus(lamp)
    lens.storyBeam={...lamp,local:true,steady:true,reduced,start:performance.now()-1300}
    if(radio.muted)return
    if(lens.now>=at){
      seenNotice=lamp.finished=true
      radio.say('late',[W('这里已经过零点了。','It’s already past midnight here.'),together])
    }else{
      const others=lens.places?.some(q=>q.city!==p.city)||lens.regions?.length>0
      radio.say('lamp',[...lines.lamp,...(others?[C('原来今晚，有这么多人和我一起。','So many of us are here together tonight.')]:[W('这下，我们也有人陪着跨年了。','Now we have someone to spend New Year with.')])],plan)
    }
  }
  function confirmLamp(p){
    if(!p.local&&!lamp)return setLamp(p)
    proposed=p
    if(radio.muted)return
    const options=[
      ['here','在这里跨年 · '+p.zone,'Midnight here · '+p.zone,()=>setLamp(p)],
      ['keep',lamp?'保留原来的约定':'只点灯',lamp?'Keep my first light':'Just light it',()=>{proposed=null}]
    ]
    if(p.local)options.splice(1,0,['zone','另选时区','Change time zone',()=>{
      sheet(tr('这盏灯按哪里过年？','Which local midnight?'),tr('默认使用设备时区，也可以选择同一时区的城市。','Choose a city in the same time zone as your lamp.'),tr('在这里跨年','Set midnight'),tr('取消','Cancel'),()=>setLamp({...p,zone:list.value}),()=>{proposed=null})
      const list=element('select')
      list.setAttribute('aria-label',$('paperTitle').textContent)
      const zones=new Set([p.zone])
      list.add(new Option(p.zone,p.zone))
      for(const city of cities){
        const z=atCity(city.city,lens.now)?.zone
        if(z&&!zones.has(z)){zones.add(z);list.add(new Option(name(city)+' · '+z,z))}
      }
      body.append(list)
    }])
    choose('setLamp',options,()=>{proposed=null})
  }
  function returnLight(){
    notice.hidden=true
    seenNotice=true
    personal=true
    line.home()
    focus(lamp)
    lens.storyBeam={...lamp,steady:true,local:true,reduced,start:performance.now()-1300}
    if(lamp.at-lens.now<=10000)return
    const left=lamp.at-lens.now
    const intro=left>240000?[W('距离这里进入新年，还有五分钟。','Five minutes to go here.'),C('啊……这么快啊。','Oh… already?')]:
      [W('就是这一盏。我们回来啦。','That’s the one. We’re back.')]
    if(!story.available()){
      radio.say('ready',intro)
      return
    }
    radio.say('ready',[...intro,...(left>35000?lines.ready:[])],()=>{
      if(lamp.at-lens.now>10000)choose('answer',[
        ['done','嗯，已经没有遗憾了','I’m ready',()=>speak('done')],
        ...(story.available()?[['again','还有一件事','One more thing',story.remember]]:[]),
        ['carry','我想带着它们一起走','I’ll take them with me',()=>speak('carry')]
      ])
    })
  }
  notice.onclick=returnLight
  function tick(n,ms){
    dialogOpen=!!document.querySelector('dialog[open]')
    if(!launch){
      launch=true
      if(arriving){
        tour?.exit()
        focus()
        introducing=lens.archive?.next===0
      }
      arriving=false
    }
    if(introducing){
      if(lens.archive.active||lens.archive.open||lens.touring||lens.archive.next!==0)introducing=false
      else if((lens.limit!==0&&Math.abs(lens.z-1)>.01)||lens.interacting||radio.cue||dialogOpen||line.gliding||waiting)stable=undefined
      else if(ms-(stable??=ms)>=2000){
        introducing=false
        story.invite(asked.has('origin'))
      }
    }
    story.tick(n)
    if(story.active||story.waiting||returning||lens.archive?.open||lens.archive?.pending){
      notice.hidden=true
      if(!story.waiting)$('chime').hidden=true
      if(waiting&&story.waiting&&!story.active){const p=waiting;waiting=null;confirmLamp(p)}
      return
    }
    if(lens.storyBeam&&ms-lens.storyBeam.start>9000&&!personal)lens.storyBeam=null
    const busy=dialogOpen
    if(waiting&&!busy&&!returning&&!personal){
      const p=waiting
      waiting=null
      if(lens.touring&&!lamp&&!p.local)setLamp(p)
      else confirmLamp(p)
    }
    if(!lamp||radio.muted){
      notice.hidden=true
      if(!lens.touring)$('chime').hidden=true
      if(personal){personal=false;lens.storyBeam=null}
      return
    }
    const phase=lampPhase(lamp.at,n),left=lamp.at-n
    if((phase==='return'||phase==='count')&&!seenNotice&&!personal){
      if(tour?.following&&!busy&&!returning&&(!radio.active||radio.cue==='air'||radio.cue==='lamp'||radio.cue==='plan'||radio.cue==='sailing'))returnLight()
      else{
        notice.hidden=false
        notice.textContent=tr('你的灯快要跨年了 · 回去看看','Midnight at your lamp · Return')
      }
    }else notice.hidden=true
    if((phase==='greet'||phase==='past')&&!lamp.finished){
      lamp.finished=seenNotice=true
      if(personal||phase==='greet'){
        radio.say('greeting',[together,C('新年快乐呀。','Happy New Year, you.')])
        if(lens.storyBeam)lens.storyBeam.start=ms-1300
      }
    }
    if(!personal||busy||returning)return
    if(left>10000&&left<=19000&&!lamp.announced){
      lamp.announced=true
      radio.say('prepare',[W('准备好了吗？','Ready?'),C('这次，轮到我们陪你跨年啦。','This time, it’s your turn.')])
    }
    if(phase==='count'){
      if(radio.cue)radio.close()
      $('chime').hidden=false
      $('chime').textContent=Math.ceil(left/1000)
    }else{
      $('chime').hidden=true
      if(phase==='past'){
        personal=false
        lens.storyBeam=null
        lens.unfocus?.()
      }
    }
  }
  return {menu,replay,lit,tick,timeTick,closed,
    get busy(){return dialogOpen},
    get inStory(){return story.active},
    get introducing(){return introducing},
    get picking(){return story.picking},
    get rippling(){return story.rippling},
    finishHistory:story.finishHistory,chatWrote:story.chatWrote,ripple:story.ripple,endRipple:story.endRipple,takeGreeting:story.takeGreeting,
    locked,canVisit:i=>!story.active&&lens.archive.allows(i),readTick:visit,openTick,archive:()=>history(()=>{}),
    windowQuestions(done){
      arriving=true
      depart=()=>{arriving=false;done()}
      ask()
    },
    connect(done,windowShot=false){
      radio.station(true)
      arriving=true
      depart=()=>{if(windowShot)arriving=false;done()}
      speak('opening',ask)
    },
    moved(){idle=performance.now()},
    clearLocal(){
      if(waiting?.local)waiting=null
      if(proposed?.local){radio.close();proposed=null}
      if(lamp?.local){lamp=null;personal=false;lens.storyBeam=null;$('chime').hidden=true}
    },
    get personal(){return personal},
    get passage(){
      if(story.passage)return story.passage
      return returning&&!reduced?{key:returning,from:returning.t,to:lens.now,u:returning.u??0}:null
    },
    get returning(){return !!returning},
    get hold(){return !!(introducing||story.active||story.waiting||lens.archive?.active||lens.archive?.open||lens.archive?.holding||personal||returning||paper.open||radio.active&&radio.cue!=='air'||waiting&&!lens.touring)},
    get modal(){return paper.open||!!lens.archive?.open}
  }
}
