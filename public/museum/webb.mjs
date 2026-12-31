import * as T from '../three.module.min.js'

// The source is a single quantized glTF mesh, with no hinge nodes. Its
// hexagons span the seam, so use nearest segment centres, not a vertical cut.
// All coordinates below are signed 16-bit units in Layer_0's local frame.
export function wing(x,y,z){
 if(z<3150||z>6400||y< -3460||y>9280||Math.abs(x)<4420)return 0
 const dx=Math.abs(x)
 const nearest=(a,b)=>Math.min(...b.map(h=>Math.abs(a-h)))
 const outer=(dx-6760)**2+nearest(y,[-1060,2840,6740])**2
 const inner=(dx-3380)**2+nearest(y,[-3010,890,4790,8690])**2
 return outer<inner?Math.sign(x):0
}
export function articulate(root){
 const layer=root.getObjectByName('Layer_0')
 const pieces=layer.children.filter(obj=>obj.isMesh)
 const hinges=[-1,1].map(sign=>{
   const hinge=new T.Group()
   hinge.position.set(sign*5100/32767,0,4000/32767)
   layer.add(hinge)
   return hinge
 })
 for(const obj of pieces){
   if(!/TopReflector|black-fl|bracket/.test(obj.material.name))continue
   const g=obj.geometry,index=g.index.array,a=g.attributes.position
   const groups=[[],[],[]]
   for(let i=0;i<index.length;i+=3){
     const A=index[i],B=index[i+1],C=index[i+2]
     const mean=key=>(a[key](A)+a[key](B)+a[key](C))*32767/3
     const side=wing(mean('getX'),mean('getY'),mean('getZ'))
     groups[side+1].push(A,B,C)
   }
   if(!groups[0].length&&!groups[2].length)continue
   for(const i of [0,2]){
     if(!groups[i].length)continue
     const part=new T.BufferGeometry()
     for(const [key,attr] of Object.entries(g.attributes))part.setAttribute(key,attr)
     part.setIndex(groups[i])
     const child=new T.Mesh(part,obj.material)
     child.castShadow=child.receiveShadow=true
     const hinge=hinges[i/2]
     child.position.copy(hinge.position).negate()
     hinge.add(child)
   }
   g.setIndex(groups[1])
 }
 return (left,right)=>{
   hinges[0].rotation.y=-1.68*(1-left)
   hinges[1].rotation.y=1.68*(1-right)
 }
}
