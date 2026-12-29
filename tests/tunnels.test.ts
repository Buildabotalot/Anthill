import test from 'node:test'
import assert from 'node:assert/strict'
import { tunnelClock, tunnels } from '../src/sim/minigames/tunnels.ts'
import { idle, stick, stepDuel } from '../src/sim/mini.ts'
import { Rooms, peer } from '../src/server/rooms.ts'
const roster=[5,4,3,1].map((lives,i)=>({id:String(i),lives,power:1,speed:1,shield:0,defender:i===1}))
const left=stick(-1,0),right=stick(1,0),up=stick(0,-1)

test('neither room snapshots nor bots reveal picks before the bell',()=>{
  let message=''
  const hub=new Rooms(),client=peer(s=>message=s)
  hub.receive(client,JSON.stringify({type:'host',max:2,rounds:5,seats:[{id:'0',name:'A'}]}))
  hub.receive(client,JSON.stringify({type:'start'}))
  const room=hub.rooms.get(client.code)!
  const a=tunnels.init(roster,12),b=tunnels.init(roster,12)
  for(let i=0;i<239;i++){
    stepDuel(tunnels,a,{0:left,1:right,2:up,3:right})
    stepDuel(tunnels,b,{0:idle,1:idle,2:left,3:left})
  }
  const view=(arena:typeof a)=>{
    room.game!.battle={game:'tunnels',arena,to:'',armies:[]}
    hub.publish(room)
    return JSON.parse(message).world.battle.arena
  }
  assert.deepEqual(view(a),view(b))
  assert.equal('privatePicks' in view(a),false)
  assert.deepEqual(tunnels.bot(a,'0'),tunnels.bot(b,'0'))
  assert.deepEqual(a.scores,{0:4,1:3,2:2,3:0})
  stepDuel(tunnels,a,{0:left,1:right,2:right,3:right})
  assert.deepEqual(view(a).picks,[0,2,-1,2])
  assert.deepEqual(a.banked,[a.prizes[0],0,0,0])
})

test('each prize counters another, shared picks cancel before scoring',()=>{
  for(const [picks,points] of [
    [[1,3],[3,0]],[[3,2],[3,0]],[[2,1],[2,0]],
    [[1,2,3],[1,2,3]],[[3,1,2,2],[0,3,0,0]],[[2,2,1,1],[0,0,0,0]]
  ]){
    const s=tunnels.init(roster.slice(0,picks.length),88)
    const inputs=Object.fromEntries(picks.map((n,i)=>[i,[left,up,right][s.prizes.indexOf(n)]]))
    while(s.tick<240)stepDuel(tunnels,s,inputs)
    assert.deepEqual(s.history,[picks])
    assert.deepEqual(s.banked,points)
    s.ants.forEach((p,i)=>assert.equal(s.scores![p.id],p.initial-1+points[i]))
  }
})

test('after a clash the next bell comes sooner and tied scores still favor the defender',()=>{
  const s=tunnels.init(roster.slice(0,2).map(p=>({...p,lives:5})),13)
  while(!tunnels.over(s)&&s.tick<1200){
    const bell=[240,390,540,690,840][s.history.length]
    assert.equal(tunnelClock(s).remaining,bell-s.tick)
    stepDuel(tunnels,s,{0:right,1:right})
    if(s.tick===bell)assert.deepEqual(s.banked,[0,0])
  }
  assert.ok(tunnels.over(s))
  assert.equal(s.history.length,5)
  assert.equal(s.tick,14*60)
  assert.deepEqual(tunnels.result(s),{ranking:['1','0'],health:{0:0,1:.35}})
})

test('the full four seconds return after a scoring pick',()=>{
  const s=tunnels.init(roster.slice(0,2),131)
  while(s.tick<240)stepDuel(tunnels,s,{0:left,1:left})
  assert.equal(tunnelClock(s).remaining,150)
  while(s.tick<390)stepDuel(tunnels,s,{0:left,1:right})
  assert.equal(tunnelClock(s).remaining,240)
  while(!tunnels.over(s))stepDuel(tunnels,s,{0:left,1:right})
  assert.equal(s.tick,14.5*60)
  assert.equal(s.history.length,4)
  assert.ok(Math.abs(s.scores![0]-s.scores![1])>3)
})

test('a two-life lead covers one top prize in Three Tunnels',()=>{
  for(const lives of [1,2,3,4,5]){
    const s=tunnels.init([{...roster[0],lives},roster[3]],42)
    assert.equal(s.scores![0],lives<3?lives-1:lives)
  }
})
