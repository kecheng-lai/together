// Two scales sampled from the same Beijing timeline. No wall clock, frame
// counters or camera state in the weather / traffic event schedule.
const epoch=Date.UTC(2026,11,31,16)
const day=86400000
const clamp=x=>Math.max(0,Math.min(1,x))
export function noise(i){
  i=Math.imul(i^(i>>>16),0x7feb352d)
  i=Math.imul(i^(i>>>15),0x846ca68b)
  return ((i^(i>>>16))>>>0)/4294967296
}
export function worldAt(t){
  const days=(t-epoch)/day
  const seconds=(t-epoch)/1000
  const hour=((t+28800000)%day)/3600000
  const peak=(h,width)=>Math.exp(-(((hour-h)/width)**2))
  const traffic=.12+.43*peak(13,6)+.56*peak(8.2,1.55)+.62*peak(17.9,2.1)+.42*peak(21.6,2.4)+.18*Math.exp(-((Math.min(hour,24-hour)/1.7)**2))
  return {days,seconds,hour,traffic:clamp(traffic),cloud:days*28,solar:days*3}
}
export function lightning(seconds,sunLon){
  const slot=Math.floor(seconds/23)
  const age=seconds-23*slot-3-16*noise(slot*3)
  // A ground-fixed cell during both pulses, on the night side at onset.
  const lon=(sunLon+age/240+117+126*noise(slot*3+1))*Math.PI/180
  const lat=(noise(slot*3+2)-.5)*1.56
  const pulse=(at,width)=>Math.exp(-(((age-at)/width)**2))
  const flash=age>=0&&age<1.4?pulse(.2,.096)+.69*pulse(.54,.158):0
  return {x:Math.cos(lon)*Math.cos(lat),y:Math.sin(lon)*Math.cos(lat),z:Math.sin(lat),flash}
}
export function flights(seconds){
  const slot=Math.floor(seconds/52),f=(seconds-slot*52-2-6*noise(slot))/40
  if(f<=0||f>=1)return null
  const dir=slot%2?1:-1
  return {f,dx:dir*(f-.5)*75+(noise(slot+13)-.5)*22,dy:dir*(.5-f)*126,
    pulse:Math.exp(-(((seconds-Math.floor(seconds)-.14)/.09)**2))}
}
