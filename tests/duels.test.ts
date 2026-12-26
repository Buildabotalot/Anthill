import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { DT } from '../src/sim/random.ts'
import { blend, remember } from '../src/client/blend.ts'
import { release } from '../src/sim/physics.ts'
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
    const limit = a.round ? 7200 : 2100
    while (!g.over(a) && a.tick <= limit) { stepDuel(g,a,{}); stepDuel(g,b,{}) }
    assert.ok(g.over(a) && a.tick <= limit)
    assert.deepEqual(a,b)
    assert.equal(g.result(a).ranking.length, seats)
    for (const h of Object.values(g.result(a).health)) assert.ok(h>=0 && h<=1)
  })
}
test('Sumo waits for the last survivor, then resets everyone on a fresh cap', () => {
  const g = games.sumo, s = g.init(entrants, 44), p=s.ants[0]
  p.x=6.99; p.y=0
  g.step(s, {0:{x:1,y:0,a:true}}, DT)
  assert.equal(p.cooldown,60)
  assert.equal(p.lives,5)
  for(let n=0;n<90&&!p.respawn;n++)g.step(s,{},DT)
  assert.equal(p.lives,4)
  for(let n=0;n<70;n++)g.step(s,{},DT)
  assert.ok(p.respawn&&p.landed&&p.height<=-3.45)
  assert.equal(s.round!.n,1)
  for(const q of s.ants.slice(1,3))Object.assign(q,{x:8,height:-3.4,falling:true,vh:-8})
  Object.assign(s.ants[3],{x:0,y:0,height:0,falling:false,vx:0,vy:0})
  g.step(s,{},DT)
  assert.equal(s.round!.winner,'3')
  assert.deepEqual(s.ants.map(a=>a.lives),[4,4,4,5])
  while(s.round!.rest)g.step(s,{},DT)
  assert.equal(s.round!.n,2)
  assert.equal(s.radius,7)
  assert.deepEqual(s.rock,{x:0,z:0,vx:0,vz:0})
  for(const a of s.ants){
    assert.deepEqual([a.x,a.y],a.start)
    assert.deepEqual([a.vx,a.vy,a.height,a.cooldown,a.dash,a.respawn],[0,0,0,0,0,0])
    assert.ok(!a.landed&&!a.falling&&!a.pressed)
  }
  release(s)
})
test('simultaneous Sumo exits replay without a life loss, even on the final life',()=>{
  const g=games.sumo,s=g.init(entrants.slice(0,2).map(p=>({...p,lives:1})),8)
  s.ants.forEach((a,i)=>Object.assign(a,{x:i?9:-9,y:0,height:0,falling:true,vh:i?-4:-1}))
  for(let n=0;n<90&&!s.round!.rest;n++){
    stepDuel(g,s,{})
    assert.ok(!g.over(s))
  }
  assert.ok(s.round!.rest)
  assert.deepEqual(s.ants.map(a=>a.lives),[1,1])
  assert.ok(s.ants.every(a=>a.landed))
  while(s.round!.rest)stepDuel(g,s,{})
  assert.equal(s.round!.n,1)
  assert.ok(s.round!.ready)
  release(s)
})
test('cookie holds for 3.5 seconds, then cracks and loses its rim',()=>{
  const g=games.cookie,s=g.init(entrants,10),p=s.ants[0]
  assert.ok(s.tiles.every(t=>t.layer===0))
  for(let i=0;i<190;i++)g.step(s,{},DT)
  assert.equal(under(s,p.x,p.y,0)?.breaks,210)
  for(let i=0;i<19;i++)g.step(s,{},DT)
  assert.ok(s.tiles.every(t=>!t.breaks||t.breaks>s.tick))
  g.step(s,{},DT)
  assert.equal(under(s,p.x,p.y,0),undefined)
  // Standing on a broken hex drops you. Keep the others up to see the rim go.
  while((!p.respawn||s.tick<260)&&s.tick<300){
    for(const q of s.ants)if(q!==p)Object.assign(q,{x:0,y:0,height:3,vh:0,falling:false,edge:0})
    g.step(s,{},DT)
  }
  assert.equal(p.lives,4)
  assert.equal(s.tiles.filter(t=>t.breaks===260).length,30)
  release(s)
})
test('cookie lunge clears a collapsing hex in the requested direction',()=>{
  const g=games.cookie, s=g.init(entrants,11), p=s.ants[0]
  for(let i=0;i<207;i++)g.step(s,{},DT)
  g.step(s,{0:{x:1,y:0,a:true}},DT)
  assert.ok(p.vx>8&&p.hop)
  for(let i=0;i<10;i++)g.step(s,{0:{x:1,y:0,a:true}},DT)
  assert.ok(p.height>.4&&!p.falling)
  release(s)
})
test('mass, impact speed and a glancing contact change physical momentum',()=>{
  function hit(mass:number,v:number,offset:number){
    const g=games.sumo
    const s=g.init([{...entrants[0]},{...entrants[1],mass}],1)
    const [a,b]=s.ants
    a.x=-2.04;a.y=offset;a.vx=v;a.dash=8;b.x=b.y=0
    a.facing=Math.PI/2;b.facing=-Math.PI/2
    for(let i=0;i<4;i++)g.step(s,{},DT)
    return b
  }
  assert.ok(hit(1,12,0).vx>hit(2,12,0).vx)
  assert.ok(hit(1,12,0).vx>hit(1,6,0).vx)
  assert.ok(Math.abs(hit(1,12,.45).vy)>.1)
})
test('leg force reaches cruising speed gradually and brakes within one body length',()=>{
  for(const game of [games.sumo,games.cookie]){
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
test('the last ant standing keeps its lives, and everyone starts again on a fresh cookie',()=>{
  const g=games.cookie,s=g.init(entrants.slice(0,3),24),[a,b,c]=s.ants
  const fall=(p:typeof a)=>{Object.assign(p,{falling:true,height:-3.4,vh:-9});g.step(s,{},DT)}
  for(const t of s.tiles)t.breaks=1e6
  fall(a)
  assert.deepEqual(s.ants.map(p=>p.lives),[4,5,5]);assert.equal(s.round!.rest,0)
  for(let i=0;i<120;i++)g.step(s,{},DT)
  assert.ok(a.respawn>0,'a fallen ant waits for the round to end')
  fall(c)
  assert.deepEqual(s.ants.map(p=>p.lives),[4,5,4]);assert.equal(s.round!.winner,b.id)
  for(let i=0;i<75;i++)g.step(s,{},DT)
  assert.equal(s.round!.n,2)
  assert.ok(s.tiles.every(t=>!t.breaks)&&s.ants.every(p=>!p.respawn&&Math.hypot(p.x-p.start[0],p.y-p.start[1])<.2))
  a.lives=c.lives=1;for(const t of s.tiles)t.breaks=1e6
  fall(a);assert.ok(!g.over(s));fall(c);assert.ok(g.over(s))
  assert.deepEqual(g.result(s).ranking[0],b.id)
  release(s)
})
test('when the last two fall together the defender keeps its life, and with no defender nobody pays',()=>{
  for(const defended of [true,false]){
    const g=games.cookie,s=g.init(entrants.slice(0,2).map((p,i)=>({...p,defender:defended&&i===1})),24)
    s.ants.forEach((p,i)=>Object.assign(p,{x:i*4-2,y:0,falling:true,height:-3.4,vh:-9}))
    g.step(s,{},DT)
    assert.deepEqual(s.ants.map(p=>p.lives),defended?[4,5]:[5,5])
    assert.ok(s.round!.rest>0)
    release(s)
  }
})

test('a late rim recovery cannot steer through the cap, but an early one saves the ant',()=>{
  for(const delay of [1,6]){
    const g=games.sumo,s=g.init(entrants.slice(0,2),3),[p,q]=s.ants
    p.x=5;p.y=q.y=0;q.x=-3
    let past=0
    for(let i=0;i<120&&p.lives===5;i++){
      g.step(s,{0:{x:past<delay?1:-1,y:0,a:false}},DT)
      if(p.x>s.radius)past++
      if(!p.falling&&!p.respawn)assert.ok(p.x-s.radius<=.6)
      if(p.falling&&p.height<-.1)assert.ok(p.x>=s.radius)
      if(past&&!p.falling&&p.x<s.radius-.5)break
    }
    assert.equal(p.lives,delay===1?5:4)
    release(s)
  }
})

test('a repeated shove settles into contact instead of a sequence of bounces',()=>{
  const s=games.sumo.init(entrants.slice(0,2),8),[a,b]=s.ants
  a.x=-1.5;b.x=1.5;a.y=b.y=0
  for(let i=0;i<180;i++){
    games.sumo.step(s,{0:{x:1,y:0,a:false},1:{x:-1,y:0,a:false}},DT)
    if(i>75){
      assert.ok(Math.abs(b.x-a.x-2.02)<.05)
      assert.equal(a.stun+b.stun,0)
    }
  }
  release(s)
})

test('a direct cookie landing separates the two ants and returns both to the floor',()=>{
  const s=games.cookie.init(entrants.slice(0,2),7),[a,b]=s.ants
  a.x=a.y=b.x=b.y=0;a.height=1.4;a.vh=-4
  for(const t of s.tiles)t.breaks=1e6
  let bounced=false
  for(let i=0;i<130;i++){
    games.cookie.step(s,{},DT)
    if(a.vh>1)bounced=true
  }
  assert.ok(bounced)
  assert.ok(Math.hypot(b.x,b.y)>.2,"landing should shove the lower ant")
  assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>1.2)
  assert.ok(Math.abs(a.height)+Math.abs(b.height)<.05)
  release(s)
})

test('a head-on dash rolls around the impact axis and rights the body without a snap',()=>{
  const s=games.sumo.init(entrants.slice(0,2),7),[a,b]=s.ants
  a.x=-3;b.x=3;a.y=b.y=0
  let inverted=false,previous={x:0,y:0,z:0,w:1}
  for(let i=0;i<55;i++){
    remember(null,s)
    games.sumo.step(s,i<14?{0:{x:1,y:0,a:i===4},1:{x:-1,y:0,a:i===4}}:{},DT)
    const raw=a.tilt
    const restore=blend(.5,null,s)
    if(a.tilt)assert.ok(Math.abs(Math.hypot(...Object.values(a.tilt))-1)<1e-5)
    restore()
    assert.equal(a.tilt,raw)
    const q=raw??{x:0,y:0,z:0,w:1}
    const dot=previous.x*q.x+previous.y*q.y+previous.z*q.z+previous.w*q.w
    assert.ok(Math.abs(dot)>Math.cos(.5/2))
    if(Math.abs(q.z)>.94)inverted=true
    previous=q
  }
  assert.ok(inverted)
  assert.equal(a.tilt,null)
  assert.equal(a.stun,0)
  release(s)
})
test('a rolling ant can be drawn from JSON without any Rapier objects',()=>{
  const s=games.sumo.init(entrants.slice(0,2),3),p=s.ants[0]
  p.x=6.98;p.y=0
  for(let i=0;i<6;i++)games.sumo.step(s,{0:{x:1,y:0,a:false}},DT)
  assert.ok(p.edge&&p.tilt)
  const before=JSON.parse(JSON.stringify(s))
  assert.deepEqual(before.ants[0].tilt,p.tilt)
  for(let i=0;i<40&&!p.respawn;i++)games.sumo.step(s,{0:{x:1,y:0,a:false}},DT)
  assert.equal(p.lives,4)
  assert.equal(p.tilt,null)
  release(s)
})
test('Cookie defenders dig in without altering the caste or the next Sumo match',()=>{
  const roster=entrants.slice(0,2).map(p=>({...p,mass:1.3}))
  assert.deepEqual(games.cookie.init(roster,5).ants.map(p=>p.mass),[1.3,1.3*1.09])
  assert.deepEqual(games.sumo.init(roster,5).ants.map(p=>p.mass),[1.3,1.3])
  assert.equal(roster[1].mass,1.3)
})

test('a planted Sumo defender absorbs part of the hit, with no bonus while running or stunned',()=>{
  function knockback(defender:boolean,speed=0,stun=0,x=0,coast=0){
    const game=games.sumo
    const s=game.init([{...entrants[0]},{...entrants[1],defender}],12)
    const [attacker,target]=s.ants
    Object.assign(attacker,{x:x-1.31,y:0,vx:14,dash:6})
    Object.assign(target,{x,y:0,vx:speed,stun})
    try{
      game.step(s,{},DT)
      assert.ok(s.effects.some(e=>e.kind==='hit'))
      for(let t=0;t<coast;t++)game.step(s,{},DT)
      return target.vx
    }finally{release(s)}
  }
  assert.ok(knockback(false,0,0,0,3)>knockback(false,0,0,4,3))
  assert.ok(Math.abs(knockback(true)/knockback(false)-.96)<1e-5)
  assert.equal(knockback(true,5),knockback(false,5))
  assert.equal(knockback(true,0,5),knockback(false,0,5))
})
test('both survival games award equal remaining lives to the defender in either seat',()=>{
  for(const game of [games.sumo,games.cookie])for(const defender of [0,1]){
    const roster=entrants.slice(0,2).map((p,i)=>({...p,defender:i===defender,troops:i===defender?6:4}))
    const s=game.init(roster,21)
    s.tick=1800
    assert.equal(game.result(s).ranking[0],String(defender))
    s.ants[defender].lives--
    assert.equal(game.result(s).ranking[0],String(1-defender))
  }
})
test('a colony bot rechecks a cracking tile before it falls',()=>{
  const g=games.cookie
  for(let seed=1;seed<=100;seed++){
    const s=g.init(entrants.slice(0,2),seed),p=s.ants[0]
    s.tick=220
    Object.assign(p,{x:0,y:0,height:0})
    const tile=under(s,0,0,0)!
    tile.breaks=s.tick+16
    let escaped=false
    while(s.tick<tile.breaks){
      const v=g.bot(s,p.id)
      if(Math.hypot(v.x,v.y)>.5){escaped=true;break}
      s.tick++
    }
    assert.ok(escaped,'did not try to leave the tile for seed '+seed)
  }
})

test('Cookie bots can miss the turn at the rim but keep moving through it',()=>{
  const g=games.cookie
  for(const id of ['0','wild']){
    let late=0
    for(let seed=1;seed<=48;seed++){
      const s=g.init([{...entrants[0],id},entrants[1]],seed)
      s.tick=215
      Object.assign(s.ants[0],{x:6.9,y:0,vx:4.8,vy:0})
      Object.assign(s.ants[1],{x:0,y:0})
      under(s,6.9,0,0)!.breaks=s.tick+12
      const v=g.bot(s,id)
      assert.ok(Math.hypot(v.x,v.y)>.5)
      if(v.x>0)late++
    }
    assert.ok(late>0&&late<48)
  }
})

test('later cookies crack sooner and restart faster without shortening the warning',()=>{
  const game=games.cookie,s=game.init(entrants.slice(0,2),24)
  try{
    for(const opening of [190,120,50,48]){
      const round=s.round!
      while(s.tick<round.began+opening-1)game.step(s,{},DT)
      assert.ok(s.tiles.every(t=>!t.breaks))
      game.step(s,{},DT)
      const p=s.ants[0]
      assert.equal(under(s,p.x,p.y,0)?.breaks,s.tick+20)
      Object.assign(p,{falling:true,height:-3.4,vh:-9})
      game.step(s,{},DT)
      assert.equal(round.rest,round.n===1?75:42)
      while(round.rest)game.step(s,{},DT)
      assert.equal(s.round!.n,round.n+1)
      assert.equal(s.ants[1].lives,5)
    }
  }finally{release(s)}
})

test('a Cookie defender has one extra tick to lunge back from the lip',()=>{
  const g=games.cookie,s=g.init(entrants.slice(0,2),51)
  try{
    for(const p of s.ants){
      p.x=p.defender?9:-9
      p.y=0;p.height=-.22;p.edge=9;p.falling=true
    }
    g.step(s,{},DT)
    assert.deepEqual(s.ants.map(p=>p.edge),[0,10])
    g.step(s,{0:{x:1,y:0,a:true},1:{x:-1,y:0,a:true}},DT)
    assert.equal(s.ants[0].hop,0)
    assert.ok(s.ants[1].hop>0)
  }finally{release(s)}
})
