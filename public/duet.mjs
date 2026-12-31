// The two operators share a stage, but keep their own clocks between lines.
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(x){x=clamp(x);return x*x*(3-2*x)}
const pulse=(t,start,peak,end)=>ease((t-start)/(peak-start))*(1-ease((t-peak)/(end-peak)))
const breathing=[4270,5010]
const rests=[[3240,4870,2620,5510,3980],[4290,2810,5260,3520,4620]]
function blinkAt(i,t){
  const spans=rests[i]
  let left=(t+(i?1540:1260))%spans.reduce((a,b)=>a+b)
  for(const span of spans){
    if(left<span)return pulse(left,0,92,264)
    left-=span
  }
  return 0
}

// Vowels flow into one another. Hold still over punctuation and let the
// last vowel settle before the next person looks up.
export function phrasing(text,english=false){
  const units=Array.from(text.matchAll(english?/[A-Za-z0-9’']+|[^\s]/gu:/[A-Za-z]+|[^\s]/gu))
  const beats=[]
  let t=120
  for(const [unit] of units){
    if(/[，、,：:；;]/.test(unit)){t+=170;continue}
    if(/[……—.。！？?!]/.test(unit)){t+=116;continue}
    if(/[「」“”"'（）()·]/.test(unit))continue
    const code=unit.codePointAt(0),span=english?Math.min(410,110+unit.length*23):126+code%39
    const round=/[哦我不说住多问过月你有oOuU]/.test(unit)
    beats.push({at:t,span,round:round?.61:.13,open:.33+.035*(code%9)})
    t+=span
  }
  return {beats,tail:t,bright:/[!！]/.test(text),asking:/[?？]/.test(text)}
}
function articulate(score,t){
  let jaw=0,round=0
  for(const beat of score.beats){
    const k=(t-beat.at)/beat.span
    if(k<-.16)break
    if(k>1.22)continue
    const a=pulse(k,-.16,.49,1.22)
    jaw+=beat.open*a
    round+=beat.round*a
  }
  return {jaw,round,spread:jaw*(1-round)}
}

export function performancePair(){
  let clock=0
  const poses=[{},{}]
  return function step({who,score,elapsed,dt,cue,index,next}){
    clock+=dt
    return poses.map((p,i)=>{
      const self=i?'work':'chat',dir=i?-1:1
      const speaks=who===self||who==='both'
      const t=elapsed-(i&&who==='both'?75:0)
      const voiced=speaks?articulate(score,t):{jaw:0,round:0,spread:0}
      const turn=next&&next!==who&&next!=='both'&&who!=='both'?ease((t-score.tail-900)/390):0
      const air=Math.sin(2*Math.PI*clock/breathing[i]+i*2.1)
      const drift=Math.sin(clock/(i?1330:1110)+i*2.4)
      const listen=speaks?turn:1-turn
      const nod=(speaks?.42:.64)*pulse(t,speaks?110:510,speaks?385:845,speaks?860:1350)
      const spoken=score.bright?ease((t-150)/520)*(1-ease((t-score.tail-640)/760)):0
      const happy=spoken*(speaks?1:.44)
      const ask=score.asking&&speaks?pulse(t,0,470,score.tail+710):0
      const quiet=['again','carry','ready','afterPoem','summer'].includes(cue)
      // Let the joke land. Chat glances at her sister before the reply.
      const aside=cue==='moonhouse'&&index===3
      const surprise=cue==='company'&&index===1&&!i?pulse(t,380,730,1530):0
      const wry=aside?pulse(t,140,680,1870):0
      const tilt=dir*(.95+2.6*listen+1.9*ask+1.6*wry+happy*2.1)
      const lift=.08+.5*ask+.44*surprise+.17*happy
      const look=dir*(listen*7.4+1.2*wry)
      const target={
        breath:.48+air*.37,side:dir*(.035+.115*listen)+.018*drift,
        gazeX:look+drift*.6,gazeY:-listen+1.65*nod+1.6*wry+.34*air,
        yaw:dir*.44*listen+.032*drift,pitch:.57*nod+.052*drift-.22*surprise,
        roll:tilt+.84*drift-.9*nod,lean:(speaks?.18:-.02)+.17*happy+.1*nod,
        smile:(quiet?.15:i?.24:.49)+.36*happy+.09*listen-.18*surprise+(i?-.18:.16)*wry,
        widen:.13*ask+.49*surprise-.18*happy-.15*wry-.06*listen,
        browLeft:lift+.24*wry,browRight:lift-.13*ask-.12*wry,
        emphasis:speaks?1:.76
      }
      // Fast eye movement leads the slower head, shoulders and hair.
      for(const k in target){
        const tau=k.startsWith('gaze')?62:k==='roll'||k==='side'?252:k==='smile'?180:136
        p[k]=p[k]===undefined?target[k]:p[k]+(target[k]-p[k])*(1-Math.exp(-dt/tau))
      }
      const blink=blinkAt(i,clock)
      return {...p,...voiced,blink,y:5*air+20*nod-9*happy}
    })
  }
}

export function paintPair(ctx,actors,poses,dt){
  const {width,height}=ctx.canvas
  ctx.clearRect(0,0,width,height)
  for(let i=0;i<2;i++){
    const p=poses[i]
    ctx.save()
    ctx.scale(width/1910,height/1350)
    ctx.translate(i?830:0,(i?102:0)+p.y)
    // Dim the listener as a composite so translucent layers never show through.
    actors[i].draw(ctx,p,dt/1000)
    ctx.restore()
  }
  ctx.save()
  ctx.globalCompositeOperation='source-atop'
  const light=ctx.createLinearGradient(.38*width,0,.62*width,0)
  poses.forEach((p,i)=>light.addColorStop(i,'rgba(5,17,39,'+(1-p.emphasis)+')'))
  ctx.fillStyle=light
  ctx.fillRect(0,0,width,height)
  ctx.globalCompositeOperation='destination-in'
  const edge=ctx.createLinearGradient(0,height*.86,0,height)
  edge.addColorStop(0,'#000')
  edge.addColorStop(1,'transparent')
  ctx.fillStyle=edge
  ctx.fillRect(0,0,width,height)
  ctx.restore()
}

// Reuse the first-contact rig and artwork. The static two-shot stays visible
// until every layer has decoded, including when a connection is interrupted.
let sharedPair
async function loadPair(){
  const path='./motion-v4/'
  const script=document.createElement('script')
  const ready=new Promise((ok,fail)=>{
    script.onload=ok
    script.onerror=fail
    script.src=path+'cast.js?v=duet1'
    document.head.append(script)
  })
  const shared=new Map()
  function sprite(file){
    if(!shared.has(file)){
      const image=new Image()
      image.src=path+file+'.webp'
      shared.set(file,image.decode().then(()=>image))
    }
    return shared.get(file)
  }
  await ready
  return Promise.all([ChatModel,WorkModel].map(async(model,i)=>{
    const sprites={}
    await Promise.all(Object.values(model.plates).flatMap(layer=>layer.names).map(async key=>{
      const prefix=['uniform','badge'].includes(key)?'':i?'work-':'chat-'
      sprites[key]=await sprite(prefix+key)
    }))
    return MoonActor.create(model,{sprites,density:.45})
  }))
}

export function duet(canvas,reduced){
  if(reduced||!canvas?.getContext)return ()=>{}
  const ctx=canvas.getContext('2d')
  if(!ctx)return ()=>{}
  const step=performancePair()
  let actors,started=false,lastScore,pending=0,lastLine
  return (score,line,dt)=>{
    if(!started){
      started=true
      sharedPair??=loadPair()
      sharedPair.then(pair=>{actors=pair}).catch(()=>{})
    }
    if(!actors)return
    pending+=dt
    if(pending<32&&lastLine===line.index&&score===lastScore)return
    lastScore=score
    lastLine=line.index
    const delta=Math.min(80,pending)
    pending=0
    paintPair(ctx,actors,step({...line,score,dt:delta}),delta)
    canvas.classList.add('live')
  }
}
