import {cities} from '../public/cities.mjs'

export function lampPlace(body){
  if(!body||!['city','key','wish'].every(k=>typeof body[k]==='string')||
    Object.keys(body).some(k=>!['city','key','wish','activity'].includes(k))||
    ('activity' in body&&typeof body.activity!=='string'))return null
  const {city,wish,key,activity=''}=body
  const place=cities.find(p=>p.city===city)
  if(!place||!/^[0-9a-f]{32}$/.test(key)||[...wish].length>42||[...activity].length>42||
    /[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069<>]/u.test(wish+activity))return null
  return place
}
