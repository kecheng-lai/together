import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {offline,sampleStage,clips,motion,scripts} from './build-motion-v5.mjs';

const root=new URL('../public/',import.meta.url);
const read=file=>readFile(new URL(file,root),'utf8');
const dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const close=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);

test('v5 uses shared v4 assets, no inline code on production or external requests offline',async()=>{
 const html=await read('motion-v5.html');
 assert.equal(scripts.length,7);
 assert.doesNotMatch(html,/<script\s*>|on(?:click|load)=|https?:/i);
 for(const [,path] of scripts)new vm.Script(await read(path),{filename:path});
 const standalone=await offline();
 assert.doesNotMatch(standalone,/<script src|src=['"]motion-v|href=['"]motion-v/);
 assert.equal(standalone.match(/data:image\/webp;base64,UklGR/g).length,4);
 assert.equal(standalone.match(/data:image\/png;base64,iVBOR/g).length,8);
 assert.equal(standalone.match(/<script>/g).length,scripts.length)
});

test('5.1 reuses the first-contact heads, expressions, and plate bounds verbatim',async()=>{
 const stage=await sampleStage();
 const layers={back:'01',face:'03',hair:'05',glasses:'07',star:'08'};
 for(const role of ['Chat','Work']){
  const base=vm.runInContext(role+'Model',stage);
  const dressed=stage.withStageUniform(base);
  for(const key of ['portrait','features','eyes','neck','hair','expressions'])
   assert.equal(dressed[key],base[key]);
  for(const key of ['face','back','hair','accessory'])
   assert.equal(dressed.plates[key],base.plates[key]);
  for(const [key,no] of Object.entries(layers)){
   if(role==='Work'&&(key==='glasses'||key==='star'))continue;
   const original=await readFile(new URL('../Moon-'+role+'/layers/'+no+'-'+key+'.png',root));
   const published=await readFile(new URL('motion-v5/heads/'+role.toLowerCase()+'-'+key+'.png',root));
   assert.ok(original.equals(published),role+' '+key+' must match first-contact')
  }
 }
});

test('420 frames across three shots retain rigid arm lengths and continuous digits',async()=>{
 const g=await sampleStage();
 const previous=new Map();
 for(let frame=0;frame<420;frame++){
  const t=frame/30;
  g.seek(t);
  assert.equal(g.lab.rigs.length,t<9.35?1:2);
  for(const [n,a] of g.lab.rigs.entries()){
   close(dist(a.s,a.e),605);close(dist(a.e,a.w),554);close(dist(a.goal,a.w),0);
   const points=g.fingers(a).fingers.map(({nodes})=>nodes.at(-1));
   assert.equal(points.length,5);
   for(const pt of points)assert.ok(pt.every(Number.isFinite));
   const key=String(t>=9.35)+g.lab.faces[n].i;
   if(previous.has(key)){
    const prev=previous.get(key);
    assert.ok(Math.abs(prev.turn-a.rotation)<.13);
    points.forEach((p,i)=>assert.ok(dist(p,prev.points[i])<24,'finger jump '+i+' at '+t))
   }
   previous.set(key,{points,turn:a.rotation})
  }
 }
 g.seek(1.24);assert.ok(g.lab.rigs[0].rotation<.18);
 g.seek(3.91);assert.ok(g.lab.rigs[0].rotation>3);
 g.seek(5.04);assert.ok(g.MoonStage.read(1).ParamEyeLOpen<.01);
 g.seek(6.79);assert.ok(g.MoonStage.read(1).ParamEyeLOpen>.98);
 for(const i of [0,1]){
  g.lab.drag={i,x:i?32:868,y:400};g.seek(12.4);
  const rig=g.lab.rigs[1-i];assert.ok(dist(rig.s,rig.w)<1159);
  assert.ok(dist(rig.w,rig.goal)>0);close(dist(rig.s,rig.e),605);close(dist(rig.e,rig.w),554)
 }
});

test('parameters can independently drive both characters, eyes and wrists',async()=>{
 const {MoonStage:stage}=await sampleStage();
 stage.render(12.4);const original=stage.read(0);
 stage.set(0,{ParamEyeLOpen:0,ParamEyeROpen:1,ParamMouthOpenY:.4,ParamWristX:155});
 stage.set(1,{ParamEyeLOpen:.7,ParamEyeROpen:0,ParamHandTurn:1});
 close(stage.read(0).ParamEyeLOpen,0);close(stage.read(0).ParamEyeROpen,1);
 close(stage.read(1).ParamEyeLOpen,.7);close(stage.read(1).ParamEyeROpen,0);
 close(stage.read(0).ParamWristX,155);close(stage.read(1).ParamHandTurn,1);
 close(stage.read(0).ParamMouthOpenY,.4);stage.clear();assert.deepEqual(stage.read(0),original)
});

test('four motion3 exports cover every channel and do not sample the next shot',async()=>{
 const {MoonStage:stage}=await sampleStage();
 for(const clip of clips){
  const [,i,start,end]=clip,{Meta,Curves,Version}=motion(stage,clip);
  assert.equal(Version,3);close(Meta.Duration,end-start);assert.equal(Meta.Fps,30);
  assert.equal(Meta.CurveCount,27);assert.equal(new Set(Curves.map(v=>v.Id)).size,27);
  let segments=0;
  for(const {Id,Segments:s,Target} of Curves){
   assert.equal(Target,'Parameter');assert.equal(s[0],0);assert.ok(s.every(Number.isFinite));
   close(s.at(-2),Meta.Duration);close(s.at(-1),stage.read(i)[Id]);
   for(let j=2;j<s.length;j+=3){assert.equal(s[j],0);assert.ok(s[j+1]>s[j-2]);segments++}
  }
  assert.equal(segments,Meta.TotalSegmentCount);assert.equal(segments+Curves.length,Meta.TotalPointCount)
 }
});
