import {exhibits} from './collection.mjs'
import {instants} from './events.mjs'

const visitsKey='together.museum.visits.relay11'
const openedKey='together.museum.opened.relay11'
const order=instants.map((_,i)=>i).sort((a,b)=>instants[a]-instants[b])
const dates=new Set(exhibits.map(e=>e.date))

function read(key){
 try{
   const list=JSON.parse(localStorage.getItem(key))
   if(Array.isArray(list))return list.filter(d=>dates.has(d))
 }catch{}
 return []
}
function record(set,key,date){
 if(set.has(date))return
 set.add(date)
 for(const d of read(key))set.add(d)
 try{localStorage.setItem(key,JSON.stringify([...set]))}catch{}
}

// Keys are the stable bookmark dates. Ordering follows the time of the
// depicted action, which may differ from the bookmark (Webb, ISS, Go).
export function sequence(now,closed){
 const seen=new Set(read(visitsKey))
 const opened=new Set([...seen,...read(openedKey)])
 const eligible=i=>instants[i]<=now()&&!closed(i)
 const remaining=skip=>order.find(i=>i!==skip&&!seen.has(exhibits[i].date)&&eligible(i))??-1
 const next=()=>remaining(-1)
 const following=i=>i===next()?remaining(i):-1
 const allows=i=>eligible(i)&&(seen.has(exhibits[i].date)||i===next())
 function enter(i){
   if(!allows(i))return false
   record(opened,openedKey,exhibits[i].date)
   return true
 }
 function complete(i){
   const d=exhibits[i].date
   if(allows(i)&&opened.has(d))record(seen,visitsKey,d)
 }
 function merge(){
   for(const d of read(visitsKey)){seen.add(d);opened.add(d)}
   for(const d of read(openedKey))opened.add(d)
 }
 return {seen,opened,next,following,allows,enter,complete,merge}
}
