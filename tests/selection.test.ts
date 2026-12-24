import assert from 'node:assert/strict'
import test from 'node:test'
import { Selection } from '../src/client/selection.ts'

test('species wrap in one step and a reversal keeps the current position and speed',()=>{
  const row=new Selection(6)
  row.choose(5,0,.7)
  assert.equal(row.index,5)
  const halfway=row.sample(.35)
  assert.equal(halfway.at,-.5)
  assert.ok(halfway.speed<0)
  row.choose(0,.35,.7)
  assert.deepEqual(row.sample(.35),halfway)
  assert.deepEqual(row.sample(1.1),{at:0,speed:0})
})
test('holding a direction keeps the row moving and leaves no queue on release',()=>{
  const row=new Selection(5)
  for(let i=0;i<25;i++){
    row.choose(row.index+1,i*.16,.7)
    assert.equal(row.index,(i+1)%5)
    assert.ok(row.sample(i*.16+.1).speed>0)
  }
  assert.deepEqual(row.sample(4.6),{at:25,speed:0})
  row.choose(1,5,0)
  assert.deepEqual(row.sample(5),{at:26,speed:0})
})
