import test from 'node:test'
import assert from 'node:assert/strict'
import { sap,recharge,widthOf } from '../src/sim/minigames/sap.ts'
import { idle,stepDuel,stick,type Fighter } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'
import { equip,items,powerUps,useful } from '../src/sim/content.ts'
import { newWorld,shortFight } from '../src/sim/world.ts'
import { enabledGames,rotation } from '../src/sim/games.ts'
import { timedInputs,visibleArena } from '../src/server/reactions.ts'
import { duelResult } from '../src/client/duelResult.ts'

const fighters=(n=2):Fighter[]=>Array.from({length:n},(_,i)=>({id:String(i),lives:5,power:1,speed:1,shield:0,defender:i===1}))
function crossing(n=2){
  const s=sap.init(fighters(n),91)
  // Ant 0 approaches a vertical strand laid by ant 1.
  Object.assign(s.ants[0],{x:-1,y:0,facing:Math.PI/2})
  Object.assign(s.ants[1],{x:0,y:2,facing:0})
  s.paths[0]=[-100,0];s.paths[1]=[0,-24,0,0,0,24,0,48,0,72,0,96,0,120,0,144,0,168,0,192]
  return s
}
test('a crossing costs one life, then both ants restart with clean bark',()=>{
  const s=crossing()
  for(let i=0;i<5;i++)sap.step(s,{},DT)
  assert.equal(s.round!.winner,'1')
  assert.deepEqual(s.ants.map(p=>p.lives),[4,5])
  while(s.round!.rest)sap.step(s,{},DT)
  assert.equal(s.round!.n,2)
  for(const p of s.ants){
    assert.deepEqual([p.x,p.y],p.start)
    assert.equal(s.paths[p.id].length,2)
    assert.equal(p.cooldown+p.hop+p.respawn,0)
  }
})
test('a hop clears a strand but never the rim, and needs four seconds to recharge',()=>{
  const s=crossing(),p=s.ants[0]
  for(let i=0;i<24;i++)sap.step(s,{0:stick(1,0,true)},DT)
  assert.ok(p.x>1&&p.height===0&&!p.respawn)
  assert.equal(p.cooldown,recharge-23)
  Object.assign(p,{x:7.99,cooldown:0,pressed:false})
  sap.step(s,{0:stick(1,0,true)},DT)
  assert.equal(p.lives,4)
})
test('returning across your own line eliminates you, fallen ants wait for the last survivor',()=>{
  for(const n of [3,4]){
    const s=crossing(n)
    s.paths[0]=s.paths[1];s.ants[1].x=3;s.paths[1]=[300,200]
    for(let i=0;i<5;i++)sap.step(s,{},DT)
    assert.ok(s.ants[0].respawn)
    assert.equal(s.round!.rest,0)
    for(const p of s.ants.slice(2))Object.assign(p,{x:7.99,y:0,facing:Math.PI/2})
    sap.step(s,{},DT)
    assert.equal(s.round!.winner,'1')
    assert.deepEqual(s.ants.map(a=>a.lives),n===3?[4,5,4]:[4,5,4,4])
  }
})
test('simultaneous exits replay the same round without charging either side',()=>{
  const s=crossing()
  for(const p of s.ants)Object.assign(p,{x:7.99,y:0,facing:Math.PI/2})
  sap.step(s,{},DT)
  assert.ok(s.round!.rest)
  while(s.round!.rest)sap.step(s,{},DT)
  assert.equal(s.round!.n,1)
  assert.deepEqual(s.ants.map(p=>p.lives),[5,5])
})
test('Sap Trails draws in real fights, honors army sizes and stops on the clock',()=>{
  assert.ok(rotation.includes('sap')&&enabledGames(['outsmart']).includes('sap'))
  for(const wild of [false,true]){
    const fs=fighters()
    fs[1].lives=3
    if(wild)fs[1].id='wild'
    const s=sap.init(fs,1)
    assert.deepEqual(s.ants.map(a=>a.lives),[5,3])
    const limit=(wild?9:35)*60
    s.tick=limit-1
    assert.ok(!sap.over(s))
    stepDuel(sap,s,{0:idle})
    assert.ok(sap.over(s))
    assert.equal(sap.result(s).ranking[0],'0')
    if(wild)assert.ok(limit+Object.values(shortFight).reduce((a,b)=>a+b)<=720)
  }
})
test('a short fight names the last won round when the clock leaves lives tied',()=>{
  const fs=fighters()
  fs[1].id='wild';fs[1].lives=6
  const s=sap.init(fs,4)
  Object.assign(s.ants[1],{x:7.99,y:0,facing:Math.PI/2})
  sap.step(s,{},DT)
  s.tick=540
  const {ranking}=sap.result(s)
  assert.equal(ranking[0],'0')
  assert.match(duelResult(s,ranking,id=>id).detail,/last round/)
})
test('Scout and sugar steer tighter, Soldier and growth widen sap, shields save a crossing',()=>{
  const base=crossing(),control=stick(0,1)
  sap.step(base,{0:control},DT)
  for(const item of items)assert.ok(useful('sap',item))
  for(const fromItem of [false,true]){
    const s=crossing(),p=s.ants[0],world=newWorld(9,2)
    world.battle={to:'',armies:[],arena:null,game:'sap'}
    const give=(kind:number)=>equip(world,{id:'0',from:'',troops:[kind],item:-1},p)
    if(fromItem)powerUps['Sugar rush'](p)
    else give(1)
    sap.step(s,{0:control},DT)
    assert.ok(p.facing<base.ants[0].facing)
    if(fromItem)powerUps['Growth spurt'](p)
    else give(2)
    assert.ok(widthOf(s,p)>widthOf(s,s.ants[1]))
    if(fromItem)powerUps['Bark shield'](p)
    else give(3)
    for(let k=0;k<12;k++)sap.step(s,{},DT)
    assert.ok(!p.respawn&&p.safe&&!p.shield)
    powerUps.Honeydew(p)
    assert.equal(p.lives,6)
    give(0)
    assert.ok(p.item&&useful('sap',p.item))
  }
})
test('a bot waits for its steering, room snapshots omit its plan and equal hops line up',()=>{
  const s=sap.init(fighters(),11),p=s.ants[0],start=p.facing
  for(let i=0;i<12+p.brain%4;i++)stepDuel(sap,s,{1:idle})
  assert.equal(p.facing,start)
  assert.ok(s.pending?.[0].length)
  assert.ok(!('pending' in visibleArena('sap',s)))
  for(const d of [0,9]){
    const trial=sap.init(fighters(),3),delay={0:d,1:9-d}
    for(let i=0;i<=9;i++){
      const inputs=timedInputs('sap',trial,{0:stick(1,0,i===d),1:stick(1,0,i===9-d)},delay)
      assert.equal(inputs[0].a,i===9)
      assert.equal(inputs[1].a,i===9)
    }
    assert.ok(!('delay' in visibleArena('sap',trial)))
  }
})

test('the opening follows the rim and never tangles a straight runner in fresh sap',()=>{
  const s=sap.init(fighters(),19)
  for(const p of s.ants){
    const toward=-(p.x*Math.sin(p.facing)+p.y*Math.cos(p.facing))/Math.hypot(p.x,p.y)
    assert.ok(toward>0&&toward<.3)
  }
  for(let i=0;i<60;i++)sap.step(s,{},DT)
  for(const p of s.ants){
    assert.ok(!p.respawn)
    assert.ok(Math.abs(Math.hypot(p.vx,p.vy)-5.4)<.001)
  }
})
