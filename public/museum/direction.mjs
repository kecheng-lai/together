import {ease} from '../camera.mjs'
import {gate} from './actions.mjs?v=light1'

// Each shot specifies a target, a vertical span, yaw and elevation in degrees.
// Span is measured at the subject, independent of canvas size or pixel ratio.
const scenes={
 //               x     y     z    span yaw elev  minimum horizontal span
 summer:['study', .24, 2.14,-.85, 2.76, -9,  6, 3.15],
 eliza: ['study', .14, 1.86, .29, 1.98, 12, 23, 2.25],
 alex:  ['study', .18, 1.72, .13, 2.33, -9, 34, 2.85],
 attention:['study',.2,2.05,-.1, 1.84,  9, 12, 2.45],
 chat:  ['study', .2, 1.98,-.1, 1.82,-10, 13, 2.38],
 go:    ['board',  0, .03, .15, 5.78,  0, 77, 4.82],
 chess: ['board',  0, .22, .13, 5.45,  0, 58, 5.12],
 sputnik:['orbit', .1,1.34,0,   3.49, 22, 14, 3.36],
 vostok:['launch', 0,1.39,0,   4.93, 31,  5, 3.54],
 voyager:['launch',.4,.95,.48, 2.41, 17, 12, 2.88],
 rise:  ['lunar',  0, .94, 0,  3.36,  4,  1, 3.02],
 apollo:['lunar', .14,1.06,.53, 3.64, 20,  9, 3.78],
 marble:['orbit',  0,   0, 0,  5.05,  0,  0, 4.22],
 dot:   ['orbit',  0,  1, 0,  3.42,  2,  9, 3.45],
 hubble:['orbit',  0,1.43,0,  4.28, 22, 16, 4.35],
 iss:   ['orbit', .05,.90,0,  3.82, 11, 26, 4.59],
 webb:  ['orbit',  0,1.12,.2, 2.48, 13, 12, 3.20]
}
export function profile(id){return scenes[id][0]}
export const environmentIds=Object.keys(scenes)
export function shot(id,p,aspect,reduced=false){
 const [kind,x,y,z,span,yaw,tilt,width]=scenes[id]
 const arrival=reduced?0:1-ease(p/gate)
 const after=reduced?0:ease((p-gate)/.52)
 const closing=reduced?0:ease((p-.80)/.20)
 const detail=after*(1-closing)
 const board=kind==='board',study=kind==='study'
 let tx=x,ty=y,tz=z,az=yaw,el=tilt,scale=1
 if(id==='vostok')ty+=6*ease((p-gate)/.68)
 if(id==='apollo'){
   tx+=detail*.53;ty-=detail*.81;tz+=detail*.63;el+=detail*18;scale-=detail*.63
 }
 if(id==='iss'){ty+=ease((p-.80)/.15)*.36;scale+=closing*.42}
 if(id==='webb'){az-=after*15;scale+=closing*.55;el+=closing*12}
 if(id==='hubble'){ty+=after*.24;tx+=after*.37;scale+=after*.17}
 if(id==='sputnik')ty+=after*.46
 if(id==='voyager')scale+=closing*.48
 if(study){scale-=detail*.12;scale+=closing*.39;ty-=arrival*.21}
 if(!board&&id!=='rise'&&id!=='marble')az+=arrival*14
 if(id!=='rise')el+=arrival*(board?6:9)
 scale*=1+arrival*(board?.25:study?1.05:.57)
 const distance=Math.max(span,width/aspect)*scale/(2*Math.tan(17*Math.PI/180))
 const a=az*Math.PI/180,b=el*Math.PI/180
 const d=distance*Math.cos(b)
 return {target:[tx,ty,tz],eye:[tx+Math.sin(a)*d,ty+Math.sin(b)*distance,tz+Math.cos(a)*d],distance}
}
export function quality({coarse,software,saveData,textureSize,memory=8}){
 if(software||saveData||textureSize<4096||memory<=2)return {shadow:0,limit:880,texture:1024,glow:false}
 if(coarse||memory<=4||textureSize<8192)return {shadow:1024,limit:1400,texture:2048,glow:true}
 return {shadow:2048,limit:2200,texture:4096,glow:true}
}
