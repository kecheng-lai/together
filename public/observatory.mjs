import {instants, fourth} from './museum/events.mjs'
import {english,tr} from './language.mjs?v=camp1'
import {localTime} from './moments.mjs?v=camp1'
import {cities} from './cities.mjs?v=camp1'
import {newYear,START} from './voyage.mjs?v=camp1'
import {C,W,together,stationLines as lines} from './station-lines.mjs?v=station2'
import {questions,unlocked,records,memories,day,date,stamp,nextOpen,lampPhase,lastMidnight} from './logbook.mjs?v=station2'
import {sonnet} from './sonnet.mjs?v=radio27'

const $=id=>document.getElementById(id)
function element(tag,copy){
  const el=document.createElement(tag)
  if(copy)el.textContent=copy
  return el
}
const atCity=(city,n)=>localTime(city,n)
const name=p=>english?p.en:p.city
const actionDays=instants.map(t=>date(t))
const fourthDay=date(fourth)
const sessionKey='together.story.days.1'
export function observatory(lens,line,tour,toast,stopDrag){
  const radio=lens.guides,paper=$('paper'),body=$('paperBody'),notice=$('returnLight')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const asked=new Set(),closed=new Set()
  try{
    for(const d of JSON.parse(sessionStorage.getItem(sessionKey)||'[]'))
      if(typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d))closed.add(d)
  }catch{}
  let depart,arriving=false,dialogOpen=false,returning,writing=false,idle=0,invited=false,previous,firstMove
  let lamp,waiting,personal=false,savedWish=false,proposed,seenNotice=false
  let lastPage=''
  let lastClosed='',nearby,launch=false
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
    if(closed.has(d)){toast(tr('那一天呀……我们已经去过了。','We’ve already been to that day.'));return back()}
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
    sheet(tr('共同编年史','A shared timeline'),tr('按年代依次点开现场。已看过的可以回看，完成动作会点亮星星。','Open each scene in order. Revisit earlier scenes and earn stars by completing their actions.'),'',tr('返回','Back'),null,back)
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
    if(lens.now<lens.target&&lens.archive.next>=0)return
    const next=element('button',tr('2027 · 留给你的一页','2027 · Your page'))
    next.className='entryTick'
    next.disabled=lens.now<lens.target
    next.onclick=()=>{
      paper.close()
      sheet('2027.01.01',tr('月球观测站　·　写下你想记住的事。文字仅在本页保留，刷新即消失。','Lunar station · What will you remember? This note disappears on reload.'),tr('合上编年史','Close the book'),tr('返回','Back'),()=>{
        lastPage=pad.value
        pad.value=''
        line.home()
      },()=>history(back))
      const pad=element('textarea')
      pad.maxLength=2000
      pad.autocomplete='off'
      pad.value=lastPage
      pad.placeholder=tr('这一刻，我……','In this moment, I…')
      pad.setAttribute('aria-label',pad.placeholder)
      body.append(pad)
      pad.focus()
    }
    body.append(next)
  }
  function locked(i){
    return closed.has(records[i][0])||closed.has(actionDays[i])||
      (records[i][0]==='2016-03-15'&&closed.has(fourthDay))
  }
  function openTick(i,anchor){
    visit(i,false,true,anchor)
  }
  function visit(i,browse=false,direct=false,anchor){
    if(returning||instants[i]>lens.now)return
    if(locked(i))return toast(tr('那一天已经合上了。','That day is closed.'))
    if(!lens.archive.allows(i))return
    tour?.exit()
    radio.close()
    stopDrag()
    idle=performance.now()
    if(direct)lens.archive.enter(i,anchor)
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
      ['memory','回到那一天','Go back in time',remember],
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
  function selectCity(){
    sheet(tr('你在哪座城市？','Which city?'),tr('只移动镜头，不会公开点灯。','Moves the camera only. Nothing is posted.'),tr('出发','Go'),tr('暂时保密','Keep it a secret'),()=>{
      const p=atCity(select.value,lens.now)
      nearby=p
      focus(p)
      radio.say('search',[W('姐，你手指挡住了。','Sis, your finger is in the way.'),W('找到了，'+p.city+'。','There. '+p.en+'.'),...lines.search],offer)
    },()=>speak('secret',offer))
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
  function remember(){
    choose('memory',[...memories.map(([zh,en],i)=>['page'+i,zh,en,()=>pickDay(i)]),
      ['future','没有啦，我想看看未来','I’m ready to move on',()=>{line.home();afterPage()}]],afterPage)
  }
  function pickDay(i){
    const row=memories[i]
    sheet(tr(row[2],row[3]),'',tr('回到那一天','Take me there'),tr('收起','Close'),()=>{
      const t=stamp(input.value)
      jump(t)
      compose(row,t,who.value)
    },afterPage)
    const who=element('input'),input=element('input')
    who.placeholder=tr('写给谁？（可留空）','To (optional)')
    who.maxLength=40
    who.autocomplete='off'
    who.setAttribute('aria-label',who.placeholder)
    input.type='date'
    input.setAttribute('aria-label',tr('选择过去的日期','Choose a day'))
    input.min=date(line.min)
    input.max=date(stamp(date(lens.now))-day)
    input.value=line.live?input.max:date(Math.min(stamp(input.max),line.read(lens.now)))
    if(i===1||i===2)body.append(who)
    body.append(input)
    input.oninput=()=>{
      const locked=closed.has(input.value)
      $('paperDone').disabled=locked||!input.value||!input.validity.valid
      $('paperNote').textContent=locked?tr('那一天呀……我们已经去过了。','We’ve already been to that day.'):
        tr('按北京时间选择昨天或更早。收起不会改变那一天。','Pick a past day in Beijing time. Closing changes nothing.')
    }
    input.oninput()
  }
  function compose(row,t,who){
    writing=true
    const d=date(t)
    sheet(who.trim()||d,tr('只在故事里发生，文字不发送、不保存。确认后立即回到现在，本标签页内不能再停在这一天。','Story only. Nothing is sent or saved. Confirm to return now and close this date for this tab.'),tr(row[8],row[9]),tr('收起','Put away'),()=>{
      writing=false
      pad.value=''
      closed.add(d)
      try{sessionStorage.setItem(sessionKey,JSON.stringify([...closed]))}catch{}
      rewind(t,true)
    },()=>{
      writing=false
      pad.value=''
      if(personal||savedWish)line.home()
      idle=performance.now()
      afterPage()
    })
    const pad=element('textarea')
    pad.placeholder=tr(row[6],row[7])
    pad.setAttribute('aria-label',pad.placeholder)
    pad.autocomplete='off'
    pad.maxLength=3000
    pad.spellcheck=false
    pad.oninput=()=>$('paperDone').disabled=!pad.value.trim()
    pad.oninput()
    body.append(element('p',tr(row[4],row[5])),pad)
    $('paperClock').textContent=d+'　/　'+tr('小Chat','XiaoChat')
  }
  function rewind(t,changed){
    stopDrag()
    returning={t,start:performance.now(),changed,phase:0}
    $('flight').classList.add('rewinding')
    if(changed)radio.say('changed',[C('啊……世界线改变了。','Oh… something has changed.')],undefined,true)
  }
  function afterPage(){
    if(savedWish){savedWish=false;personal=false;lens.storyBeam=null;radio.say('saved',lines.saved);return}
    if(personal){focus(lamp);return}
    if(returning)return
    if(line.live&&!radio.muted)radio.say('back',[C('回来啦？','Welcome back.'),...(lens.now<lens.target?[W('距离新年还有一段时间。','There’s still time before midnight.')]:[]),C('接下来，想去哪里？','Where to next?')])
  }
  function timeTick(n,ms,moving){
    if(returning){
      const u=Math.min(1,(ms-returning.start)/(returning.changed?3400:1400))
      if(u>=1){
        const changed=returning.changed
        returning=null
        $('flight').classList.remove('rewinding')
        line.home()
        if(changed)afterPage()
      }else{
        if(returning.changed&&u>.49&&!returning.phase){
          returning.phase=1
          radio.say('changed',[W('我们得回去了。','Time to head back.')],undefined,true)
        }
        returning.u=u
        const k=u*u*(3-2*u)
        line.seek(reduced?n:returning.t+(n-returning.t)*k,n)
      }
      return
    }
    if(line.gliding){idle=ms;previous=line.read(n);return}
    const t=line.read(n),d=date(t)
    if(line.live){idle=0;firstMove=null;previous=t;lastClosed='';return}
    if(closed.has(d)){
      const dest=nextOpen(t,t<(previous??n)?-1:1,closed,line.min,n)
      if(dest===n)line.home()
      else line.seek(dest,n)
      if(lastClosed!==d)toast(tr('那一天呀……我们已经去过了。','We’ve already been to that day.'))
      lastClosed=d
    }else lastClosed=''
    if(!idle||moving||Math.abs(t-previous)>1500)idle=ms
    previous=line.read(n)
    if(lens.archive?.active||paper.open||radio.active||lens.touring||document.querySelector('dialog[open]')){idle=ms;return}
    if(!invited&&!radio.muted&&firstMove&&ms-idle>850&&n-t>60000){
      invited=true
      radio.say('again',[...(n-t>90*day?lines.fast:[]),...lines.again],remember)
    }
    if(ms-idle>45000)rewind(t,false)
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
    radio.say('ready',[...intro,...(left>35000?lines.ready:[])],()=>{
      if(lamp.at-lens.now>10000)choose('answer',[
        ['done','嗯，已经没有遗憾了','I’m ready',()=>speak('done')],
        ['again','还有一件事','One more thing',()=>radio.say('more',[W('还有时间。','There’s still time.'),C('去吧。我们在这里等你。','Go on. We’ll wait here.')],remember)],
        ['carry','我想带着它们一起走','I’ll take them with me',()=>speak('carry')]
      ])
    })
  }
  notice.onclick=returnLight
  function tick(n,ms){
    dialogOpen=!!document.querySelector('dialog[open]')
    if(!launch){
      launch=true
      if(arriving&&!radio.muted&&!lens.localLight&&!$('lightHere').checked)earth()
      arriving=false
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
      if(writing||returning||paper.open&&$('paperBody').querySelector('input[type=date]')){
        savedWish=true
        paper.classList.add('midnight')
        $('paperClock').textContent='00:00　·　'+tr('新年快乐','Happy New Year')
        return
      }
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
    locked,canVisit:i=>lens.archive.allows(i),readTick:visit,openTick,archive:()=>history(()=>{}),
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
    moved(){firstMove=true},
    clearLocal(){
      if(waiting?.local)waiting=null
      if(proposed?.local){radio.close();proposed=null}
      if(lamp?.local){lamp=null;personal=false;lens.storyBeam=null;$('chime').hidden=true}
    },
    get personal(){return personal},
    get passage(){
      return returning&&!reduced?{key:returning,from:returning.t,to:lens.now,u:returning.u??0}:null
    },
    get returning(){return !!returning},
    get hold(){return !!(lens.archive?.active||personal||returning||paper.open||radio.active&&radio.cue!=='air'||waiting&&!lens.touring)},
    get modal(){return paper.open||!!lens.archive?.open}
  }
}
