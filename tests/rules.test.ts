import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, destinations, lives, neighbors, newWorld, type World } from '../src/sim/world.ts'
import { ids, spots } from '../src/sim/board.ts'

function put(s:World,i:string,id:string,n:number){ s.posts[i]={owner:id,wall:false,troops:Array(n).fill(1)} }
// End seat 1's first turn so seat 2 harvests with whatever the test gave it.
function harvestSeat2(s:World){ s.phase='build'; assert.ok(apply(s,'0',{type:'pass'})); assert.equal(s.active,'1') }

test('march: troops can pass through your own spots to reach an enemy spot',()=>{
  // "Send troops from one spot along connected spots, leaving at least 1 behind."
  const s=newWorld(1,4,8,0); s.phase='march'
  put(s,'g4','0',8) // Garden slope. Garden foot g1 is also seat 1's, and c1 beyond it is wild.
  assert.ok(apply(s,'0',{type:'march',from:'g4',to:'c1',count:5}))
  assert.deepEqual(s.players[0].ant.route,['g4','g1','c1'])
  assert.equal(s.posts.g1.troops.length,2)
  assert.equal(s.posts.c1.owner,'0')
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

test('march stops at the first rival, and the final edge sets the uphill bonus',()=>{
  const s=newWorld(12,4,8,0)
  s.turn=5;s.phase='march'
  put(s,'g6','0',8)
  put(s,'c1','0',2)
  put(s,'c5','1',5)
  assert.ok(!destinations(s,'g6').includes('c7'))
  assert.ok(apply(s,'0',{type:'march',from:'g6',to:'c5',count:5}))
  assert.equal(lives(s,s.battle!.armies[1]),6)
})
test('puddles close both direct crossings only with three players',()=>{
  for(const count of [2,3,4]){
    const s=newWorld(19,count,8,0)
    s.turn=count+1
    for(const [a,b] of [['g2','w2'],['p2','s2']]){
      assert.equal(neighbors(s,a).includes(b),count!==3)
      assert.equal(neighbors(s,b).includes(a),count!==3)
    }
    assert.ok(neighbors(s,'g1').includes('c1'))
    assert.equal(destinations(s,'g4').includes('w2'),count!==3)
  }
})
test('orders are seeded permutations, stable across rounds and independent of seat rotation',()=>{
  const orders=new Set<string>()
  for(let seed=0;seed<80;seed++){
    const s=newWorld(seed)
    assert.deepEqual(s.order,newWorld(seed).order)
    assert.deepEqual([...s.order].sort(),['0','1','2','3'])
    orders.add(s.order.join(''))
    for(let i=0;i<8;i++){
      assert.equal(s.active,s.order[i%4])
      s.phase='build'
      assert.ok(apply(s,s.active,{type:'pass'}))
    }
  }
  assert.ok(orders.size>12)
})

test('truce blocks rival orders and overrun attempts only in round one for 3–4 players',()=>{
  for(const n of [2,3,4]){
    const s=newWorld(13,n,8,0)
    s.phase='march'
    put(s,'g1','0',9)
    put(s,'c1','1',2)
    const attack={type:'march',from:'g1',to:'c1',count:7} as const
    assert.ok(destinations(s,'g1').includes('b3'))
    assert.equal(destinations(s,'g1').includes('c1'),n===2)
    assert.equal(apply(s,'0',attack),n===2)
    if(n===2)continue
    assert.equal(s.posts.g1.troops.length,9)
    s.turn=n
    assert.equal(apply(s,'0',attack),false)
    s.turn=n+1
    assert.ok(apply(s,'0',attack))
  }
})
