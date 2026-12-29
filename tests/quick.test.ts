import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DT } from '../src/sim/random.ts'
import { curl } from '../src/sim/minigames/curl.ts'

const pair=[5,4].map((lives,i)=>({id:String(i),speed:1,power:1,lives,shield:0}))

test('curling transfers momentum and a displaced crumb no longer scores',()=>{
  const s=curl.init(pair,1)
  assert.equal(s.sliders[0].left-s.sliders[1].left,1)
  s.stones.push({id:'1',x:0,y:-1.8,vx:0,vy:0},{id:'0',x:0,y:-.7,vx:0,vy:-.4})
  curl.step(s,{},DT)
  assert.ok(s.stones[0].vy<-.3)
  for(let i=0;i<60;i++)curl.step(s,{},DT)
  assert.equal(s.scores![1],0)
  assert.ok(s.scores![0]>0)
})

test('takeoff on the line records a full jump and a late press misses',async()=>{
  const {jump}=await import('../src/sim/minigames/jump.ts')
  const s=jump.init(pair,16),edge=s.runs[0].edge
  const tap={x:0,y:0,a:true}
  while(s.tick<120)jump.step(s,s.tick===edge-1?{0:tap}:s.tick===edge?{1:tap}:{},DT)
  assert.deepEqual(s.scores,{0:120,1:0})
  assert.equal(s.ants[0].height,0)
  assert.equal(s.runs[1].left,3)
})

test('sprint counts one step per beat and holding does not take another step',async()=>{
  const {sprint,period}=await import('../src/sim/minigames/sprint.ts')
  const s=sprint.init(pair,18)
  while(!s.cue||s.tick<s.cue+15)sprint.step(s,{},DT)
  const held={0:{x:0,y:0,a:true}}
  sprint.step(s,held,DT)
  assert.equal(s.scores![0],4)
  sprint.step(s,{},DT)
  for(let i=0;i<period;i++)sprint.step(s,held,DT)
  assert.equal(s.scores![0],4)
})

test('an early poke makes a snail hide, a timed poke gives a burst, holding cannot repeat',async()=>{
  const {snail}=await import('../src/sim/minigames/snail.ts')
  const s=snail.init(pair,5),tap={x:0,y:0,a:true}
  snail.step(s,{0:tap},DT)
  assert.ok(s.ants[0].stun)
  while(s.tick<s.next[1]-1)snail.step(s,{},DT)
  for(let i=0;i<65;i++)snail.step(s,{1:tap},DT)
  assert.deepEqual(s.scores,{0:1,1:5})
})

test('the bubble above an ant only pops when it jumps and scores exactly once',async()=>{
  const {bubble}=await import('../src/sim/minigames/bubble.ts')
  const s=bubble.init(pair,4),p=s.ants[0]
  s.bubbles=[{x:p.x,y:p.y,vx:0,vy:0,born:0}]
  bubble.step(s,{},DT)
  assert.equal(s.bubbles.length,1)
  for(let i=0;i<22;i++)bubble.step(s,{0:{x:0,y:0,a:true}},DT)
  assert.equal(s.bubbles.length,0)
  assert.equal(s.scores![0],5)
  assert.equal(s.effects[0].kind,'pop')
})

test('a held arrow can clip a bubble beside the jump without reaching the next one',async()=>{
  const {bubble}=await import('../src/sim/minigames/bubble.ts')
  const s=bubble.init(pair,4),p=s.ants[0]
  p.x=p.y=0
  s.bubbles=[1.35,1.6].map(y=>({x:1,y,vx:0,vy:0,born:0}))
  for(let i=0;i<34;i++)bubble.step(s,{0:{x:1,y:0,a:i===0}},DT)
  assert.deepEqual(s.bubbles.map(b=>b.y),[1.6])
  assert.equal(s.scores![0],5)
})

test('a quarter second of steering covers at most one ant length in Bubble Pop',async()=>{
  const {bubble}=await import('../src/sim/minigames/bubble.ts')
  function travel(x:number,y:number){
    const s=bubble.init(pair,4),p=s.ants[0]
    p.x=p.y=0
    for(let i=0;i<15;i++)bubble.step(s,{0:{x,y,a:false}},DT)
    return Math.hypot(p.x,p.y)
  }
  const arrow=travel(1,0)
  assert.ok(arrow>.7&&arrow<=1)
  assert.ok(Math.abs(travel(1,1)-arrow)<1e-6)
  assert.ok(Math.abs(travel(.8,0)-arrow)<1e-6)
  assert.ok(Math.abs(travel(.4,0)-arrow/2)<1e-6)
})

test('Bubble Pop adds one bubble a second until the clock runs out',async()=>{
  const {bubble}=await import('../src/sim/minigames/bubble.ts')
  const s=bubble.init(pair,4)
  assert.equal(s.bubbles.length,5)
  while(!bubble.over(s))bubble.step(s,{},DT)
  assert.equal(s.tick,720)
  assert.deepEqual(s.bubbles.slice(5).map(b=>b.born),Array.from({length:11},(_,i)=>(i+1)*60))
})

test('a strong tug draws the rival into the puddle, and final inputs cannot change the result',async()=>{
  const {tug,cueFor}=await import('../src/sim/minigames/tug.ts')
  const s=tug.init(pair,4)
  const tap={x:0,y:0,a:true}
  while(!tug.over(s)&&!s.winner){
    const cue=cueFor(s,'1')
    tug.step(s,cue&&s.tick===cue+15?{1:tap}:{},DT)
  }
  assert.equal(s.winner,'1')
  const before={...s.scores}
  assert.ok(tug.over(s))
  for(let i=0;i<42;i++)tug.step(s,{0:tap},DT)
  assert.deepEqual(s.scores,before)
  assert.ok(Math.abs(s.ants[0].x)<2)
  assert.ok(Math.abs(s.ants[1].x)>6)
})

test('the same reactions clear the same waits in Snail Derby',async()=>{
  const {snail}=await import('../src/sim/minigames/snail.ts')
  const s=snail.init(pair.map(p=>({...p,lives:5})),97)
  while(!snail.over(s)){
    const a=s.tick===s.next[0]+14
    assert.equal(s.next[0],s.next[1])
    snail.step(s,{0:{x:0,y:0,a},1:{x:0,y:0,a}},DT)
  }
  assert.equal(s.scores![0],s.scores![1])
})

test('a four-life lead starts Snail Derby a full glide ahead',async()=>{
  const {snail}=await import('../src/sim/minigames/snail.ts')
  for(const lives of [1,2,3,4,5]){
    const s=snail.init([{...pair[0],lives},{...pair[1],lives:1}],42)
    assert.equal(s.scores![0],lives===5?5:lives-1)
  }
})
