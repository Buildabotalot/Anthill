import assert from 'node:assert/strict'
import test from 'node:test'
import {apply, neighbors, newWorld} from '../src/sim/world.ts'
import {marches,danger,expected,rankTarget} from '../src/client/marches.ts'

test('a target chooses its strongest legal neighbor and uses the same losses as the board',()=>{
  const s=newWorld(1,4,8,0,[])
  s.phase='march'
  s.posts.g1.troops=Array(7).fill(1);s.attacks=2
  const moves=marches(s)
  assert.ok(!moves.has('w2'))
  const m=moves.get('c1')!
  s.people=[s.active]
  assert.equal(m.from,'g1')
  assert.equal(m.max,6)
  assert.deepEqual(expected(s,m,6),{attack:5,defend:1,say:'You’re ahead',win:'The spot is yours, 1 ant lost at most',lose:'3 ants lost, the other 3 come home'})
  s.posts.c1.owner=s.active
  s.posts.g1.troops=Array(8).fill(1)
  s.posts.c1.troops=Array(6).fill(1)
  assert.equal(marches(s).get('c5')!.from,'c1')
  assert.equal(marches(s,'g1').get('c5')!.from,'g1')
})
test('attack previews include walls and uphill defense, while moves respect capacity',()=>{
  const s=newWorld(1,4,8,0)
  s.turn=5;s.phase='march'
  s.posts.g2.troops=Array(7).fill(0)
  s.posts.w2.wall=true
  const moves=marches(s),m=moves.get('w2')!
  assert.ok(moves.has(rankTarget(s,moves)))
  assert.equal(m.from,'g2')
  const odds=(n:number)=>{const {attack,defend,say}=expected(s,m,n);return [attack,defend,say]}
  assert.deepEqual(odds(2),[5,6,'You’re behind'])
  assert.deepEqual(odds(6),[5,3,'You’re ahead'])
  s.phase='regroup'
  s.posts.g1.troops=Array(11).fill(1)
  assert.equal(marches(s).get('g1')!.max,1)
  s.posts.g1.troops.push(1)
  assert.ok(!marches(s).has('g1'))
})
test('a warning counts the most ants one rival can march at a spot',()=>{
  const s=newWorld(1,4,8,0)
  for(const p of Object.values(s.posts)){p.owner='';p.troops=[0]}
  const own=(id:string,owner:string,n:number)=>{s.posts[id].owner=owner;s.posts[id].troops=Array(n).fill(0)}
  own('c1','0',2)
  assert.deepEqual(danger(s,'c1'),{count:-1,id:''})
  own('g1','1',3)
  assert.deepEqual(danger(s,'c1'),{count:2,id:'1'})
  // A bigger army behind the first can march through it, unless someone else holds the way.
  const behind=neighbors(s,'g1').find(i=>i!=='c1'&&!neighbors(s,'c1').includes(i))!
  own(behind,'1',9)
  assert.deepEqual(danger(s,'c1'),{count:8,id:'1'})
  own('g1','2',3)
  assert.deepEqual(danger(s,'c1'),{count:2,id:'2'})
})

test('a winnable crown beats a larger advantage on a wild foot, but a hopeless one does not',()=>{
  const s=newWorld(1,4,8,0)
  s.phase='march';s.active='0';s.turn=9;s.people=['0','1']
  s.posts.g5={owner:'0',troops:Array(7).fill(0),wall:false}
  s.posts.g6={owner:'1',troops:[1,1],wall:false}
  s.posts.c1={owner:'',troops:[0],wall:false}
  const moves=new Map([
    ['c1',{from:'g1',to:'c1',min:1,max:7}],
    ['g6',{from:'g5',to:'g6',min:1,max:6}]
  ])
  assert.equal(rankTarget(s,moves),'g6')
  moves.get('g6')!.max=1
  s.posts.g6.troops=Array(7).fill(0)
  assert.equal(rankTarget(s,moves),'c1')
})
