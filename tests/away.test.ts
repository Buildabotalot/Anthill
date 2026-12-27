import assert from 'node:assert/strict'
import test from 'node:test'
import { Rooms,peer } from '../src/server/rooms.ts'

function setup(){
  const hub=new Rooms(),messages:string[]=[]
  const send=(p:ReturnType<typeof peer>,m:object)=>hub.receive(p,JSON.stringify(m))
  const a=peer(()=>{}),b=peer(s=>messages.push(s))
  hub.seed=()=>1
  send(a,{type:'host',max:2,rounds:8,seats:[{id:'0'}]})
  send(b,{type:'join',code:a.code,seats:[{id:'1'}]})
  const room=hub.rooms.get(a.code)!
  return {hub,room,a,b,send,last:()=>JSON.parse(messages.at(-1)!)}
}
test('a silent timeout hands the colony to a bot and passes hosting until the new host leaves',()=>{
  const {hub,room,a,b,send,last}=setup()
  send(a,{type:'start'})
  const s=room.game!
  assert.equal(s.active,'0')
  s.intro=0;s.remaining=2
  send(a,{type:'input',id:'0',value:{x:0,y:0,a:false}})
  send(b,{type:'press',id:'0'})
  hub.step()
  assert.equal(room.host,a.token)
  hub.step()
  assert.deepEqual(last().away,[true,false])
  assert.equal(last().host,1)
  assert.equal(room.host,b.token)
  hub.step()
  assert.deepEqual(s.people,['1'])
  send(a,{type:'input',id:'0',value:{x:0,y:0,a:false}})
  assert.ok(room.seats[0].away)
  send(a,{type:'press',id:'0'})
  hub.step()
  assert.deepEqual(s.people,['0','1'])
  assert.equal(room.host,b.token)
  hub.disconnect(b)
  assert.equal(room.host,a.token)
})
test('a local navigation press or stick movement counts and a solo clock cannot expire',()=>{
  for(const message of [{type:'press'},{type:'input',value:{x:.2,y:0,a:false}},null]){
    const {hub,room,a,b,send}=setup()
    send(a,{type:'start'})
    const s=room.game!
    s.intro=0;s.remaining=1
    if(message)send(a,{...message,id:'0'})
    else hub.disconnect(b)
    hub.step()
    assert.equal(s.turn,message?2:1)
    assert.ok(!room.seats[0].away)
  }
})
test('a guest can launch after the lobby host disconnects',()=>{
  const {hub,room,a,b,send,last}=setup()
  hub.disconnect(a)
  assert.equal(last().host,1)
  send(b,{type:'start'})
  assert.ok(room.game)
})
