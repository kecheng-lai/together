import {scoreFor,playLength,ledger} from './score.mjs?v=relay11'
import {english,tr} from '../language.mjs?v=camp1'
import {date,stamp,day,memories} from '../logbook.mjs?v=station2'
import {exhibits} from './collection.mjs'
import {newYear} from '../voyage.mjs?v=camp1'
import {C,W} from '../station-lines.mjs?v=station2'

const $=id=>document.getElementById(id)
const cue=(id,i)=>scoreFor(id,i,i)[0]
const copy=i=>tr(...cue('choose',i).text)
function lines(id,from,to,d){
  return scoreFor(id,from,to).map(beat=>{
    const duration=playLength(beat,english)
    if(beat.rest)return {who:'both',silent:true,text:['',''],duration}
    const silent=beat.who==='screen'
    const text=beat.text.map(s=>d?s.replace(/〔[^〕]+〕/u,d):s)
    return {...beat,text,duration,silent,who:silent?'both':beat.who}
  })
}

// The journal contains flags only. The chosen day, addressee and text live
// in the current scene and never enter the journal or a network request.
export function finale({lens,line,element,sheet,focus,stopDrag,rewind,lamp,selectCity,free}){
  const radio=lens.guides,book=ledger(),pick=$('pickPast')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  let cityMidnight
  const midnight=()=>lamp()?.at??cityMidnight??lens.target
  const available=()=>!!lens.archive?.finished&&!book.has('used')
  const say=(id,from,to,done,d)=>radio.say('relay-'+id+'-'+from,lines(id,from,to,d),done)
  const options=(key,rows,done)=>radio.choose('relay'+key,rows,done)
  let active=false,picking=false,landing=null,epilogue=false,previous,interrupted=false
  let midnightNote=false,rippleTime=0,trip=false,passage=null
  function invite(asked){
    const intro=lines('arrival2',1,8)
    if(lens.now>=midnight())intro[0].text=['新年头一趟旅行，我想带你去个地方。','For our first trip of the year, I’d like to take you somewhere.']
    if(asked)intro.splice(1,4,W('刚才说的那个夏天，你还记得路吗？','Remember the way to that summer?'))
    radio.say('relayInvite',intro,()=>options('Trip',[
      ['go1956','去一九五六年','Take me to 1956',()=>lens.story.openTick(0)],
      ['explore','我先看看地球','Explore Earth first',()=>{}]
    ]))
  }
  function firstTrip(go){
    if(trip)return
    trip=true
    say('arrival2',11,11,()=>{trip=false;go()})
  }
  function endRipple(box){
    if(rippleTime)line.seek(line.min,lens.now)
    passage=null
    rippleTime=0
    box.classList.remove('ripple')
    $('flight').classList.remove('rewinding')
  }
  function ripple(box,dt){
    if(reduced||book.has('chat'))return false
    rippleTime+=dt
    if(rippleTime>=2600){endRipple(box);return false}
    box.classList.add('ripple')
    $('flight').classList.add('rewinding')
    // Reuse the two-exposure passage on the way back to the notebook.
    const peak=line.min+day*.2
    if(rippleTime>=700){
      const u=(rippleTime-700)/1900
      passage??={key:box,from:peak,to:line.min,anchor:exhibits[0]}
      passage.u=u
      line.seek(peak-(peak-line.min)*u,lens.now)
    }else line.seek(line.min+(peak-line.min)*rippleTime/700,lens.now)
    return true
  }
  function release(){
    radio.station(false)
    active=picking=false
    pick.hidden=true
    $('flight').classList.remove('lastPage')
  }
  function start(){
    free()
    stopDrag()
    lens.archive.clear()
    active=true
    $('flight').classList.add('lastPage')
  }
  function finishHistory(){
    if(!available()||active)return
    start()
    focus(lamp())
    rewind(line.read(lens.now),()=>{
      say('third',1,4,()=>{
        radio.station(true)
        say('third',6,21,decision)
      })
    })
  }
  function think(){
    radio.station(false)
    radio.say('relayLater',[C('好。要走的时候，叫我们一声。','All right. Call us when you’re ready.')],release)
  }
  function decision(){
    options('Decision',[
      ['past','我想回到那一天','I want to go back',remember],
      ['today','我想留在今天','I want to stay here',()=>{
        book.mark('stay')
        say('stay',1,11,home,date(lens.now))
      }],
      ['later','让我再想想','Let me think',think]
    ],think)
  }
  function remember(){
    if(!available())return release()
    radio.station(false)
    start()
    say('choose',1,2,()=>{
      picking=true
      pick.hidden=false
      $('confirmDay').textContent=tr('回到那一天','Choose this day')
      $('cancelDay').textContent=tr('收起','Close')
      $('confirmDay').onclick=pickDay
      $('cancelDay').onclick=cancel
    })
  }
  function cancel(){
    picking=false
    pick.hidden=true
    line.home()
    say('choose',32,32,release)
  }
  function pickDay(){
    stopDrag()
    picking=false
    pick.hidden=true
    const input=element('input')
    input.type='date'
    input.min=date(line.min)
    input.max=date(stamp(date(lens.now))-day)
    input.value=line.live?input.max:date(Math.min(stamp(input.max),line.read(lens.now)))
    input.setAttribute('aria-label',tr('选择过去的日期','Choose a past date'))
    sheet(tr('回到那一天','Go back'),tr('按北京时间选择昨天或更早。选日不消耗回溯。','Yesterday or earlier in Beijing time. Choosing a day costs nothing.'),tr('回到那一天','Go back'),tr('收起','Close'),()=>{
      if(!available())return cancel()
      const d=input.value
      line.glideTo(stamp(d),lens.now,performance.now(),reduced)
      landing=()=>say('choose',4,6,()=>pages(d))
    },cancel)
    $('paperBody').append(input)
    input.oninput=()=>$('paperDone').disabled=!input.value||!input.validity.valid||input.value<input.min||input.value>input.max
    input.oninput()
  }
  function pages(d){
    options('Memory',[...memories.map(([zh,en],i)=>['page'+i,zh,en,()=>{
      const index=9+3*i
      say('choose',index,index,()=>compose(d,i,index))
    }]),['close','收起','Close',cancel]],cancel)
  }
  function compose(d,i,index){
    const who=element('input'),pad=element('textarea')
    who.placeholder=tr('称呼（可留空）','To (optional)')
    who.maxLength=40
    pad.maxLength=3000
    pad.placeholder=copy(index+1).replace(/^.*「|」$/gu,'')
    for(const field of [who,pad]){
      field.autocomplete='off'
      field.spellcheck=false
      field.setAttribute('aria-label',field.placeholder)
    }
    function clear(){who.value=pad.value=''}
    function commit(){
      const written=available()&&pad.value.trim()&&book.mark('used')
      clear()
      if(!written)return cancel()
      const welcome=()=>say('written',6,15,home)
      say('written',1,4,()=>rewind(stamp(d),welcome),d)
    }
    function confirm(leave){
      sheet(d,copy(leave?30:27),leave?tr('收起，回到现在','Discard and return'):tr('留在这一天','Leave it here'),
        leave?tr('继续写','Keep writing'):tr('再读一遍','Read it again'),leave?()=>{clear();cancel()}:commit,write)
    }
    function write(){
      sheet(d,copy(25),tr('写进这一天','Write into this day'),tr('收起','Put away'),()=>confirm(false),()=>confirm(true))
      if(i===1||i===2)$('paperBody').append(who)
      $('paperBody').append(pad)
      pad.oninput=()=>$('paperDone').disabled=!pad.value.trim()||!available()
      pad.oninput()
    }
    write()
  }
  function answer(){
    radio.station(true)
    say('home',interrupted?10:8,10,()=>options('Answer',[
      ['answer','我看得到你','I can see you',()=>say('home',13,15,release)]
    ],release))
  }
  function greet(late){
    epilogue=false
    active=true
    midnightNote=false
    $('chime').hidden=true
    if(lamp())lamp().finished=true
    if(late&&!interrupted)say('home',19,21,answer)
    else answer()
  }
  function home(){
    radio.station(false)
    line.home()
    if(!book.mark('ending')){release();return}
    if(lamp())focus(lamp())
    const left=midnight()-lens.now
    if(left<=0){greet(true);return}
    epilogue=true
    if(left<20000)return release()
    function settle(city){
      if(city?.zone&&!lamp())cityMidnight=newYear(city.zone)
      if(midnight()-lens.now<20000)return release()
      say('home',4,4,release)
    }
    say('home',2,2,()=>{
      if(midnight()-lens.now<20000)return release()
      options('Wait',[
        ...(lamp()?[['myLight','去我的灯那里','Go to my lamp',()=>{focus(lamp());settle()}]]:[]),
        ...(!lamp()?[['city','选一座城市','Choose a city',()=>selectCity(settle)]]:[]),
        ['here','就在这儿','Here is fine',settle]
      ],release)
    })
  }
  function tick(n){
    const left=midnight()-n
    if(previous>0&&left<=0&&(lens.archive?.open||active))midnightNote=true
    previous=left
    if(active&&midnightNote&&$('paper').open){
      const clock=$('paperClock')
      if(!clock.textContent.includes('00:00'))clock.textContent+='　·　00:00 '+tr('新年快乐','Happy New Year')
    }
    if(landing&&!line.gliding){const fn=landing;landing=null;fn()}
    if(!epilogue)return
    if(lens.archive?.open||lens.story.busy||lens.story.returning){
      $('chime').hidden=true
      return
    }
    if(left<=20000&&['relayWait','relay-home-2','relay-home-4'].includes(radio.cue)){radio.close();release()}
    if(active||radio.active||lens.archive?.pending){
      $('chime').hidden=true
      return
    }
    if(left<=0)greet(left < -2000)
    else if(left<=10000){
      $('chime').hidden=false
      $('chime').textContent=Math.ceil(left/1000)
    }
  }
  return {invite,firstTrip,finishHistory,remember,available,tick,ripple,endRipple,
    chatWrote:()=>book.mark('chat'),
    takeGreeting(){
      if(!midnightNote||interrupted||active)return false
      midnightNote=false
      interrupted=true
      if(lamp())lamp().finished=true
      return true
    },
    get remaining(){return book.has('used')?0:book.has('chat')?1:2},
    get active(){return active||trip},
    get picking(){return picking},
    get waiting(){return epilogue},
    get passage(){return passage},
    get rippling(){return rippleTime>0}
  }
}
