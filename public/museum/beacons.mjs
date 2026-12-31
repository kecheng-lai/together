import {projectPoint} from '../camera.mjs'
import {exhibits} from './collection.mjs'
import {instants} from './events.mjs'
import {tr} from '../language.mjs?v=camp1'

// Only project events with a real terrestrial anchor. Orbital and lunar
// scenes retain their own locators in the chronicle.
export function clusters(view,px,py,diameter,at,allowed){
  const groups=[]
  exhibits.forEach((e,i)=>{
    if(e.lunar||!Number.isFinite(e.lon)||instants[i]>at||!allowed(i))return
    const p=projectPoint(e,view)
    if(p.z<.10)return
    const x=px+p.x*diameter/2,y=py-p.y*diameter/2
    const near=groups.find(g=>Math.hypot(g.x-x,g.y-y)<37)
    if(near)near.ids.push(i)
    else groups.push({x,y,ids:[i]})
  })
  return groups
}

export function beacons(root,lens){
  const buttons=[]
  function create(){
    const b=document.createElement('button')
    b.className='historyDot'
    b.innerHTML='<em></em><small></small>'
    b.onclick=()=>{
      const ids=b.ids.filter(lens.story.canVisit)
      if(!ids.length)return
      if(ids.length===1)lens.story.readTick(ids[0])
      else lens.story.pickSite(ids)
    }
    root.append(b)
    buttons.push(b)
    return b
  }
  return function draw(view,x,y,d,t,w,h,used,gold){
    const groups=lens.archive?.active?[]:clusters(view,x,y,d,Math.min(t,lens.now),lens.story.canVisit)
    const picks=[]
    let n=0
    for(const g of groups){
      const b=buttons[n]||create()
      // A short leader preserves the exact site when the city and event
      // would sit on top of one another, e.g. the match in Seoul.
      const offsets=[[0,0],[0,-23],[0,23],[-24,0],[24,0],[-26,-25],[26,-25],[-26,25],[26,25]]
      const offset=offsets.find(([dx,dy])=>{
        const u=g.x+dx,v=g.y+dy
        return u>20&&u<w-20&&v>52&&v<h-103&&
          gold.every(p=>Math.hypot(u-p.x,v-p.y)>18)&&
          !used.some(r=>u>r.left-17&&u<r.right+17&&v>r.top-17&&v<r.bottom+17)
      })
      if(!offset)continue
      const [dx,dy]=offset,u=g.x+dx,v=g.y+dy
      used.push({left:u-18,right:u+18,top:v-18,bottom:v+18})
      picks.push({x:u,y:v,enter:b.onclick})
      b.ids=g.ids
      b.hidden=false
      const e=exhibits[g.ids[0]]
      const more=g.ids.length>1
      const label=more?tr('附近的历史事件','Nearby events')+' × '+g.ids.length:e.date.slice(0,4)+' · '+tr(...e.title)
      if(label!==b.title){
        b.title=label
        b.setAttribute('aria-label',label)
        b.lastElementChild.textContent=more?g.ids.length:''
      }
      Object.assign(b.style,{left:u+'px',top:v+'px'})
      Object.assign(b.firstElementChild.style,{width:Math.hypot(dx,dy)+'px',transform:'rotate('+Math.atan2(-dy,-dx)+'rad)'})
      n++
    }
    for(;n<buttons.length;n++)buttons[n].hidden=true
    return picks
  }
}
