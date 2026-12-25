import assert from 'node:assert/strict'
import test from 'node:test'
import { landing, pose, toss } from '../src/sim/minigames/toss.ts'
import { idle, stepDuel, stick } from '../src/sim/mini.ts'

const roster=[5,3].map((lives,i)=>({id:String(i),speed:1,power:1,lives,shield:0}))

test('Cap Toss takes one cap per release and only scores when it stops',()=>{
  const s=toss.init(roster,14)
  const d=s.discs[0]
  assert.deepEqual(s.discs.map(p=>p.left),[5,3])
  for(let n=0;n<36;n++)stepDuel(toss,s,{0:stick(0,0,true),1:idle})
  const preview=landing(s,0),held=pose(s,0)
  assert.equal(d.left,5)
  stepDuel(toss,s,{0:idle,1:idle})
  assert.equal(d.left,4)
  assert.ok(Math.hypot(d.x-preview.x,d.y-preview.y)<.08)
  let last=pose(s,0)
  assert.deepEqual(last,held)
  for(let n=0;n<80&&d.age>=0;n++){
    assert.equal(s.scores![0],0)
    stepDuel(toss,s,{0:idle,1:idle})
    if(d.age<0)break
    const next=pose(s,0)
    assert.ok(next.height>=0&&Math.hypot(next.x-last.x,next.y-last.y)<.4)
    last=next
  }
  assert.ok(d.best&&s.scores![0]>0)
  assert.equal(toss.result(s).ranking[0],'0')
  const score=s.scores![0]
  stepDuel(toss,s,{0:stick(-1,0,true),1:idle})
  for(let n=0;n<75;n++)stepDuel(toss,s,{0:idle,1:idle})
  assert.equal(s.scores![0],score)
})

test('a pull back to the left throws right and the last flight finishes on the clock',()=>{
  const s=toss.init(roster,77)
  s.tick=toss.seconds*60-66
  stepDuel(toss,s,{0:stick(-.6,.8,true),1:idle})
  const d=s.discs[0]
  assert.ok(d.x>s.ants[0].x&&d.y<s.ants[0].y)
  while(!toss.over(s))stepDuel(toss,s,{0:idle,1:idle})
  assert.ok(d.best)
  assert.equal(s.tick,16*60)
})
