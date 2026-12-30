import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'

// Load the exact scripts used by the offline HTML without a DOM or Canvas.
const context = vm.createContext({
  URL, document:{currentScript:{src:'file:///model.js'}},
  ChatPortrait:{}, WorkPortrait:{}
})
for(const path of ['../Moon-motion/motion.js','../Moon-motion/actor.js','../Moon-motion/performance.js',
                   '../Moon-Chat/model.js','../Moon-Work/model.js','first-contact.js']){
  vm.runInContext(readFileSync(new URL(path,import.meta.url),'utf8'),context,{filename:path})
}
const {ChatModel,WorkModel,FirstContact,MoonPerformance,MoonActor} =
  vm.runInContext('({ChatModel,WorkModel,FirstContact,MoonPerformance,MoonActor})',context)
const cast={lead:ChatModel,partner:WorkModel}
const make=(models=cast)=>MoonPerformance.create(JSON.parse(JSON.stringify(FirstContact)),models)

test('the eyes lead the head, and the speaking line is separate from its captions',()=>{
  const stage=make()
  assert.equal(stage.signal('answer'),false)
  const look=stage.advance(.42).actors.lead
  assert.ok(look.gazeX<-8 && look.yaw>0)
  assert.ok(stage.advance(.6).actors.lead.yaw<-.35)
  assert.equal(stage.advance(.36).actors.lead.blink,1)
  const ask=stage.advance(2.24)
  assert.equal(ask.line.text,'喂——有人看得到吗？')
  assert.ok(ask.actors.lead.jaw>.5 && ask.actors.lead.roll<-7)
  const wait=stage.advance(2.68)
  assert.equal(wait.line,null)
  assert.equal(wait.heldLine.text,ask.line.text)
  assert.equal(wait.actors.lead.jaw,0)
})

test('the wait loops indefinitely and only the first matching event releases it',()=>{
  const stage=make()
  const first=stage.advance(6.28)
  const late=stage.advance(1134.7)
  assert.equal(late.id,'listening')
  assert.notEqual(late.actors.lead.breath,first.actors.lead.breath)
  assert.equal(stage.signal('other'),false)
  assert.equal(stage.signal('answer'),true)
  assert.equal(stage.signal('answer'),false)
  assert.equal(stage.frame().actors.lead.roll,late.actors.lead.roll)
  const shock=stage.advance(.4).actors.lead
  assert.ok(shock.widen>1 && shock.browLeft>.9 && shock.smile===0)
  const laugh=stage.advance(1.4)
  assert.equal(laugh.line.text,'太好了！')
  assert.ok(laugh.actors.lead.smile>.9 && laugh.actors.lead.jaw>.75)
  const last=stage.advance(7)
  assert.equal(last.final,true)
  assert.ok(last.actors.partner.x<1 && last.actors.lead.size<1)
  assert.ok(laugh.actors.lead.size>1.5)
  assert.equal(last.line,null)
})

test('recasting preserves cue timing but changes the expression, replay clears overrides',()=>{
  const stage=make(),second=make({lead:WorkModel,partner:ChatModel})
  for(const player of [stage,second]){
    player.advance(8)
    player.signal('answer')
    player.advance(.5)
  }
  assert.equal(stage.frame().id,second.frame().id)
  assert.ok(stage.frame().actors.lead.widen>second.frame().actors.lead.widen)
  stage.set('lead',[{values:MoonActor.actions.lookAt(8,0)},{values:{gazeX:0},weight:.25}])
  assert.equal(stage.frame().actors.lead.gazeX,6)
  assert.notEqual(second.frame().actors.lead.gazeX,6)
  stage.set('lead',null)
  assert.equal(stage.frame().actors.lead.gazeX,0)
  stage.set('lead',{blinkLeft:1})
  stage.reset()
  assert.equal(JSON.stringify(stage.frame()),JSON.stringify(make().frame()))
})

test('frame parameters stay finite across every cue and at both scene boundaries',()=>{
  const stage=make()
  for(let i=0;i<1200;i++){
    if(i===509)stage.signal('answer')
    const f=stage.advance(1/60)
    for(const pose of [...Object.values(f.actors),f.camera]){
      for(const value of Object.values(pose))assert.ok(Number.isFinite(value))
    }
  }
  assert.ok(stage.frame().final)
})
