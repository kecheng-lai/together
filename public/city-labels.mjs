import {pan} from './passage.mjs?v=aim1'
import {beacons} from './museum/beacons.mjs?v=relay11'
import {projectPoint,ease,sidereal,wrap} from './camera.mjs'
import {localTime,scenes,imagine} from './moments.mjs?v=camp1'
import {english,tr} from './language.mjs?v=camp1'

const $=id=>document.getElementById(id)
// Use the displayed dots, not label rectangles, geographic degrees or the
// unshifted coordinates of a blue beacon displaced by a nearby city.
export function nearestMarker(markers,x,y,w,h){
  let best,distance=Infinity
  for(const mark of markers){
    if(mark.x<0||mark.y<0||mark.x>w||mark.y>h)continue
    const d=(mark.x-x)**2+(mark.y-y)**2
    if(d<distance){best=mark;distance=d}
  }
  return best
}
export function cityLabels(lens){
  const root=$('labels'),story=$('story')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
  const labels=Object.keys(scenes).map(city=>{
    const p=localTime(city,0)
    if(!p)return null
    const button=document.createElement('button')
    button.innerHTML='<i></i><span></span><time></time>'
    root.append(button)
    function focus(regional){
      if(lens.archive.selected)lens.archive.clear()
      lens.freeze()
      lens.guides.event('city')
      lens.focus={p,regional,lon:lens.lon,lat:lens.lat,start:performance.now()}
      lens.revision++
    }
    button.onclick=()=>focus(false)
    function enter(){
      if(p.city==='成都'){
        if(lens.archive.selected)lens.archive.clear()
        lens.go(2)
      }else focus(true)
    }
    return {p,button,enter}
  }).filter(Boolean)
  const history=beacons(root,lens)
  let minute,zoom=0,lastTrack=0,lastFocus,markers=[],release
  // The screen centre, not the pointer, chooses the nearest visible dot.
  // A dot farther than reach is not a destination: the caller keeps zooming
  // into the geographic spot under the crosshair without selecting a place.
  lens.pickMarker=(reach=64)=>{
    if(root.hidden||lens.passage||lens.lunar||lens.touring)return false
    const x=innerWidth/2,y=innerHeight/2
    const near=nearestMarker(markers,x,y,innerWidth,innerHeight)
    if(!near||(near.x-x)**2+(near.y-y)**2>reach*reach)return false
    near.enter()
    return true
  }
  lens.unfocus=()=>{
    if(!lens.focus)return false
    release={zoom,start:performance.now()}
    lens.focus=null
    story.hidden=true
    lens.revision++
    return true
  }
  story.onclick=lens.unfocus
  function tick(ms,t){
    const focus=lens.focus
    // Let the automatic arrival shot give way to visitor posts.
    if(focus?.local&&!lens.story?.personal&&ms-focus.start>=9000){lens.unfocus();return}
    if(!focus&&!zoom)return
    if(focus){
      if(focus===lastFocus&&focus.settled&&Math.abs(lastTrack-t)<1000)return
      if(focus!==lastFocus)focus.startZoom=zoom
      lastFocus=focus
      lastTrack=t
      const {p,lon,lat,start}=focus
      const k=reduced?1:focus.clock?pan(focus.clock.passage?.u??1,wrap(p.lon-focus.groundLon)):ease((ms-start)/1620)
      // Interpolate in Earth coordinates. During a decades-long rewind the
      // inertial longitude wraps thousands of times.
      lens.lon=focus.archive
        ?wrap(focus.groundLon+wrap(p.lon-focus.groundLon)*k+sidereal(t))
        :wrap(lon+wrap(p.lon+sidereal(t)-lon)*k)
      lens.lat=lat+(p.lat-lat)*k
      const goal=focus.browse?0:focus.regional?6:1
      const push=focus.regional?ease((k-.15)/.85):k
      zoom=focus.startZoom+(goal-focus.startZoom)*push
      focus.settled=k===1
    }else if(reduced)zoom=0
    else{
      release??={zoom,start:ms}
      zoom=release.zoom*(1-ease((ms-release.start)/(release.zoom>1?850:400)))
    }
    lens.revision++
  }
  // The line connects the measured text rectangle to the true surface point.
  function draw({changed,z,w,h,t,view,px,py,diameter}){
    const key=Math.floor(t/60000)
    if(!changed&&minute===key)return
    minute=key
    root.hidden=!!(z<.94||z>1.06||lens.lunar||lens.touring||lens.showing)
    if(root.hidden){story.hidden=true;return}
    const narrow=w<620,small=h<530
    const width=narrow?90:121,limit=narrow||small?4:7
    const used=[],gold=[]
    if(lens.archive?.active&&!$('landmark').hidden)used.push($('landmark').getBoundingClientRect())
    if(!$('moonTarget').hidden)used.push($('moonTarget').getBoundingClientRect())
    if(!$('radio').hidden&&!lens.inStation)used.push($('radio').getBoundingClientRect())
    if(!$('pin').hidden)used.push($('pin').getBoundingClientRect())
    let count=0
    for(const {p,button,enter} of labels){
      const dot=projectPoint(p,view)
      button.hidden=true
      if(dot.z<.14||count>=limit||lens.focus&&!lens.focus.archive&&p!==lens.focus.p)continue
      const x=px+dot.x*diameter/2,y=py-dot.y*diameter/2
      const city=localTime(p.city,t)
      if(!city)continue
      for(const dy of [-34,35,-60,60]){
        const left=Math.min(w-width-8,Math.max(8,x+(x<px?-width-15:15))),top=y+dy-20
        if(top<(small?69:101)||top+40>h-(small?72:117))continue
        if(used.some(r=>left<r.right+5&&left+width>r.left-5&&top<r.bottom+3&&top+40>r.top-3))continue
        used.push({left,top,right:left+width,bottom:top+40})
        const dx=left+width/2-x
        const line=button.firstChild
        Object.assign(line.style,{left:x-left+'px',top:y-top+'px',width:Math.hypot(dx,dy)*.76+'px',transform:'rotate('+Math.atan2(dy,dx)+'rad)'})
        button.children[1].textContent=english?city.en.toUpperCase():city.city+(narrow||city.en.length>10?'':'　'+city.en.toUpperCase())
        button.lastChild.textContent=city.clock
        Object.assign(button.style,{left:left+'px',top:top+'px',width:width+'px'})
        button.hidden=false
        gold.push({x,y,enter})
        count++
        break
      }
    }
    const blue=history(view,px,py,diameter,t,w,h,used,gold)
    markers=[...blue,...gold]
    for(const id of ['landmark','pin']){
      const b=$(id)
      if(!b.hidden&&!(id==='pin'&&lens.archive.active)){
        markers.push({x:parseFloat(b.style.left),y:parseFloat(b.style.top),enter:()=>b.click()})
      }
    }
    if(lens.focus?.tracking||lens.speaking){story.hidden=true;return}
    if(lens.focus&&zoom>.55){
      if(lens.focus.mail){
        const p=lens.focus.p
        story.hidden=false
        story.firstChild.textContent=p.label
        story.lastChild.textContent=p.body
        return
      }
      if(lens.focus.local){
        const p=lens.focus.p
        story.hidden=false
        story.firstChild.textContent=p.id?p.region+' · '+p.name:tr('我的灯','My light')
        story.lastChild.textContent=tr('在这颗星球上，这里也亮了。','This corner of Earth is glowing, too.')
        return
      }
      const time=localTime(lens.focus.p.city,t)
      story.hidden=false
      story.firstChild.textContent=tr(time.city,time.en)+' · '+time.clock+'　'+tr('此刻的想象','An imagined moment')+(lens.guides.muted?'':tr('　/ 小Chat','　/ XiaoChat'))
      story.lastChild.textContent=imagine(time)
    }
  }
  return {tick,draw,get scale(){return 1+zoom*.38}}
}
