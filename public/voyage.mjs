// The score is a pure function of UTC. A replay can supply its own instant
// without advancing the service clock, submitting a lamp or unlocking mail.
export const START=Date.parse('2026-12-31T10:00Z'),END=Date.parse('2027-01-01T11:00Z')
const midnight=Date.UTC(2027,0,1)
export function newYear(zone){
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,year:'numeric',month:'numeric',day:'numeric',
    hourCycle:'h23',hour:'numeric',minute:'numeric'})
  let utc=midnight
  for(let i=0;i<4;i++){
    const p=Object.fromEntries(fmt.formatToParts(utc).map(x=>[x.type,Number(x.value)]))
    const delta=midnight-Date.UTC(p.year,p.month-1,p.day,p.hour%24,p.minute)
    if(!delta)return utc
    utc+=delta
  }
  throw RangeError('No local midnight in '+zone)
}
export function schedule(stations){
  const groups=new Map()
  for(const station of stations){
    const at=newYear(station.zone)
    if(at<START||at>END)throw RangeError(station.zone)
    if(!groups.has(at))groups.set(at,[])
    groups.get(at).push(station)
  }
  const score=[...groups].sort(([a],[b])=>a-b).map(([at,places])=>({at,places}))
  // The final two islands are approached before midnight. Their lights wait
  // until END, when control returns to the viewer and the closing lines start.
  for(let i=score.length-1;i>=0;i--){
    const group=score[i],count=group.places.length
    const gap=(score[i+1]?.start??END)-group.at
    group.hold=group.at===END?30000:Math.min(40000,Math.max(20000,42000-4000*count),gap/count)
    group.start=group.at===END?END-count*group.hold:group.at
    group.until=group.start+count*group.hold
  }
  return score
}
export function position(score,utc){
  if(utc<START||utc>=END)return null
  const i=score.findLastIndex(g=>g.start<=utc)
  const group=score[i],next=score[i+1]
  const index=Math.min(group.places.length-1,Math.floor((utc-group.start)/group.hold))
  const place=group.places[index]
  const age=utc-group.start-index*group.hold
  const transit=utc>=group.until
  const fraction=transit?(utc-group.until)/(next.start-group.until):0
  return {place,group,next,age,transit,fraction,progress:(utc-START)/(END-START)}
}
