import {test} from 'node:test'
import assert from 'node:assert/strict'
import {performancePair,phrasing,duet} from '../public/duet.mjs'
import {Timeline} from '../public/time.mjs'
import {worldAt} from '../public/world.mjs'
import {cloudSample} from '../public/canvas-earth.mjs'

test('交接不重置视线、眨眼或呼吸，听者闭口，标点留白',()=>{
  const step=performancePair(),score=phrasing('对哦，还有你！')
  let before,eye=0,peaks=0,articulated=false
  for(let t=0;t<8000;t+=20){
    const i=Math.floor(t/2000)
    const elapsed=t%2000
    const pair=step({who:i%2?'work':'chat',score,elapsed,dt:20,index:i})
    const speaker=pair[i%2]
    assert.equal(pair[1-i%2].jaw,0)
    if(elapsed>score.tail+60)assert.equal(speaker.jaw,0)
    if(elapsed===480)assert.equal(speaker.jaw,0)
    if(speaker.jaw>.3)articulated=true
    if(pair[0].blink>.9&&eye<=.9)peaks++
    eye=pair[0].blink
    if(before)for(const [j,p] of pair.entries()){
      assert.ok(Math.abs(p.gazeX-before[j].gazeX)<2.6)
      assert.ok(Math.abs(p.breath-before[j].breath)<.025)
      assert.ok(Math.abs(p.smile-before[j].smile)<.07)
      assert.ok(Math.abs(p.blink-before[j].blink)<.36)
    }
    before=pair
  }
  assert.ok(articulated&&peaks>=2)
  const still=duet({getContext(){assert.fail()}},true)
  still()
})

test('来回拖动 3.5 日时间尺，云层随所选时刻同向移动并准确复位',()=>{
  const now=Date.UTC(2026,11,31,15),at=Date.UTC(2026,11,30,4,20)
  const line=new Timeline(Date.UTC(1956,5,1)).seek(at,now)
  const positions=[]
  for(let i=0;i<=48;i++){
    const px=i===0?0:(i-1)%24<12?1:-1
    line.move(px,now,i*16.67,86400000*3.5/360)
    const a=worldAt(line.read(now)).cloud
    if(i)assert.equal(Math.sign(a-positions.at(-1)),px)
    positions.push(a)
    if(i>12)assert.equal(a,positions[12-Math.abs(12-i%24)])
  }
  assert.equal(line.read(now),at)
})
test('云图在经度接缝两侧和南北极连续采样',()=>{
  const img={data:[0,0,0,0,100,0,0,0,80,0,0,0,180,0,0,0],w:2,h:2}
  assert.equal(cloudSample(img,0,0),50)
  assert.equal(cloudSample(img,1,0),50)
  assert.equal(cloudSample(img,-1,1),130)
  assert.equal(cloudSample(img,.5,.5),90)
  assert.ok(Math.abs(cloudSample(img,-.001,.5)-cloudSample(img,.001,.5))<1)
})
