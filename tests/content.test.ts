const newWorld=(seed:number,count=4,rounds=8)=>setupWorld(seed,count,rounds,0)
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, neighbors, newWorld as setupWorld, tick } from '../src/sim/world.ts'
import { dominant, equip } from '../src/sim/content.ts'
import type { Fighter } from '../src/sim/mini.ts'

function setup(){
  const s=newWorld(12)
  s.phase='build';s.players[0].stock=[12,12,12,12]
  const buy=(build:string,to='',from='',kind=0)=>apply(s,'0',{type:'buy',build,to,from,kind})
  return {s,buy}
}
test('recruit respects resource type, ownership, cost and post capacity',()=>{
  const {s,buy}=setup()
  assert.ok(!buy('recruit','g1','',1)&&!buy('recruit','p1'))
  for(let n=0;n<6;n++)assert.ok(buy('recruit','g1'))
  assert.ok(!buy('recruit','g1'))
  s.players[0].stock[0]=20
  for(let n=0;n<4;n++)assert.ok(buy('recruit','g1'))
  assert.ok(!buy('recruit','g1'))
  assert.equal(s.players[0].stock[0],12)
})
test('wall once, rush once, two power-ups at most and no double spend',()=>{
  const {s,buy}=setup()
  assert.ok(buy('wall','g2')&&!buy('wall','g2'))
  assert.ok(buy('rush')&&!buy('rush'))
  assert.equal(s.fights,2)
  assert.ok(buy('power')&&buy('power')&&!buy('power'))
  assert.deepEqual(s.players[0].stock,[10,9,11,10])
})
test('dig only from owned foot to neighboring slope, bidirectional, limit four',()=>{
  const {s,buy}=setup()
  assert.ok(!buy('dig','s4','g1')&&!buy('dig','c5','g6')&&!buy('dig','c7','g1'))
  assert.ok(buy('dig','c5','g1')&&!buy('dig','c5','g1'))
  assert.ok(neighbors(s,'g1').includes('c5')&&neighbors(s,'c5').includes('g1'))
  assert.ok(buy('dig','c6','g1')&&buy('dig','c6','g2')&&buy('dig','c5','g2'))
  assert.ok(!buy('dig','c5','g3'))
})
test('pile choice consumed on duel, engineer shield, soldier power and scout speed',()=>{
  const {s}=setup()
  s.players[0].items=['Honeydew']
  s.phase='march';s.posts.g2.troops=[0,2,2,2,1]
  apply(s,'0',{type:'march',from:'g2',to:'w2',count:4})
  assert.ok(apply(s,'0',{type:'item',index:0}))
  for(let n=0;n<360;n++)tick(s)
  const [attack,defend]=s.battle!.arena!.ants
  assert.equal(attack.lives,6)
  assert.equal(attack.power,1.25)
  assert.equal(defend.shield,1)
  assert.equal(s.players[0].items.length,0)
  assert.equal(dominant([1,1,2]),1)
  const f:Fighter={id:'0',speed:1,lives:1,shield:0,power:1}
  equip(s,{id:'0',troops:[1],item:-1,from:'p1'},f)
  assert.equal(f.speed,1.12)
})
test('crumbs trade off turn, twice per round',()=>{
  const {s}=setup()
  s.players[1].ant.crumbs=9
  const trade=()=>apply(s,'1',{type:'trade',kind:3})
  assert.ok(trade()&&trade()&&!trade())
  assert.equal(s.players[1].stock[3],2)
})
