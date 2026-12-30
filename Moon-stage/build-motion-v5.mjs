// Offline player and sampled motion curves. Requires only Node 24.
import vm from 'node:vm';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root=new URL('../public/',import.meta.url);
const read=file=>readFile(new URL(file,root),'utf8');
const page=await read('motion-v5.html');
export const scripts=[...page.matchAll(/<script src="(motion-v[45]\/[\w.-]+)(?:\?v=\d+)?"><\/script>/g)];
const out=new URL('output/',import.meta.url);

export async function offline(){
 let html=page;
 for(const [tag,path] of scripts){
  let code=await read(path);
  if(path.endsWith('/controls.js')){
   const data={};
   const names=code.match(/const motionAssets=\[([^\]]+)\]/)[1].matchAll(/'([\w-]+)'/g);
   for(const [,key] of names){
    const head=key.includes('-');
    const bytes=await readFile(new URL(head?'motion-v5/heads/'+key+'.png':'motion-v4/'+key+'.webp',root));
    data[key]='data:image/'+(head?'png':'webp')+';base64,'+bytes.toString('base64')
   }
   code='const offlineArt='+JSON.stringify(data)+';\n'+
    code.replace(/img\.src=[^;]+;/,'img.src=offlineArt[key];')
  }
  if(/<\/script/i.test(code))throw Error('Unexpected script end tag');
  html=html.replace(tag,()=>'<script>\n'+code+'\n</script>')
 }
 const poster=await readFile(new URL('motion-v5/poses.webp',root));
 return html.replace('href="motion-v5/poses.webp?v=51"','download="poses.webp" href="data:image/webp;base64,'+poster.toString('base64')+'"')
}

export async function sampleStage(){
 // Use the same cast, pose limits, blink timing, lip cues and IK without painting.
 const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createImageData:()=>({data:new Uint8Array(0)})},{get:(obj,k)=>obj[k]??(()=>{})});
 const g=vm.createContext({URL,document:{currentScript:{src:'https://example.org/motion-v4/cast.js'},
   createElement:()=>({getContext:()=>ctx}),querySelector:()=>({width:900,getContext:()=>ctx})}});
 vm.runInContext('window=globalThis',g);
 for(const [,path] of scripts.slice(0,-1))vm.runInContext(await read(path),g,{filename:path});
 vm.runInContext(`
  const factory=MoonActor.create;
  MoonActor.create=async model=>{
   const actor=await factory({...model,plates:{}},{});
   return {...actor,draw(){}}
  };
  MoonArms.hanging=Atelier.drawUpper=Atelier.drawLower=()=>{};
  fingers=Atelier.joints;
 `,g);
 await g.boot({wall:{}},[{},{}]);g.lab.clean=true;
 return g
}

export const clips=[
 ['Chat-hello',0,0,4.5],['Work-hello',1,4.5,9.35],
 ['Chat-invitation',0,9.35,14],['Work-invitation',1,9.35,14]
];
export function motion(stage,[name,i,start,end]){
 const round=v=>Math.round(v*1e6)/1e6;
 const fps=30,duration=round(end-start),count=Math.ceil(duration*fps);
 const Curves=stage.parameters.map(Id=>({Target:'Parameter',Id,Segments:[]}));
 for(let j=0;j<=count;j++){
  const time=Math.min(duration,j/fps);
  stage.render(Math.min(end-1e-7,start+time));
  const pose=stage.read(i);
  for(const {Id,Segments} of Curves){
   if(!Number.isFinite(pose[Id]))throw Error(name+' missing '+Id);
   if(j)Segments.push(0);
   Segments.push(round(time),round(pose[Id]))
  }
 }
 const Meta={Duration:duration,Fps:fps,Loop:false,AreBeziersRestricted:true,
  FadeInTime:0,FadeOutTime:0,CurveCount:Curves.length,TotalSegmentCount:Curves.length*count,
  TotalPointCount:Curves.length*(count+1),UserDataCount:0,TotalUserDataSize:0};
 return {Version:3,Meta,Curves,UserData:[]}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 await mkdir(out,{recursive:true});
 await writeFile(new URL('motion-v5.html',out),await offline());
 const {MoonStage}=await sampleStage();
 for(const clip of clips)await writeFile(new URL(clip[0]+'.motion3.json',out),JSON.stringify(motion(MoonStage,clip))+'\n')
}
