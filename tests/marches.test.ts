import assert from 'node:assert/strict'
import test from 'node:test'
import {apply, newWorld} from '../src/sim/world.ts'
import {marches,expected,rankTarget} from '../src/client/marches.ts'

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
  assert.deepEqual(expected(s,m,6),['Mini game, you’re ahead','5 lives to 1. Win and 1 at most fall, lose and 3 fall.'])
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
  assert.match(expected(s,m,2).join(' '),/behind.*5 lives to 6/)
  assert.match(expected(s,m,6).join(' '),/ahead.*5 lives to 3/)
  s.phase='regroup'
  s.posts.g1.troops=Array(11).fill(1)
  assert.equal(marches(s).get('g1')!.max,1)
  s.posts.g1.troops.push(1)
  assert.ok(!marches(s).has('g1'))
})
