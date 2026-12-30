import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../public/', import.meta.url);
const read = file => readFileSync(new URL(file, root),'utf8');
const page = read('motion-v4.html');
const scripts = [...page.matchAll(/<script src="(motion-v4\/[\w.-]+)"><\/script>/g)].map(m => m[1]);
const assets = read('motion-v4/controls.js').match(/const motionAssets=\[([^\]]+)\]/)[1];

test('v4 uses external scripts, local images and opt-in media', () => {
  assert.equal(scripts.length,4);
  assert.doesNotMatch(page, /<script\s*>|on(?:click|load)=/i);
  for (const file of scripts) new vm.Script(read(file), { filename: file });
  for (const [, name] of assets.matchAll(/'([\w-]+)'/g)) {
    const bytes = readFileSync(new URL('motion-v4/'+name+'.webp',root));
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
  for (const [,path] of page.matchAll(/href="(motion-v4\/[\w.-]+)"/g))
    assert.ok(readFileSync(new URL(path,root)).length > 100);
  execFileSync(process.execPath,[fileURLToPath(new URL('build-motion-v4.mjs',import.meta.url)),'--check']);
});

test('v4 preserves bone lengths across three shots and stops at the reachable radius', async () => {
  const pen = new Proxy({}, {get:()=>()=>{}});
  const scope = vm.createContext({URL,document:{
    querySelector:()=>({width:720,getContext:()=>pen}),currentScript:{src:'https://example.org/motion-v4/cast.js'}
  }});
  vm.runInContext('window=globalThis',scope);
  for (const path of scripts.slice(0,-1)) vm.runInContext(read(path),scope,{filename:path});
  // Exercise the actual timeline, targets and joint solver without a GPU.
  vm.runInContext(`
    MoonActor.create=async model=>({model,pose:p=>({...MoonActor.defaults,...p}),draw(){}});
    for(const key of ['drawUpper','drawLower','hanging']) MoonArms[key]=()=>{};
  `,scope);
  await scope.boot({wall:{}},[{},{}]);
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  function verify({s,e,w}){
    assert.ok(Math.abs(distance(s,e)-605)<1e-6);
    assert.ok(Math.abs(distance(e,w)-554)<1e-6);
  }
  for (let i=0;i<336;i++){
    scope.seek(i/24);
    assert.equal(scope.lab.rigs.length,i/24<9.35?1:2);
    for(const rig of scope.lab.rigs){
      verify(rig);
      assert.ok(distance(rig.w,rig.goal)<1e-6);
    }
  }
  for (const i of [0,1]){
    scope.lab.drag={i,x:i?32:868,y:400};
    scope.seek(12.4);
    scope.lab.rigs.forEach(verify);
    const rig=scope.lab.rigs[1-i];
    assert.ok(distance(rig.s,rig.w)<1159);
    assert.ok(distance(rig.w,rig.goal)>0);
  }
});
