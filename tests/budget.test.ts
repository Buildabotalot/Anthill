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

test('regular misses matter even when the mean frame takes less than 20 ms',()=>{
  const b=budget()
  for(let i=0;i<600;i++)b.frame((i%10===0&&b.at>1.3?2:1)/60)
  assert.equal(b.at,lowest)
  play(b,90,()=>1/60)
  assert.equal(b.at,lowest)
})
test('a moving view defers the resolution change until it rests',()=>{
  const b=budget()
  for(let i=0;i<500;i++)b.frame((i%6?1:2)/60,false)
  assert.equal(b.at,2)
  b.skip(false);assert.equal(b.at,2)
  b.skip(true);assert.ok(b.at<2)
})
test('120 Hz can lock to 60 without alternating or skipping after a missed callback',()=>{
  const b=budget()
  let last=0
  for(let i=1;i<=120;i++)assert.ok(b.due(i/120))
  assert.equal(b.target,120)
  last=120
  for(let i=121;i<=840;i++){
    if(i%10===0||!b.due(i/120))continue
    b.frame((i-last)/120);last=i
  }
  assert.equal(b.target,60)
  const start=last
  for(let i=1;i<=600;i++)assert.equal(b.due((start+i)/120),i%2===0)
  assert.equal(b.due((start+602)/120),true)
  assert.equal(b.at,2)
})
