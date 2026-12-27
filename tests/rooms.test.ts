import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Rooms, peer } from '../src/server/rooms.ts'
import { decision } from '../src/sim/bots.ts'
import { turnTicks } from '../src/sim/world.ts'

test('rooms bind seats to a client, reject spoofed actions, restore seats and finish 8 rounds',()=>{
  const hub=new Rooms()
  hub.seed=()=>1
  const a=peer(()=>{}),b=peer(()=>{})
  const send=(p:typeof a,m:object)=>hub.receive(p,JSON.stringify(m))
  send(a,{type:'host',max:4,rounds:8,seats:[{id:'0',name:'<red>'}]})
  send(b,{type:'join',code:a.code,seats:[{id:'1',name:'B'},{id:'2',name:'C'}]})
  const room=hub.rooms.get(a.code)!
  assert.equal(room.seats[0].name,'red')
  send(b,{type:'start'})
  assert.equal(room.game===null,true)
  send(a,{type:'start'})
  const s=room.game!
  const order={type:'action',id:'0',action:decision(s),turn:1,phase:'harvest'}
  send(b,order)
  assert.equal(s.phase,'harvest')
  send(a,order)
  assert.ok(s.steps>0)
  const token=b.token
  hub.disconnect(b)
  const guest=peer(()=>{})
  send(guest,{type:'join',code:a.code,token})
  assert.equal(guest.token,token)
  for(let step=0;step<500000&&!s.winner;step++){
    if(s.active!=='3'&&['harvest','build','march','regroup'].includes(s.phase)){
      send(s.active==='0'?a:guest,{type:'action',id:s.active,action:decision(s),turn:s.turn,phase:s.phase})
    }
    hub.step()
  }
  assert.ok(s.winner)
})

test('an abandoned duel retains physics for reconnects and frees its world on expiry',async t=>{
  const {default:R}=await import('@dimforge/rapier3d-deterministic-compat')
  const {games}=await import('../src/sim/games.ts')
  const {stepDuel}=await import('../src/sim/mini.ts')
  const free=t.mock.method(R.World.prototype,'free')
  const hub=new Rooms(),client=peer(()=>{})
  hub.receive(client,JSON.stringify({type:'host',max:2,rounds:5,seats:[{id:'0',name:'A'}]}))
  hub.receive(client,JSON.stringify({type:'start'}))
  const room=hub.rooms.get(client.code)!
  const arena=games.sumo.init(['0','1'].map(id=>({id,lives:5,speed:1,power:1,shield:0})),10)
  stepDuel(games.sumo,arena,{})
  room.game!.phase='duel'
  room.game!.battle={game:'sumo',arena,to:'',armies:[]}
  hub.disconnect(client)
  room.empty=17999
  hub.step()
  assert.equal(free.mock.callCount(),0)
  hub.step()
  assert.equal(free.mock.callCount(),1)
  assert.equal(hub.rooms.size,0)
})
test('lobby reveals available species without tokens and assigns unique species to bots',()=>{
  const hub=new Rooms()
  const messages:string[]=[]
  const host=peer(()=>{}),guest=peer(text=>messages.push(text))
  hub.receive(host,JSON.stringify({type:'host',max:4,rounds:8,seats:[{id:'0',species:'weaver'}]}))
  hub.receive(guest,JSON.stringify({type:'inspect',code:host.code}))
  assert.equal(JSON.parse(messages.at(-1)!).available.species[0],'weaver')
  assert.ok(!messages.at(-1)!.includes(host.token))
  for(const species of ['weaver','wild','fire']){
    hub.receive(guest,JSON.stringify({type:'join',code:host.code,seats:[{id:'1',species}]}))
    assert.equal(!!guest.code,species==='fire')
  }
  hub.receive(host,JSON.stringify({type:'start'}))
  const all=hub.rooms.get(host.code)!.game!.players.map(p=>p.species)
  assert.deepEqual(all.slice(0,2),['weaver','fire'])
  assert.equal(new Set(all).size,4)
})

test('holding fast-forward shortens only bot planning in a room',()=>{
  const hub=new Rooms(),host=peer(()=>{})
  hub.seed=()=>1
  const send=(m:object)=>hub.receive(host,JSON.stringify(m))
  send({type:'host',max:4,rounds:8,seats:[{id:'0',name:'Red'}]})
  send({type:'start'})
  const s=hub.rooms.get(host.code)!.game!
  assert.equal(s.active,'0')
  send({type:'input',id:'0',fast:true,value:{x:0,y:0,a:false}})
  hub.step()
  assert.equal(s.intro,59)
  send({type:'action',id:'0',turn:1,phase:'harvest',action:{type:'autoPlace'}})
  send({type:'action',id:'0',turn:1,phase:'march',action:{type:'pass'}})
  assert.notEqual(s.active,'0')
  hub.step()
  assert.equal(s.intro,53)
  for(let i=0;i<12;i++)hub.step()
  const time=s.remaining
  hub.step()
  assert.equal(s.remaining,time-1)
})

test('a first-time host opens on their own seat and gets time for the tour',()=>{
  const hub=new Rooms(),host=peer(()=>{})
  hub.seed=()=>0
  hub.receive(host,JSON.stringify({type:'host',max:4,rounds:8,easy:true,seats:[{id:'3',name:'Blue'}]}))
  hub.receive(host,JSON.stringify({type:'start',tutorial:true}))
  const s=hub.rooms.get(host.code)!.game!
  assert.equal(s.active,'3')
  assert.ok(s.brains.every(b=>b<0))
  assert.equal(s.posts[s.players[3].home+'6'].troops.length,3)
  for(let i=0;i<600;i++)hub.step()
  assert.equal(s.remaining,turnTicks)
})

test('only the host can filter battles, and only before starting the room',()=>{
  const hub=new Rooms(),host=peer(()=>{}),guest=peer(()=>{})
  const send=(p:typeof host,m:object)=>hub.receive(p,JSON.stringify(m))
  send(host,{type:'host',max:2,rounds:5,seats:[{id:'1'}]})
  send(guest,{type:'join',code:host.code,seats:[{id:'0'}]})
  const choose=(p:typeof host,category:string)=>send(p,{type:'action',action:{type:'categories',categories:[category]}})
  choose(host,'shoot')
  choose(guest,'survive')
  send(host,{type:'start'})
  choose(host,'outsmart')
  const pool=hub.rooms.get(host.code)!.game!.duels
  assert.ok(pool.includes('toss')&&!pool.includes('tunnels')&&!pool.includes('sumo'))
})

test('every registered game can be drawn, played and settled by the room server',async()=>{
  const {games,rotation}=await import('../src/sim/games.ts')
  const {release}=await import('../src/sim/physics.ts')
  for(const id of rotation){
    const hub=new Rooms(),host=peer(()=>{}),guest=peer(()=>{})
    hub.seed=()=>2
    const send=(p:typeof host,m:object)=>hub.receive(p,JSON.stringify(m))
    send(host,{type:'host',max:2,rounds:5,seats:[{id:'0'}]})
    send(guest,{type:'join',code:host.code,seats:[{id:'1'}]})
    send(host,{type:'start',categories:[games[id].category]})
    const room=hub.rooms.get(host.code)!,s=room.game!
    assert.ok(s.duels.includes(id))
    assert.ok(s.duels.every(k=>games[k].category===games[id].category))
    // Pin the draw to exercise this arena with real, idle seats on both sides.
    s.duels=[id];s.turn=5;s.phase='march';s.active='0';s.intro=0;s.people=['0','1']
    s.posts.p4={owner:'0',troops:Array(8).fill(1),wall:false}
    s.posts.p6={owner:'1',troops:Array(5).fill(1),wall:false}
    send(host,{type:'action',id:'0',turn:5,phase:'march',action:{type:'march',from:'p4',to:'p6',count:5}})
    assert.equal(s.battle?.game,id)
    const arena=s.battle!.arena!
    try{
      for(let frame=0;frame<8000&&!s.last;frame++)hub.step()
      assert.equal(s.last?.mode,'duel',id)
      assert.ok(s.last!.kept>0)
    }finally{release(arena)}
  }
})

test('the tutorial uses the displayed difficulty and only the host can change it',()=>{
  for(const easy of [true,false]){
    const hub=new Rooms(),host=peer(()=>{})
    let shown=false
    const guest=peer(data=>{shown=JSON.parse(data).easy})
    hub.receive(host,JSON.stringify({type:'host',max:2,rounds:8,easy:!easy,seats:[{id:'0'}]}))
    hub.receive(guest,JSON.stringify({type:'join',code:host.code,seats:[{id:'1'}]}))
    assert.equal(shown,!easy)
    hub.receive(host,JSON.stringify({type:'difficulty',easy}))
    hub.receive(guest,JSON.stringify({type:'difficulty',easy:!easy}))
    hub.receive(host,JSON.stringify({type:'start',tutorial:true}))
    assert.equal(shown,easy)
    assert.ok(hub.rooms.get(host.code)!.game!.brains.every(n=>(n<0)===easy))
  }
})
