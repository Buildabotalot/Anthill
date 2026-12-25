import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DT } from '../src/sim/random.ts'
import { curl } from '../src/sim/minigames/curl.ts'

const pair=[5,4].map((lives,i)=>({id:String(i),speed:1,power:1,lives,shield:0}))

test('curling transfers momentum and a displaced crumb no longer scores',()=>{
  const s=curl.init(pair,1)
  assert.equal(s.sliders[0].left-s.sliders[1].left,1)
  s.stones.push({id:'1',x:0,y:-1.8,vx:0,vy:0},{id:'0',x:0,y:-.7,vx:0,vy:-.4})
  curl.step(s,{},DT)
  assert.ok(s.stones[0].vy<-.3)
  for(let i=0;i<60;i++)curl.step(s,{},DT)
  assert.equal(s.scores![1],0)
  assert.ok(s.scores![0]>0)
})
