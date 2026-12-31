import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import * as T from '../public/three.module.min.js'
import {exhibits} from '../public/museum/collection.mjs'
import {gate} from '../public/museum/actions.mjs'
import {environmentIds,profile,shot,quality} from '../public/museum/direction.mjs'
import {earthUniforms} from '../public/rendering/earth.mjs'
import {articulate} from '../public/museum/webb.mjs'

test('all seventeen sets have bounded, repeatable desktop and portrait shots',()=>{
 assert.deepEqual(environmentIds.slice().sort(),exhibits.map(e=>e.id).sort())
 assert.deepEqual(new Set(environmentIds.map(profile)),new Set(['study','launch','orbit','lunar','board']))
 for(const id of environmentIds)for(const aspect of [.39,.55,1,16/9,2.2]){
   for(const p of [0,gate,.52,.78,.86,1]){
     const view=shot(id,p,aspect)
     const delta=view.eye.map((n,i)=>n-view.target[i])
     assert.ok(view.distance>.54&&view.distance<48,id)
     assert.ok(Math.abs(Math.hypot(...delta)-view.distance)<1e-6)
     assert.deepEqual(view,shot(id,p,aspect))
   }
   assert.deepEqual(shot(id,0,aspect,true),shot(id,gate,aspect))
 }
 assert.equal(shot('vostok',1,1).target[1]-shot('vostok',gate,1).target[1],6)
 assert.ok(shot('apollo',.8,1).distance<shot('apollo',gate,1).distance*.5)
})
test('quality follows the weakest device constraint',()=>{
 const desktop={memory:8,textureSize:8192}
 assert.equal(quality(desktop).shadow,2048)
 assert.equal(quality({...desktop,coarse:true}).shadow,1024)
 for(const opt of [{memory:2},{saveData:true},{textureSize:2048},{software:true}]){
   const q=quality({...desktop,...opt})
   assert.equal(q.shadow,0)
   assert.equal(q.glow,false)
   assert.ok(q.texture<=1024)
 }
})
test('sharing the optical model keeps the two WebGL contexts independent',()=>{
 const flight=earthUniforms({value:'day'}, {}, {})
 const museum=earthUniforms({value:'other'}, {}, {})
 museum.L.value.set(1,2,3)
 museum.passage.value.w=1
 museum.plain.value='late'
 assert.equal(flight.passage.value.w,0)
 assert.equal(flight.L.value.length(),0)
 assert.equal(flight.plain.value,'day')
 assert.equal(museum.globeMap.value,'other')
})

// Exercise the actual indexed, signed-normalized mirror buffers without a DOM.
test('Webb keeps all original triangles and opens each side independently',async()=>{
 const asset=path=>readFile(new URL('../public/museum/'+path,import.meta.url))
 const data=JSON.parse(await asset('webb.gltf'))
 const bin=await asset(data.buffers[0].uri)
 const layer=new T.Group()
 layer.name='Layer_0'
 function attribute(i){
   const a=data.accessors[i],b=data.bufferViews[a.bufferView]
   const type={5122:Int16Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
   const size=a.type==='VEC3'?3:1
   const array=new type(a.count*size)
   for(let j=0;j<a.count;j++){
     const offset=bin.byteOffset+(a.byteOffset||0)+(b.byteOffset||0)+j*(b.byteStride||size*type.BYTES_PER_ELEMENT)
     array.set(new type(bin.buffer,offset,size),j*size)
   }
   return new T.BufferAttribute(array,size,!!a.normalized)
 }
 for(const p of data.meshes[0].primitives){
   const name=data.materials[p.material].name
   if(!/TopReflector/.test(name))continue
   const g=new T.BufferGeometry()
   g.setAttribute('position',attribute(p.attributes.POSITION))
   g.setIndex(attribute(p.indices))
   layer.add(new T.Mesh(g,new T.MeshStandardMaterial({name})))
 }
 const count=parent=>{
   let total=0
   parent.traverse(o=>{if(o.isMesh)total+=o.geometry.index.count})
   return total
 }
 const total=count(layer),pose=articulate(layer)
 const [left,right]=layer.children.filter(o=>o.isGroup)
 function projectedArea(parent){
   let area=0
   parent.traverse(obj=>{
     if(!obj.isMesh)return
     const {index,attributes:{position}}=obj.geometry
     const vertex=i=>new T.Vector3().fromBufferAttribute(position,index.getX(i))
     for(let i=0;i<index.count;i+=3){
       const a=vertex(i)
       area+=Math.abs(vertex(i+1).sub(a).cross(vertex(i+2).sub(a)).z)/2
     }
   })
   return area
 }
 // The frame and secondary mirror have many small triangles. Test the
 // projected fraction of each wing (three of the eighteen primary panels).
 const area=projectedArea(layer)
 assert.equal(count(layer),total)
 for(const side of [left,right]){
   const fraction=projectedArea(side)/area
   assert.ok(fraction>.14&&fraction<.18)
 }
 pose(0,0)
 assert.ok(left.rotation.y< -1&&right.rotation.y>1)
 pose(1,0)
 assert.ok(left.rotation.y===0&&right.rotation.y>1)
 pose(1,1)
 assert.ok(left.rotation.y===0&&right.rotation.y===0)
})
