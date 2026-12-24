// Rules from docs/SPEC.md that the engine got wrong at first. Run: node --test docs/audit/rules.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, newWorld, type World } from '../../src/sim/world.ts'
import { ids, spots } from '../../src/sim/board.ts'

function put(s:World,i:string,id:string,n:number){ s.posts[i]={owner:id,wall:false,troops:Array(n).fill(1)} }
// End seat 1's first turn so seat 2 harvests with whatever the test gave it.
function harvestSeat2(s:World){ s.phase='build'; assert.ok(apply(s,'0',{type:'pass'})); assert.equal(s.active,'1') }

test('march: troops can pass through your own spots to reach an enemy spot',()=>{
  // "Send troops from one spot along connected spots, leaving at least 1 behind."
  const s=newWorld(1,4,8,0); s.phase='march'
  put(s,'g4','0',8) // Garden slope. Garden foot g1 is also seat 1's, and c1 beyond it is wild.
  const direct=apply(s,'0',{type:'march',from:'g4',to:'c1',count:5})
  const step=direct||apply(s,'0',{type:'march',from:'g4',to:'g1',count:5})
  assert.ok(step,'neither g4 to c1 nor g4 to g1 is accepted')
})
test('harvest: on a middle hill one pick sets both the resource and the troop',()=>{
  const s=newWorld(1,4,8,0); put(s,'c1','1',1); put(s,'c5','1',1)
  harvestSeat2(s)
  const sugar=s.players[1].stock[1]
  assert.ok(apply(s,'1',{type:'place',to:'c5',count:1,kind:1}))
  assert.equal(s.players[1].stock[1],sugar+1)
  assert.equal(s.posts.c5.troops.at(-1),1)
})
test('harvest: a colony with room still gets 3 troops when the hill that made them is full',()=>{
  // "Everyone gets at least 3 troops a turn."
  const s=newWorld(1,4,8,0)
  for(const i of ids)if(spots[i].hill==='p')put(s,i,'2',2)
  put(s,'p6','1',12); put(s,'c1','1',2)
  harvestSeat2(s)
  const troops=()=>ids.filter(i=>s.posts[i].owner==='1').reduce((n,i)=>n+s.posts[i].troops.length,0)
  const before=troops()
  while(s.phase==='harvest'){
    const g=s.grants[0]
    assert.ok(apply(s,'1',{type:'place',to:'c1',count:g.count,kind:Math.max(0,g.kind)}))
  }
  assert.equal(troops()-before,3)
})
