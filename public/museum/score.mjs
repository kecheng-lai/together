import {acts} from './script.mjs?v=relay11'

// Cue numbers follow the director's book, including gaps for camera notes.
export function scoreFor(id,from=0,to=Infinity){
 const result=[]
 for(const [key,cue] of Object.entries(acts[id])){
   const index=+key
   if(index<from||index>to)continue
   if(cue==='action'){result.push({action:true,index});continue}
   if(typeof cue==='number'){result.push({rest:cue,index});continue}
   const [who,pose,zh,en,ms]=cue
   result.push({index,who,pose,text:[zh,en],ms})
 }
 return result
}
export function playLength(beat,english){
 if(beat.rest)return beat.rest
 return english?Math.max(beat.ms,850+beat.text[1].length*52):beat.ms
}
export function sceneScore(id,answer){
 return scoreFor(id).filter(({index})=>id!=='eliza'||index<5||index>=12||
   (answer===1?index>=9:index<=7))
}

export function ledger(){
 const key='together.museum.relay11.'
 const flags=new Set()
 function has(name){
   try{if(localStorage.getItem(key+name)==='1')flags.add(name)}catch{}
   return flags.has(name)
 }
 function mark(name){
   if(has(name))return false
   flags.add(name)
   try{localStorage.setItem(key+name,'1')}catch{}
   return true
 }
 return {has,mark}
}
