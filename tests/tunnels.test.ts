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

test('five four-second picks fit 20 seconds and tied scores favor the defender',()=>{
  const s=tunnels.init(roster.slice(0,2).map(p=>({...p,lives:5})),13)
  while(!tunnels.over(s)&&s.tick<1200){
    assert.equal(tunnelClock(s.tick).remaining,240-s.tick%240)
    stepDuel(tunnels,s,{0:right,1:right})
    if(s.tick%240===0)assert.deepEqual(s.banked,[0,0])
  }
  assert.ok(tunnels.over(s))
  assert.equal(s.history.length,5)
  assert.equal(s.tick,60*tunnels.seconds)
  assert.deepEqual(tunnels.result(s),{ranking:['1','0'],health:{0:0,1:.2}})
})
