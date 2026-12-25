import test from 'node:test'
import assert from 'node:assert/strict'
import { tunnelClock, tunnels } from '../src/sim/minigames/tunnels.ts'
import { idle, stick, stepDuel } from '../src/sim/mini.ts'
const roster=[5,4,3,1].map((lives,i)=>({id:String(i),lives,power:1,speed:1,shield:0,defender:i===1}))
const left=stick(-1,0),right=stick(1,0),up=stick(0,-1)

test('no inputs leak before the bell, then only unique picks score',()=>{
  const a=tunnels.init(roster,12),b=tunnels.init(roster,12)
  for(let i=0;i<239;i++){
    stepDuel(tunnels,a,{0:left,1:right,2:up,3:right})
    stepDuel(tunnels,b,{0:idle,1:idle,2:left,3:left})
  }
  assert.deepEqual(a,b)
  assert.deepEqual(a.scores,{0:4,1:3,2:2,3:0})
  stepDuel(tunnels,a,{0:up,1:left,2:right,3:up})
  assert.deepEqual(a.picks,[1,0,2,1])
  assert.deepEqual(a.banked,[0,a.prizes[0],a.prizes[2],0])
  assert.deepEqual(a.scores,{0:4,1:3+a.prizes[0],2:2+a.prizes[2],3:0})
})

test('every round allows four full seconds and tied scores favor the defender',()=>{
  const s=tunnels.init(roster.slice(0,2).map(p=>({...p,lives:5})),13)
  let count=0
  while(!tunnels.over(s)&&s.tick<2016){
    const phase=s.tick%288
    assert.equal(tunnelClock(s.tick).remaining,Math.max(0,240-phase))
    stepDuel(tunnels,s,{0:right,1:right})
    if(s.tick%288===240){
      count++
      assert.deepEqual([...s.prizes].sort(),[1,2,3])
      assert.deepEqual(s.banked,[0,0])
    }
  }
  assert.ok(tunnels.over(s))
  assert.equal(count,7)
  assert.equal(s.tick,60*tunnels.seconds)
  assert.deepEqual(tunnels.result(s),{ranking:['1','0'],health:{0:0,1:.2}})
})
