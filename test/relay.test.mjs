import {test} from 'node:test'
import assert from 'node:assert/strict'
import {sceneScore,playLength,scoreFor,ledger} from '../public/museum/score.mjs'
import {exhibits} from '../public/museum/collection.mjs'
import {readFile} from 'node:fs/promises'

test('each stop has timed bilingual dialogue before and after its own interaction',()=>{
  assert.equal(exhibits.length,17)
  for(const {id} of exhibits){
    const beats=sceneScore(id)
    const gates=beats.filter(b=>b.action)
    assert.equal(gates.length,['voyager','go','alex'].includes(id)?2:1,id)
    assert.ok(beats[0].text&&beats.at(-1).text,id)
    for(const beat of beats){
      if(beat.action)continue
      assert.ok(playLength(beat,false)>0&&playLength(beat,true)>0)
      if(beat.rest)continue
      assert.ok(beat.text.every(s=>s.trim()))
      assert.doesNotMatch(beat.text[1],/[\u4e00-\u9fff]/)
    }
  }
})
test('ELIZA responds only to the chosen sentence and returns to the shared scene',()=>{
  const sad=sceneScore('eliza',0),happy=sceneScore('eliza',1)
  const text=cues=>cues.map(c=>c.text?.[0]).join('')
  assert.match(text(sad),/孤单/)
  assert.doesNotMatch(text(sad),/高兴/)
  assert.match(text(happy),/高兴/)
  assert.doesNotMatch(text(happy),/孤单/)
  assert.deepEqual(sad.at(-1),happy.at(-1))
})
test('the notebook, the course and the equation stay in the story, separate from the archive',()=>{
  const words=id=>scoreFor(id).map(b=>b.text?.[0]).join('')
  assert.match(words('summer'),/纽厄尔.*一亿次比较.*月球.*回溯余次　1/)
  assert.match(words('dot'),/1986.*匹兹堡.*辛顿/)
  assert.match(words('attention'),/softmax.*一亿次比较.*沙泽尔.*值班员　0 人/)
  assert.doesNotMatch(exhibits.map(e=>e.note[0]).join(''),/值班员|回溯余次/)
})
test('a rewind is recorded only once even when browser storage is unavailable',()=>{
  const book=ledger()
  assert.equal(book.mark('chat'),true)
  assert.equal(book.mark('chat'),false)
  assert.equal(book.has('used'),false)
  assert.equal(book.mark('used'),true)
  assert.equal(book.mark('used'),false)
})
test('all entry links lead to the standard arrival',async()=>{
  const main=await readFile(new URL('../public/main.mjs',import.meta.url),'utf8')
  assert.doesNotMatch(main,/windowOpening|opening===|get\(['"]opening/)
  assert.match(main,/arrival\(letters\?identify:async\(\)=>\{\},depart,lens.guides.connect\)/)
})
