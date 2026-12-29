// Local tangent plane in metres. Screen-up is north, east is right. Both
// the ground ray and the perspective mesh use this same pinhole camera.
import {ease} from './camera.mjs'
export function districtFrame(w,h,diameter,z,ready){
  const descent=ease((z-1.57)/.43)*ready
  const span=12742000*Math.max(w,h)/diameter*Math.pow(9200/116000,descent)
  const pitch=35*Math.PI/180*ease((26000-span)/16800)
  const sin=Math.sin(pitch),cos=Math.cos(pitch)
  const scale=Math.max(w,h)/span,focus=1.31*span
  return {span,sin,cos,focus,scale,blend:ease((25000-span)/12500),
    project(x,y,height=0){
      const k=scale/(1+(sin*y-height*cos)/focus)
      return [w/2+x*k,h/2-(cos*y+height*sin)*k]
    }}
}

// Each record is n, metres, function, seed, then n signed XY pairs and
// (n-2) triangles. Shared vertices and one draw call for the entire city.
export function unpackRoofs(buffer,limit=Infinity){
  const b=new DataView(buffer)
  let at=0,count=0,vertices=0
  while(at<b.byteLength&&count<limit){
    const n=b.getUint8(at)
    if(n<3||n>48)throw Error('Invalid building outline')
    vertices+=n*2
    at+=4+n*4+3*(n-2)
    count++
  }
  if(at>b.byteLength)throw Error('Missing roof data')
  const position=new Float32Array(vertices*3),kind=new Uint8Array(vertices*2)
  const index=new Uint32Array(vertices*4.5-6*count)
  let v=0,k=0
  at=0
  for(let i=0;i<count;i++){
    const n=b.getUint8(at++),height=b.getUint8(at++),use=b.getUint8(at++),seed=b.getUint8(at++)
    for(let j=0;j<n;j++){
      const x=b.getInt16(at,true),y=b.getInt16(at+2,true)
      at+=4
      const lo=v+j,hi=lo+n,next=v+(j+1)%n
      position[3*lo]=position[3*hi]=x
      position[3*lo+1]=position[3*hi+1]=y
      position[3*hi+2]=height
      kind[2*lo]=kind[2*hi]=use
      kind[2*lo+1]=kind[2*hi+1]=seed
      index[k++]=lo;index[k++]=next;index[k++]=hi
      index[k++]=hi;index[k++]=next;index[k++]=next+n
    }
    for(let j=0;j<3*(n-2);j++)index[k++]=v+n+b.getUint8(at++)
    v+=2*n
  }
  return {position,kind,index,count}
}

export function unpackRoads(buffer){
  const a=new Int16Array(buffer),roads=[]
  for(let i=0;i<a.length;){
    const n=a[i++],rank=a[i++],pts=[]
    if(n<2||i+2*n>a.length)throw Error('Invalid road')
    let length=0
    for(let j=0;j<n;j++){
      const x=a[i++],y=a[i++],prev=pts.at(-1)
      if(prev)length+=Math.hypot(x-prev.x,y-prev.y)
      pts.push({x,y,s:length})
    }
    if(length>80)roads.push({pts,rank,length})
  }
  return roads
}
