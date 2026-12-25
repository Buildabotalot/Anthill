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
