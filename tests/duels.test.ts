import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { DT } from '../src/sim/random.ts'
import { stepDuel } from '../src/sim/mini.ts'
import { under } from '../src/sim/minigames/cookie.ts'
const entrants = Array.from({length:4}, (_,i) => ({
  id: String(i), lives: 5, speed: 1, power: 1, shield: 0, defender:i===1
}))
for (const g of Object.values(games)) {
  for (const seats of [2,3,4]) test(g.name+' replays '+seats+' fighters identically', () => {
    const a = g.init(entrants.slice(0,seats), 51)
    for (let n=0; n<36; n++) stepDuel(g,a,{})
    const b = JSON.parse(JSON.stringify(a))
    while (!g.over(a) && a.tick < 1801) { stepDuel(g,a,{}); stepDuel(g,b,{}) }
    assert.ok(g.over(a) && a.tick <= 1800)
    assert.deepEqual(a,b)
    assert.equal(g.result(a).ranking.length, seats)
    for (const h of Object.values(g.result(a).health)) assert.ok(h>=0 && h<=1)
  })
}
test('sumo dash, cooldown, ring loss and one second recovery', () => {
  const g = games.sumo, s = g.init(entrants, 44), p=s.ants[0]
  p.x=6.99; p.y=0
  g.step(s, {0:{x:1,y:0,a:true}}, DT)
  assert.equal(p.lives,4)
  assert.equal(p.cooldown,60)
  for(let n=0;n<59;n++) g.step(s,{},DT)
  assert.equal(p.respawn,1)
  g.step(s,{},DT)
  assert.equal(p.respawn,0)
  assert.ok(Math.hypot(p.x,p.y)<2 && s.radius<7)
  assert.equal(g.result(s).health[0],0.8)
  assert.equal(g.result(s).ranking[0],'1')
})
test('cookie cracks for 36 ticks, drops through both layers and respawns on safe ground', () => {
  const g=games.cookie, s=g.init(entrants,10), p=s.ants[0]
  g.step(s,{},DT)
  assert.equal(under(s,p.x,p.y,0)?.breaks,37)
  for(let i=0;i<35;i++)g.step(s,{},DT)
  assert.equal(p.layer,0)
  g.step(s,{},DT)
  assert.equal(p.layer,1)
  while(!p.respawn && s.tick<110)g.step(s,{},DT)
  assert.equal(p.lives,4)
  for(let i=0;i<60;i++)g.step(s,{},DT)
  assert.ok(under(s,p.x,p.y,p.layer))
})
test('cookie hop clears a collapsing hex',()=>{
  const g=games.cookie, s=g.init(entrants,11), p=s.ants[0]
  for(let i=0;i<35;i++)g.step(s,{},DT)
  for(let i=0;i<10;i++)g.step(s,{0:{x:1,y:0,a:true}},DT)
  assert.equal(p.layer,0)
  assert.ok(p.hop)
})
