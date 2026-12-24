import assert from 'node:assert/strict'
import test from 'node:test'
import { cap, spots } from '../src/sim/board.ts'
import { active, apply, newWorld } from '../src/sim/world.ts'
import { draft, lift, open, orders, planned, put, room, waiting } from '../src/client/placing.ts'

const opening=()=>newWorld(3,4,8,0)
// The first player also holds a hill that makes anything and one spot far away.
function spread(){
  const s=opening()
  for(const i of ['c1','c6','p1'])s.posts[i]={owner:'0',wall:false,troops:[0]}
  s.grants=[{hill:'g',count:3,kind:0,resources:0},{hill:'c',count:2,kind:-1,resources:1},{hill:'',count:1,kind:0,resources:0}]
  return s
}
test('Every new ant waits in the row and nothing changes until it is sent',()=>{
  const s=opening(),plan=draft(s),before=JSON.stringify(s)
  assert.equal(waiting(plan).length,s.grants.reduce((n,g)=>n+g.count,0))
  put(s,plan,'g1');put(s,plan,'g1');put(s,plan,'g6')
  assert.equal(planned(s,plan).posts.g1.troops.length,s.posts.g1.troops.length+2)
  assert.equal(JSON.stringify(s),before)
})
test('Undo takes back the last ant, and a dragged ant leaves its old spot',()=>{
  const s=opening(),plan=draft(s),first=put(s,plan,'g1')!
  put(s,plan,'g2')
  assert.equal(lift(plan)!.to,'')
  assert.equal(plan.down.length,1)
  put(s,plan,'g3',first)
  assert.deepEqual(plan.down.map(a=>a.to),['g3'])
  lift(plan)
  assert.equal(lift(plan),undefined)
})
test('Ants only go to the hill that made them, and full spots refuse',()=>{
  const s=spread(),plan=draft(s),[garden,,,compost,,any]=plan.ants
  assert.ok(room(s,plan,garden).every(i=>spots[i].hill==='g'))
  assert.deepEqual(room(s,plan,compost),['c1','c6'])
  assert.ok(room(s,plan,any).includes('p1'))
  assert.equal(put(s,plan,'p1',garden),null)
  assert.equal(put(s,plan,'p1'),any)
  s.posts.g1.troops=Array(cap-1).fill(0)
  assert.ok(put(s,plan,'g1',garden))
  assert.ok(!open(s,plan).includes('g1'))
})
test('What is sent matches the plan, in any order of placing',()=>{
  const s=spread(),plan=draft(s)
  for(const to of ['p1','c1','g2','g2','c6','g5'])assert.ok(put(s,plan,to))
  plan.kinds[1]=3
  const want=planned(s,plan),stock=active(s).stock[3]
  for(const a of orders(s,plan))assert.ok(apply(s,'0',a))
  assert.equal(s.phase,'march')
  for(const i of Object.keys(spots))assert.deepEqual(s.posts[i].troops,want.posts[i].troops)
  assert.equal(active(s).stock[3],stock+1)
})
test('Ants still in the row are placed for you when you go on',()=>{
  const s=spread(),plan=draft(s)
  put(s,plan,'g2');put(s,plan,'p1')
  for(const a of orders(s,plan))apply(s,'0',a)
  assert.equal(s.phase,'march')
  assert.equal(s.grants.length,0)
  const t=spread()
  t.grants=[{hill:'c',count:0,kind:-1,resources:2}]
  for(const a of orders(t,draft(t)))assert.ok(apply(t,'0',a))
  assert.equal(t.phase,'march')
})
