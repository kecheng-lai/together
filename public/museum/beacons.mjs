import {projectPoint} from '../camera.mjs'
import {exhibits} from './collection.mjs'
import {instants} from './events.mjs'
import {tr} from '../language.mjs?v=camp1'

// Only project events with a real terrestrial anchor. Orbital and lunar
// scenes retain their own locators in the chronicle.
export function beacon(view,px,py,diameter,at,i){
  const e=exhibits[i]
  if(!e||e.lunar||!Number.isFinite(e.lon)||instants[i]>at)return
  const p=projectPoint(e,view)
  if(p.z<.10)return
  return {x:px+p.x*diameter/2,y:py-p.y*diameter/2}
}

export function beacons(root,lens){
  const b=document.createElement('button')
  b.className='historyDot'
  b.innerHTML='<em></em>'
  b.hidden=true
  root.append(b)
  return function draw(view,x,y,d,t,w,h,used,gold){
    b.hidden=true
    if(lens.archive.active)return []
    const i=lens.archive.next
    const g=beacon(view,x,y,d,Math.min(t,lens.now),i)
    if(!g)return []
    // A short leader preserves the exact site when the city and event
    // would sit on top of one another, e.g. the match in Seoul.
    const offsets=[[0,0],[0,-23],[0,23],[-24,0],[24,0],[-26,-25],[26,-25],[-26,25],[26,25]]
    const offset=offsets.find(([dx,dy])=>{
      const u=g.x+dx,v=g.y+dy
      return u>20&&u<w-20&&v>52&&v<h-103&&
        gold.every(p=>Math.hypot(u-p.x,v-p.y)>18)&&
        !used.some(r=>u>r.left-17&&u<r.right+17&&v>r.top-17&&v<r.bottom+17)
    })
    if(!offset)return []
    const [dx,dy]=offset,u=g.x+dx,v=g.y+dy
    const e=exhibits[i]
    const label=e.date.slice(0,4)+' · '+tr(...e.title)
    b.hidden=false
    b.title=label
    b.setAttribute('aria-label',label)
    b.onclick=()=>{if(lens.archive.next===i)lens.story.openTick(i,b)}
    Object.assign(b.style,{left:u+'px',top:v+'px'})
    Object.assign(b.firstElementChild.style,{width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(-dy,-dx)+'rad)'})
    return [{x:u,y:v,enter:()=>{if(lens.archive.next===i)lens.story.readTick(i)}}]
  }
}
