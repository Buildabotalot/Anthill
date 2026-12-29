import assert from 'node:assert/strict'
import test from 'node:test'
import { arena, initDuel, result, stepDuel, type Arena, type MiniGame } from '../src/sim/mini.ts'
import { games, rotation, enabledGames } from '../src/sim/games.ts'
import { apply, newWorld, tick } from '../src/sim/world.ts'
import { DT } from '../src/sim/random.ts'

const entrants=[5,3,2,1].map((lives,i)=>({
  id:String(i),lives,speed:1,power:1,shield:0,troops:lives,defender:i===1
}))

test('default fights skip the extra throw and three cues, category sets keep them',()=>{
  assert.ok(games.tunnels)
  assert.deepEqual([...rotation,'hoops','draw','snail','sprint'].sort(),Object.keys(games).sort())
  assert.deepEqual(enabledGames(Object.values(games).map(g=>g.category)),rotation)
  assert.ok(enabledGames(['shoot']).includes('hoops'))
  assert.ok(rotation.includes('tug'))
  for(const id of ['sprint','snail','draw'] as const)assert.ok(enabledGames([games[id].category]).includes(id))
  assert.ok(enabledGames(['outsmart']).includes('tunnels'))
  assert.ok(enabledGames(['shoot']).includes('toss'))
  assert.deepEqual(enabledGames(['oops']),rotation)
})

test('starting points, banked crumbs and race delays use the equipped life count',()=>{
  const points=arena(entrants,9,8,f=>Math.floor(f.lives/2))
  assert.deepEqual(points.scores,{0:2,1:1,2:1,3:0})
  const crumbs=arena(entrants,9,8,f=>f.lives-1)
  assert.deepEqual(crumbs.scores,{0:4,1:2,2:1,3:0})
  const race=arena(entrants,9,8,()=>0)
  const first=Math.max(...race.ants.map(p=>p.initial))
  assert.deepEqual(race.ants.map(p=>Math.round((first-p.initial)*.4/DT)),[0,48,72,96])
  race.scores={0:12.5,1:25,2:10,3:40}
  assert.equal(result(race).health[3],.35*1.375)
})

test('score health uses only the runner-up, scales close wins and breaks ties deterministically',()=>{
  const s=arena(entrants,17,8,()=>0)
  assert.deepEqual(result(s),{ranking:['1','3','2','0'],health:{0:0,1:.35,2:0,3:0}})
  s.scores={0:10,1:3,2:10,3:8}
  assert.equal(result(s).ranking[0],'2')
  assert.equal(result(s).health[2],.35)
  s.scores[2]=9
  assert.equal(result(s).health[0],.35*1.1)
  s.scores={0:10,1:0,2:0,3:0}
  assert.equal(result(s).health[0],.7)
})

test('surviving troops scale with remaining lives across the same range as score wins',()=>{
  const s=arena(entrants,1,8)
  for(const p of s.ants)p.lives=0
  for(let left=1;left<=5;left++){
    s.ants[0].lives=left
    assert.equal(Math.ceil(10*result(s).health[0]),[5,5,6,7,7][left-1])
  }
})

// Exercise the plugin boundary without registering an unfinished mini game.
interface Probe extends Arena { held:number; released:number; choice:number }
const probe:MiniGame<Probe>={
  id:'probe',name:'Probe',category:'shoot',howTo:'Hold then release',seconds:1,
  init:(fighters,seed)=>({...arena(fighters,seed,8,()=>0),held:0,released:0,choice:0}),
  bot:()=>({x:-1,y:0,a:false}),
  step(s,inputs){
    s.tick++
    if(inputs[0].a)s.held++
    else if(s.held){s.released=s.held;s.held=0}
    s.choice=inputs[1].x
  },
  over:s=>s.tick>=60,
  result
}
test('the shared runner carries game-specific JSON, held buttons, releases and stick-only bots',()=>{
  const registered:MiniGame<Arena>=probe
  for(const n of [2,3,4]){
    const s=probe.init(entrants.slice(0,n),123)
    for(let i=0;i<48;i++)stepDuel(registered,s,{0:{x:0,y:-1,a:true}})
    stepDuel(registered,s,{0:{x:0,y:-1,a:false}})
    assert.equal(s.released,48)
    assert.equal(s.choice,-1)
    assert.deepEqual(JSON.parse(JSON.stringify(s)),s)
  }
})

test('a score margin resolves a map duel and retains the correct number of troops',()=>{
  const s=newWorld(12,4,8,0)
  s.posts.g2.troops=Array(6).fill(2)
  s.turn=5;s.phase='march'
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:5}))
  for(let t=0;t<648&&String(s.phase)!=='duel';t++)tick(s)
  const b=s.battle!
  b.game='tunnels'
  const match=b.arena=games.tunnels.init(b.arena!.ants,10)
  match.scores={0:10,3:5}
  match.tick=2100
  tick(s)
  assert.equal(s.phase,'result')
  assert.deepEqual(s.last,{to:'w2',id:'0',kept:3,lost:2,mode:'duel',home:0})
})

test('the defender opens turn games and can spawn in any seat in simultaneous games',()=>{
  const match={...probe,turnBased:true}
  const order=(s:Arena)=>s.ants.map(a=>a.id)
  assert.deepEqual(order(initDuel(match,entrants,42)),['1','0','2','3'])
  for(const game of Object.values(games)){
    const seats=new Set<number>()
    for(let seed=0;seed<32;seed++){
      const s=initDuel(game,entrants,seed)
      assert.deepEqual(order(s),order(initDuel(game,entrants,seed)))
      seats.add(s.ants.findIndex(p=>p.defender))
      assert.equal(s.ants.find(p=>p.defender)?.id,'1')
    }
    assert.equal(seats.size,4)
  }
  assert.deepEqual(order(initDuel(match,entrants.filter(p=>!p.defender),42)),['0','2','3'])
  assert.deepEqual(entrants.map(p=>p.id),['0','1','2','3'])
})

test('Quick Draw belongs to Race, outside the default draw',()=>{
  assert.ok(enabledGames(['race']).includes('draw'))
  assert.ok(!enabledGames(['outsmart']).includes('draw'))
  assert.ok(!rotation.includes('draw'))
})
