import test from 'node:test'
import assert from 'node:assert/strict'
import { budget, lowest } from '../src/client/budget.ts'

// Plays seconds of frames whose length depends on how sharp the picture is.
const play=(b:ReturnType<typeof budget>,seconds:number,cost:(at:number)=>number)=>{
  for(let t=0;t<seconds;){const dt=cost(b.at);b.frame(dt);t+=dt}
}
test('a fast computer keeps the full picture',()=>{
  const b=budget();play(b,30,()=>1/60);assert.equal(b.at,2)
  play(b,30,()=>1/120);assert.equal(b.at,2)
})
test('a busy graphics card gets a smaller picture until it keeps up',()=>{
  const b=budget();play(b,10,at=>at>1.6?1/30:1/60)
  assert.ok(b.at<1.6&&b.at>=lowest)
})
test('a frame rate held down by something else keeps the full picture',()=>{
  const b=budget();play(b,10,()=>1/30);assert.equal(b.at,2)
  play(b,60,()=>1/30);assert.equal(b.at,2)
  // Plugged in again, but now the card is the limit.
  play(b,10,at=>at>1.6?1/40:1/60);assert.ok(b.at<1.6)
})
test('one long frame changes nothing',()=>{
  const b=budget();play(b,5,()=>1/60);b.frame(.09);play(b,.5,()=>1/60);assert.equal(b.at,2)
  // Nor does a slow start.
  const c=budget();play(c,1.6,()=>1/25);play(c,5,()=>1/60);assert.equal(c.at,2)
})
