import test from 'node:test'
import assert from 'node:assert/strict'
import { arena, result } from '../src/sim/mini.ts'
import { duelResult } from '../src/client/duelResult.ts'

test('the tie explanation follows the actual life or score ranking',()=>{
  const fs=[5,5,5].map((lives,i)=>({id:String(i),speed:1,power:1,shield:0,lives,defender:i===2,troops:8-i}))
  const s=arena(fs,12,7)
  const explain=()=>duelResult(s,result(s).ranking,id=>'Seat '+id)
  assert.deepEqual(explain(),{title:'Seat 2 wins',detail:'Tied at 5 lives. The defender wins ties'})
  s.scores={0:7,1:7,2:6}
  assert.deepEqual(explain(),{title:'Seat 1 wins',detail:'Tied at 7 points. The smaller army wins ties'})
  s.scores[2]=8
  assert.equal(explain().detail,'')
  s.scores[2]=7
  s.ants[2].defender=false
  assert.equal(explain().title,'Draw')
})
