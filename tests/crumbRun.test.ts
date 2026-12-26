import assert from 'node:assert/strict'
import test from 'node:test'
import { idle,stick } from '../src/sim/mini.ts'
import { crumb } from '../src/sim/minigames/crumb.ts'
import { DT } from '../src/sim/random.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))

test('a straight run builds speed and a small correction keeps it',()=>{
  const s=crumb.init(pair,17)
  s.food=[]
  const p=s.ants[0]
  const right=stick(1,0)
  for(let i=0;i<16;i++)crumb.step(s,{0:right},DT)
  assert.ok(p.vx>10)
  crumb.step(s,{0:stick(1,.02)},DT)
  assert.equal(s.runTicks[0],12)
  crumb.step(s,{0:stick(0,-1)},DT)
  assert.equal(s.runTicks[0],0)
  crumb.step(s,{0:stick(0,-1)},DT)
  assert.equal(s.runTicks[0],1)
  crumb.step(s,{0:idle},DT)
  assert.equal(s.runTicks[0],0)
})

test('carriers can pick up and bank at the edge of their reach',()=>{
  const s=crumb.init(pair,26)
  const p=s.ants[0]
  p.x=p.y=0
  s.food=[{x:1.4,y:0,value:1,ready:0},{x:1.5,y:0,value:1,ready:0}]
  crumb.step(s,{},DT)
  assert.equal(s.bags[0].length,1)
  assert.equal(s.food.length,1)
  p.x=p.start[0]+2
  p.y=p.start[1]
  crumb.step(s,{},DT)
  assert.equal(s.bags[0].length,1)
  p.x-=.1
  crumb.step(s,{},DT)
  assert.equal(s.bags[0].length,0)
  assert.equal(s.scores![0],5)
})
