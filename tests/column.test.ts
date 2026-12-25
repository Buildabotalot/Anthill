import test from 'node:test'
import assert from 'node:assert/strict'
import { forget, heave } from '../src/client/column.ts'

const dt=1/60,pace=2.33
// Walks straight ahead and gives the drawn speed at each step.
function walk(seconds:number,load:number,from=0){
  const speeds:number[]=[];let last=heave('0',from,0,load,dt).x,x=from
  for(let i=0;i<seconds*60;i++){x+=pace*dt;const at=heave('0',x,0,load,dt).x;speeds.push((at-last)/dt);last=at}
  return {speeds,x,behind:x-last}
}
test('nothing changes until an ant pushes something, and seeds hardly count',()=>{
  forget();assert.equal(walk(2,0).behind,0)
  forget();assert.ok(Math.min(...walk(2,.01).speeds)>.95*pace)
})
test('a sugar cube slows the drawn ant for a moment, never by more than half its length, and it catches up after',()=>{
  forget();const push=walk(1.5,.1)
  assert.ok(Math.min(...push.speeds)<.65*pace&&Math.min(...push.speeds)>.4*pace,`${Math.min(...push.speeds)}`)
  assert.ok(push.behind>.2&&push.behind<.35,`${push.behind}`)
  const free=walk(1.5,0,push.x);assert.equal(free.behind,0)
  // No jerk either way: never faster than a third over walking pace.
  assert.ok(Math.max(...free.speeds)<1.34*pace)
})
test('an ant that stops stays where it is drawn',()=>{
  forget();const {x,behind}=walk(1,.1)
  for(let i=0;i<120;i++)assert.ok(Math.abs(x-heave('0',x,0,0,dt).x-behind)<1e-9)
})
