const ChatModel={
 portrait:ChatPortrait, assets:new URL('layers/',document.currentScript.src||document.baseURI),
 width:1080,height:1350,origin:[90,16],eyes:[544,463],neck:[544,666],
 features:[314,294,470,390],
 plates:{
  back:{names:['back'],box:[110,0,860,820]},
  body:{names:['uniform','badge'],box:[0,592,1080,758],maxDensity:1},
  face:{names:['face'],box:[256,136,582,604]},
  hair:{names:['hair','star'],box:[110,0,860,820]},
  accessory:{names:['glasses'],box:[312,354,470,220]}
 },
 ranges:{roll:[-15,15],gazeX:[-11,11]},
 hair:{stiffness:111,damping:14,amount:.54},
 expressions:{
  curious:{browLeft:.77,browRight:.34,slope:-.58,widen:.17},
  surprised:{browLeft:1,browRight:1,slope:-.12,widen:1.16,pupil:.76,jaw:.56,round:.96},
  happy:{smile:1,widen:-.34,browLeft:.36,browRight:.39,pupil:1.12}
 }
};
