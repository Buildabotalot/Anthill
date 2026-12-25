import { test } from 'node:test'
import assert from 'node:assert/strict'
import { RoomWalk } from '../src/client/roomwalk.ts'
import { champion, walk, type WalkInput } from '../src/sim/walk.ts'
import { DT } from '../src/sim/random.ts'

const still:WalkInput={x:0,y:0,a:false}
// A host 4 steps away each way, with updates every 3 steps that arrive up to 2 steps late.
function match(steps:number,input:(i:number)=>WalkInput,control=true){
  const host=champion('s'),room=new RoomWalk(),up:{at:number;sequence:number;value:WalkInput}[]=[],down:{at:number;text:string}[]=[]
  let ant=room.receive('0',undefined,structuredClone(host),0,0),used={sequence:0,value:still,since:0}
  const seen:{x:number;z:number;facing:number}[]=[]
  for(let i=1;i<=steps;i++){
    if(i%2===0)up.push({at:i+4,sequence:i,value:input(i)})
    while(up[0]?.at<=i){const m=up.shift()!;used={...m,since:i-1}}
    walk(host,control?used.value:input(i))
    if(i%3===0)down.push({at:i+4+i*7%3,text:JSON.stringify({host,frame:i,seen:used.sequence+i-used.since})})
    while(down[0]?.at<=i){const m=JSON.parse(down.shift()!.text);ant=room.receive('0',ant,m.host,m.frame,m.seen)}
    room.tick()
    room.step('0',ant,control?input(i):undefined,i)
    seen.push({x:ant.x,z:ant.z,facing:ant.facing})
  }
  return {host,ant,seen}
}
const speeds=(seen:{x:number;z:number}[])=>seen.slice(1).map((p,i)=>Math.hypot(p.x-seen[i].x,p.z-seen[i].z)/DT)
// Across open ground, so the hill doesn't change the speed.
const across=(i:number):WalkInput=>i<150?{x:-.6,y:-.8,a:false}:still

test('your ant in a room moves at once, evenly, and ends where the host has it',()=>{
  const {host,ant,seen}=match(400,across)
  assert.ok(Math.hypot(seen[4].x-seen[0].x,seen[4].z-seen[0].z)>.02,'waits for the host')
  const steady=speeds(seen.slice(60,145)),mean=steady.reduce((a,b)=>a+b)/steady.length
  const wobble=Math.sqrt(steady.reduce((a,b)=>a+(b-mean)**2,0)/steady.length)/mean
  assert.ok(mean>8&&wobble<.12,`speed ${mean}, wobble ${wobble}`)
  assert.ok(Math.hypot(ant.x-host.x,ant.z-host.z)<.5)
})
test('someone else in a room walks evenly between updates',()=>{
  const {host,ant,seen}=match(400,across,false)
  const steady=speeds(seen.slice(60,145)),mean=steady.reduce((a,b)=>a+b)/steady.length
  const wobble=Math.sqrt(steady.reduce((a,b)=>a+(b-mean)**2,0)/steady.length)/mean
  assert.ok(mean>8&&wobble<.12,`speed ${mean}, wobble ${wobble}`)
  assert.ok(Math.hypot(ant.x-host.x,ant.z-host.z)<.1)
})
test('an ant the host puts somewhere else goes there',()=>{
  const room=new RoomWalk(),host=champion('s')
  const ant=room.receive('0',undefined,structuredClone(host),0,0)
  room.tick();room.step('0',ant,still,1)
  assert.equal(room.receive('0',ant,{...structuredClone(host),x:host.x-60},3,1),ant)
  assert.equal(ant.x,host.x-60)
})
