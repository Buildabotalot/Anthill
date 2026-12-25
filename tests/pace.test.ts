import assert from 'node:assert/strict'
import test from 'node:test'
import {update} from '../src/sim/bots.ts'
import {apply, joinOptions, newWorld, tick, turnTicks} from '../src/sim/world.ts'

test('solo planning can wait indefinitely and the room clock still expires',()=>{
  const s=newWorld(1,2,5,0)
  for(let i=0;i<5000;i++)update(s,['0'])
  assert.equal(s.remaining,turnTicks)
  assert.equal(s.turn,1)
  for(let i=0;i<turnTicks;i++)update(s,['0','1'])
  assert.equal(s.turn,2)
})
function battle(seed:number){
  const s=newWorld(seed,4,8,0)
  s.turn=5;s.phase='march';s.intro=0
  s.posts.g2.troops=[0,0,0,0,0]
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:4}))
  return s
}
test('a bot fight resolves on the board in about three seconds with the same winner and survivors',()=>{
  for(let seed=0;seed<8;seed++){
    const fast=battle(seed),normal=structuredClone(fast)
    let frames=0
    while(fast.battle&&frames<190){update(fast,['1']);frames++}
    assert.ok(!fast.battle)
    assert.ok(frames<190&&frames>60)
    while(normal.battle)tick(normal)
    assert.deepEqual(fast.last,normal.last)
    assert.deepEqual(fast.posts,normal.posts)
    assert.equal(fast.seed,normal.seed)
  }
})
test('a human defender or potential joiner gets all six seconds',()=>{
  const s=battle(12),owner=s.posts.w2.owner
  update(s,[owner])
  assert.equal(s.timer,359)
  const t=battle(13)
  t.posts.w6.owner='1';t.posts.w6.troops=[0,0,0]
  t.posts.w4.owner='1';t.posts.w4.troops=[0,0,0]
  t.posts.w5.owner='1';t.posts.w5.troops=[0,0,0]
  const choices=joinOptions(t,'1')
  assert.ok(choices.length)
  for(let i=0;i<359;i++)update(t,['1'])
  assert.equal(t.timer,1)
  assert.ok(apply(t,'1',{type:'join',from:choices[0],to:'w2',count:1}))
  update(t,['1'])
  assert.equal(t.phase,'dive')
  assert.ok(!t.battle!.automatic)
})
test('long bot shopping trips and repeated fights fit within about eight seconds',()=>{
  for(const seed of [1,2,3,4]){
    const s=newWorld(seed)
    let frames=0
    while(!s.winner){
      const turn=s.turn
      update(s,[])
      assert.ok(++frames<=510,'bot exceeded 8.5 seconds on turn '+turn)
      if(s.turn!==turn)frames=0
    }
  }
})
