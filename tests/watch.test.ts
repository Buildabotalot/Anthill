import test from 'node:test'
import assert from 'node:assert/strict'
import { notices, watch } from '../src/client/watch.ts'
const dt=1/60,off=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))
test('ants turn to face you as you come close, smoothly, and look away again after you leave',()=>{
  for(let seat=0;seat<30;seat++){
    let was=1,most=0
    const run=(foe:{x:number;z:number}|null,s:number)=>{for(let i=0;i<s*60;i++){const w=watch(seat,0,0,1,foe,dt);most=Math.max(most,Math.abs(w-was)/dt);was=w}return was}
    assert.equal(run({x:0,z:-6},1),1)
    const near=run({x:0,z:-2},1.5);assert.ok(off(near,Math.PI)<.1,`${seat} ${near}`)
    // A small step to the side isn't worth moving its feet for.
    assert.equal(run({x:.2,z:-2},1),near)
    assert.ok(off(run({x:2,z:0},1.5),Math.PI/2)<.1)
    assert.ok(off(run({x:9,z:0},2),1)<.05);assert.equal(run(null,1),1)
    assert.ok(most<4.7)
  }
})
test('they notice you one after another',()=>{
  const d=Array.from({length:12},(_,i)=>notices(i+24));assert.ok(Math.max(...d)-Math.min(...d)>.8);assert.ok(Math.min(...d)>=3&&Math.max(...d)<=4.4)
})
