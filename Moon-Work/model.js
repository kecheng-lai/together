const WorkModel={
 portrait:WorkPortrait, assets:new URL('layers/',document.currentScript.src||document.baseURI),
 width:1080,height:1350,origin:[90,16],eyes:[536,479],neck:[538,665],
 features:[312,318,456,370],
 plates:{
  back:{names:['back'],box:[62,0,970,1030]},
  body:{names:['uniform','badge'],box:[0,592,1080,758],maxDensity:1},
  face:{names:['face'],box:[251,123,576,615]},
  hair:{names:['hair'],box:[92,0,900,840]}
 },
 ranges:{roll:[-14,14],gazeX:[-10,10],jaw:[0,.85]},
 hair:{stiffness:94,damping:12,amount:.64},
 expressions:{
  curious:{browLeft:.5,browRight:.22,slope:-.32,widen:.11},
  surprised:{browLeft:.79,browRight:.83,slope:-.1,widen:.87,pupil:.86,jaw:.37,round:.8},
  happy:{smile:.86,widen:-.16,browLeft:.23,browRight:.23,pupil:1.04}
 }
};
