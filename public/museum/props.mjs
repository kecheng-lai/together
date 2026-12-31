import * as T from '../three.module.min.js'
import {finish as metal} from './light.mjs'
const v=(...args)=>new T.Vector3(...args)
const pi=Math.PI

function add(parent,obj,x=0,y=0,z=0){
 parent.add(obj)
 obj.position.set(x,y,z)
 return obj
}
function mesh(parent,shape,material,...xyz){
 const obj=new T.Mesh(shape,material)
 obj.castShadow=obj.receiveShadow=true
 return add(parent,obj,...xyz)
}
function ball(parent,r,mat,...xyz){return mesh(parent,new T.SphereGeometry(r,40,28),mat,...xyz)}
function block(parent,s,mat,...xyz){return mesh(parent,new T.BoxGeometry(...s),mat,...xyz)}
function disc(parent,r,h,mat,...xyz){return mesh(parent,new T.CylinderGeometry(r,r,h,96),mat,...xyz)}
function mount(scene,root,length,x=0,y=0,z=0){
 const bounds=new T.Box3().setFromObject(root,true)
 const size=bounds.getSize(v()),center=bounds.getCenter(v())
 const stand=add(scene,new T.Group(),x,y,z)
 stand.add(root)
 root.position.sub(v(center.x,bounds.min.y,center.z))
 stand.scale.setScalar(length/Math.max(size.x,size.y,size.z))
 const base=add(scene,new T.Group(),x,y,z)
 base.add(stand);stand.position.set(0,0,0)
 return base
}

export {pi,metal,add,mesh,ball,block,disc,mount}
