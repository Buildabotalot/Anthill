import test from 'node:test'
import assert from 'node:assert/strict'
import { powerUps, useful } from '../src/sim/content.ts'
import { stick, type Fighter } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'
import { sprint } from '../src/sim/minigames/sprint.ts'
import { tug } from '../src/sim/minigames/tug.ts'
import { snail } from '../src/sim/minigames/snail.ts'

const roster=(count:number):Fighter[]=>Array.from({length:count},(_,i)=>({
  id:String(i),speed:1,power:1,shield:0,lives:i?5:1
}))
for(const game of [sprint,tug])test(game.id+' gives Honeydew to its owner even in last place',()=>{
  for(const count of [2,3,4]){
    const fs=roster(count)
    const start=game.init(fs,5).scores!
    for(let i=1;i<=2;i++){
      powerUps.Honeydew(fs[0])
      const s=game.init(fs,5)
      assert.deepEqual(s.scores,{...start,0:start[0]+i})
    }
  }
})
test('Sprint and Tug reward a threefold lead once, before Honeydew',()=>{
  for(const game of [sprint,tug]){
    const fs=roster(4)
    fs[1].lives=2;fs[2].lives=3
    assert.deepEqual(game.init(fs,5).scores,{0:0,1:1,2:3,3:5})
    fs[0].lives=2
    powerUps.Honeydew(fs[3])
    assert.deepEqual(game.init(fs,5).scores,{0:0,1:0,2:1,3:4})
  }
})
const press=stick(0,0,true)
test('every seat gets a Soldier lead and a separate Growth spurt answer before expiry',()=>{
  for(const count of [2,3,4])for(let i=0;i<count;i++){
    const fs=roster(count),p=fs[i]
    p.power=1.25
    powerUps['Growth spurt'](p)
    const s=tug.init(fs,99)
    const start=s.scores![p.id]
    while(s.exchange<count&&!tug.over(s)){
      const cue=(index:number)=>index===s.exchange?s.call:s.answer
      const controls=Object.fromEntries(fs.map((p,index)=>[p.id,stick(0,0,!!cue(index)&&s.tick===cue(index)+15)]))
      tug.step(s,controls,DT)
    }
    assert.ok(s.tick<=480)
    assert.equal(s.scores![p.id]-start,count*3+2)
  }
})
test('timed speed and Scout stack, and an unsupported perk is never offered',()=>{
  assert.ok(!useful('sprint','Growth spurt')&&!useful('tug','Sugar rush'))
  for(const both of [false,true]){
    const fs=roster(2)
    fs[0].speed=1.12
    if(both)powerUps['Sugar rush'](fs[0])
    const s=sprint.init(fs,2)
    s.pulse=4;s.cue=4;s.tick=28
    sprint.step(s,{0:press},DT)
    assert.equal(s.scores![0],both?3:1)
    const d=snail.init(fs,2)
    d.ants[0].cooldown=0
    d.tick=d.next[0]+18
    snail.step(d,{0:press},DT)
    assert.equal(d.scores![0],both?5:4)
  }
})
