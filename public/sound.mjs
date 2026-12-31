// One audio clock for the entire page. The station, film and globe never own
// separate music players. Unlock on a gesture, even if decoding is still pending.
export function soundtrack(button){
  let ctx,master,score,bed,keys,loading,source,wanted=false,room=false,last=-1
  let muted=false
  try{muted=localStorage.getItem('together.muted')==='1'}catch{}
  const level=(node,value,seconds=.04)=>node?.gain.setTargetAtTime(value,ctx.currentTime,seconds)
  function mix(){
    level(master,muted?0:1,.012)
    level(score,room?.66:.94,.6)
    level(bed,room?.026:0,.22)
    button.setAttribute('aria-pressed',String(muted))
    button.setAttribute('aria-label',muted?'打开声音 / Sound on':'静音 / Mute')
    button.title=button.getAttribute('aria-label')
  }
  function noise(seconds){
    const b=ctx.createBuffer(1,Math.ceil(seconds*ctx.sampleRate),ctx.sampleRate)
    const samples=b.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
    return b
  }
  function setup(){
    ctx=new (window.AudioContext||window.webkitAudioContext)()
    master=ctx.createGain()
    master.gain.value=muted?0:1
    master.connect(ctx.destination)
    score=ctx.createGain();score.connect(master)
    bed=ctx.createGain();bed.gain.value=0;bed.connect(master)
    const fan=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    fan.buffer=noise(2);fan.loop=true
    filter.type='lowpass';filter.frequency.value=420
    fan.connect(filter).connect(bed);fan.start()
    // Two short, damped contacts: key down and the softer spring return.
    keys=Array.from({length:5},(_,n)=>{
      const b=noise(.055),a=b.getChannelData(0)
      let low=0
      for(let i=0;i<a.length;i++){
        const t=i/ctx.sampleRate
        low+=.35*(a[i]-low)
        const env=Math.exp(-t*340)+(t>.025?.46*Math.exp(-360*(t-.025)):0)
        a[i]=env*(low+.19*Math.sin(t*(3900+n*420)))*.13
      }
      return b
    })
    mix()
  }
  function unlock(){
    if(document.hidden||muted)return
    try{
      if(!ctx)setup()
      if(ctx.state!=='running')ctx.resume().catch(()=>{})
      if(!loading&&!source){
        loading=fetch(new URL('./window/contact.mp3',import.meta.url))
          .then(r=>{if(!r.ok)throw Error('soundtrack');return r.arrayBuffer()})
          .then(b=>ctx.decodeAudioData(b)).then(play)
          .catch(()=>{loading=null})
      }
    }catch{button.hidden=true}
  }
  function play(buffer){
    if(!buffer||!wanted||source)return buffer
    source=ctx.createBufferSource()
    source.buffer=buffer
    source.loop=true
    // The original fade is complete at 113.42 s. Omit only the silent tail.
    source.loopEnd=Math.min(buffer.duration,113.45)
    source.connect(score);source.start()
    return buffer
  }
  function start(){
    wanted=true
    unlock()
    loading?.then(play)
  }
  function key(){
    if(!keys||muted||ctx.state!=='running'||ctx.currentTime-last<.049)return
    last=ctx.currentTime
    const tap=ctx.createBufferSource()
    tap.buffer=keys[Math.floor(Math.random()*keys.length)]
    tap.connect(master);tap.start()
  }
  button.onclick=()=>{
    muted=!muted
    try{localStorage.setItem('together.muted',muted?'1':'0')}catch{}
    mix()
    if(!muted)unlock()
  }
  function visibility(){
    if(!ctx)return
    if(document.hidden)ctx.suspend().catch(()=>{})
    else unlock()
  }
  document.addEventListener('visibilitychange',visibility)
  // Keep the first tap on a silent page from starting playback by itself.
  for(const event of ['pointerdown','keydown','click'])document.addEventListener(event,unlock,true)
  mix()
  return {start,key,station(value){room=value;mix()},get muted(){return muted}}
}
