import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { stepDuel } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'
const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))

test('jumping over the hose saves a life, then both start planted again',()=>{
  const g=games.hose,s=g.init(pair,9)
  while(!s.round!.rest&&s.tick<100)g.step(s,{0:{x:0,y:0,a:s.tick===30}},DT)
  assert.equal(s.round!.winner,'0')
  assert.equal(s.ants[1].lives,4)
  while(s.round!.rest)stepDuel(g,s,{})
  assert.ok(s.ants.every(p=>!p.respawn&&!p.cooldown&&!p.height))
})

test('a berry follows its advertised arc, cracks cover, and a fresh round restores it',()=>{
  const g=games.berry,s=g.init(pair,23) as import('../src/sim/minigames/berry.ts').Berry
  const p=s.ants[0]
  for(let i=0;i<3;i++){
    s.shots.push({x:3,y:3,from:{x:0,y:5},id:p.id,age:26})
    g.step(s,{},DT)
    assert.equal(s.cubes[3].hp,2-i)
  }
  const q=s.ants[1];q.safe=0
  s.shots.push({x:q.x,y:q.y,from:{x:0,y:5},id:p.id,age:26})
  g.step(s,{},DT)
  assert.equal(q.lives,4)
  while(s.round!.rest)g.step(s,{},DT)
  assert.equal(s.cubes[3].hp,3)
  assert.equal(s.shots.length,0)
})
