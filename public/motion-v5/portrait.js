// Share the original first-contact models. Only the clothing is split for the arm rig.
// Do not override portrait, features, accessory, hair, eyes or face geometry here.
function withStageUniform(base){
 return {...base,plates:{
  ...base.plates,
  pin:{names:['badge'],box:[691,990,145,158]},
  body:{...base.plates.body,names:['uniform']}
 }}
}
