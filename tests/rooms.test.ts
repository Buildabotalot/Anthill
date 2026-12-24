import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Rooms, peer } from '../src/server/rooms.ts'
import { decision } from '../src/sim/bots.ts'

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
  assert.equal(s.phase,'build')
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
