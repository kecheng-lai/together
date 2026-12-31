import {stamp} from '../logbook.mjs?v=radio27'
import {exhibits} from './collection.mjs'

// A timeline index is not always an instant. Display UTC only for documented
// times. The match times refer to the start of play, not to the individual moves.
const times={
 sputnik:'1957-10-04T19:28:34Z',vostok:'1961-04-12T06:07Z',
 rise:'1968-12-24T16:37:19Z',apollo:'1969-07-21T02:56:15Z',
 marble:'1972-12-07T10:39Z',voyager:'1977-09-05T12:56:01Z',
 dot:'1990-02-14T04:48Z',hubble:'1990-04-25',
 iss:'1998-12-07T02:07Z',go:'2016-03-10T04:00Z',webb:'2022-01-08'
}
export const fourth=Date.parse('2016-03-13T04:00Z')
export const instants=exhibits.map(e=>times[e.id]?.includes('T')?Date.parse(times[e.id]):stamp(times[e.id]||e.date))
export function atSite(item,second=false){
 if(item.id==='go')return '2016.03.'+(second?'13':'10')+'　13:00 KST'
 const s=times[item.id]
 return s&&!s.includes('T')?s.replaceAll('-','.'):s?s.replaceAll('-','.').replace('T','　').replace('Z',' UTC'):item.when
}
export const sites={vostok:'baikonur',sputnik:'baikonur',apollo:'tranquility'}
export const space=new Set(['dot','marble','rise','iss','hubble','webb'])
export const ticks=exhibits.map(({date},i)=>({t:instants[i],d:date}))
