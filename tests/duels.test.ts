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
    const b = g.init(entrants.slice(0,seats), 51)
    for(let n=0;n<36;n++)stepDuel(g,b,{})
    assert.deepEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)))
    while (!g.over(a) && a.tick < 2101) { stepDuel(g,a,{}); stepDuel(g,b,{}) }
    assert.ok(g.over(a) && a.tick <= 2100)
    assert.deepEqual(a,b)
    assert.equal(g.result(a).ranking.length, seats)
    for (const h of Object.values(g.result(a).health)) assert.ok(h>=0 && h<=1)
  })
}
test('sumo dash, cooldown, ring loss and one second recovery', () => {
  const g = games.sumo, s = g.init(entrants, 44), p=s.ants[0]
  p.x=6.99; p.y=0
  g.step(s, {0:{x:1,y:0,a:true}}, DT)
  assert.equal(p.cooldown,60)
  assert.equal(p.lives,5)
  for(let n=0;n<90&&!p.respawn;n++)g.step(s,{},DT)
  assert.equal(p.lives,4)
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
  for(let i=0;i<9;i++)g.step(s,{},DT)
  assert.equal(p.layer,1)
  while(!p.respawn && s.tick<180)g.step(s,{},DT)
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
test('mass, impact speed and a glancing contact change physical momentum',()=>{
  function hit(mass:number,v:number,offset:number){
    const g=games.sumo
    const s=g.init([{...entrants[0]},{...entrants[1],mass}],1)
    const [a,b]=s.ants
    a.x=-1.32;a.y=offset;a.vx=v;a.dash=8;b.x=b.y=0
    for(let i=0;i<4;i++)g.step(s,{},DT)
    return b
  }
  assert.ok(hit(1,12,0).vx>hit(2,12,0).vx)
  assert.ok(hit(1,12,0).vx>hit(1,6,0).vx)
  assert.ok(Math.abs(hit(1,12,.45).vy)>.1)
})
test('leg force reaches cruising speed gradually and brakes within one body length',()=>{
  for(const game of Object.values(games)){
    const s=game.init(entrants.slice(0,2),9), p=s.ants[0]
    p.x=p.y=0
    const top=game.id==='sumo'?5.9:4.8
    for(let j=0;j<18;j++){
      game.step(s,{0:{x:1,y:0,a:false}},DT)
      if(j===4)assert.ok(p.vx<top*.9)
    }
    assert.ok(p.vx>top*.9)
    const x=p.x
    for(let j=0;j<12;j++)game.step(s,{},DT)
    assert.ok(Math.abs(p.vx)<.01&&p.x-x<1.3)
  }
})
test('a tied cookie finish allows a final fall, with a hard 35 second limit',()=>{
  const g=games.cookie,s=g.init(entrants.slice(0,2),24)
  s.tick=1800
  assert.equal(g.over(s),false)
  s.ants[0].lives--
  assert.equal(g.over(s),true)
  s.ants[1].lives--
  s.tick=2100
  assert.equal(g.over(s),true)
  assert.equal(g.result(s).ranking[0],'1')
})
