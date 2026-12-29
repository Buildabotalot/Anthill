import test from 'node:test'
import assert from 'node:assert/strict'
import { fuse,hot } from '../src/sim/minigames/hot.ts'
import { DT } from '../src/sim/random.ts'
import { secureCues,visibleArena } from '../src/server/reactions.ts'
import { powerUps } from '../src/sim/content.ts'
import { stick } from '../src/sim/mini.ts'

const pair=['0','1'].map(id=>({id,lives:5,speed:1,power:1,shield:0,defender:id==='1'}))
function together(){
  const s=hot.init(pair,45)
  s.holder='0'
  for(const [i,p] of s.ants.entries())Object.assign(p,{x:i,y:0})
  return s
}
test('a seed changes hands on contact and cannot come back for half a second',()=>{
  const s=together()
  hot.step(s,{},DT)
  assert.equal(s.holder,'1')
  for(let tick=2;tick<=31;tick++){
    s.ants.forEach((p,i)=>p.x=i)
    hot.step(s,{},DT)
    assert.equal(s.holder,tick===31?'0':'1')
  }
})
test('a pop removes one life, resets the field, and ends on the last life or the clock',()=>{
  const s=hot.init(pair,55),p=s.ants[0]
  for(let n=2;n>0;n--){
    assert.ok(s.popAt-s.round!.began>=300&&s.popAt-s.round!.began<=540)
    s.holder=p.id;s.tick=s.popAt-1
    hot.step(s,{},DT)
    assert.equal(p.lives,n-1)
    while(s.round!.rest&&!hot.over(s))hot.step(s,{},DT)
    if(n===2){
      assert.equal(s.round!.n,2)
      assert.equal(p.respawn,0)
      while(s.round!.ready)hot.step(s,{},DT)
    }
  }
  assert.ok(hot.over(s))
  assert.equal(hot.result(s).ranking[0],'1')
  const tied=hot.init(pair,13)
  tied.tick=1500
  assert.ok(hot.over(tied))
  assert.equal(hot.result(tied).ranking[0],'1')
})
test('a room never sends the fuse or the stream, even after a restart',()=>{
  const s=hot.init(pair,22)
  for(let i=0;i<2;i++){
    secureCues('hot',s)
    const snapshot=visibleArena('hot',s)
    assert.ok(!('popAt' in snapshot||'seed' in snapshot))
    const at=s.popAt
    secureCues('hot',s)
    assert.equal(s.popAt,at)
    if(!i){
      s.tick=at-1;hot.step(s,{},DT)
      while(s.round!.rest)hot.step(s,{},DT)
    }
  }
})
test('army size buys a second life and faster dash recovery',()=>{
  const s=hot.init([pair[0],{...pair[1],lives:2}],17)
  assert.deepEqual(s.ants.map(p=>p.lives),[2,1])
  hot.step(s,{0:stick(1,0,true),1:stick(1,0,true)},DT)
  assert.ok(s.ants[0].cooldown<s.ants[1].cooldown)
})
test('growth reaches farther, shields reject a handoff and sugar changes pace',()=>{
  const s=together(),[a,b]=s.ants
  b.x=1.45
  hot.step(s,{},DT)
  assert.equal(s.holder,'0')
  powerUps['Growth spurt'](a)
  s.tick=270
  powerUps['Bark shield'](b)
  hot.step(s,{},DT)
  assert.equal(b.shield,0)
  assert.equal(s.holder,'0')
  s.tick=s.unlock
  hot.step(s,{},DT)
  assert.equal(s.holder,'1')
  powerUps['Sugar rush'](b)
  hot.step(s,{0:stick(0,1),1:stick(0,1)},DT)
  assert.ok(b.vy>a.vy*1.1)
})

test('with three or four fighters each burst eliminates one until a single winner remains',()=>{
  for(const n of [3,4]){
    const s=hot.init(Array.from({length:n},(_,i)=>({...pair[0],id:String(i),lives:i+2})),22)
    assert.ok(s.ants.every(p=>p.lives===1))
    for(let remaining=n-1;remaining>0;remaining--){
      const holder=s.holder
      const [low,high]=fuse(s)
      assert.ok(s.popAt-s.round!.began>=low&&s.popAt-s.round!.began<=high)
      secureCues('hot',s)
      assert.ok(s.popAt-s.round!.began>=low&&s.popAt-s.round!.began<=high)
      s.popAt=s.round!.began+high
      assert.ok(s.popAt<1500)
      s.tick=s.popAt-1
      hot.step(s,{},DT)
      assert.equal(s.ants.find(p=>p.id===holder)!.lives,0)
      assert.equal(s.ants.filter(p=>p.lives).length,remaining)
      while((s.round!.rest||s.round!.ready)&&!hot.over(s))hot.step(s,{},DT)
      assert.equal(hot.over(s),remaining===1)
      if(remaining>1)assert.ok(s.ants.find(p=>p.id===s.holder)!.lives)
    }
    assert.equal(hot.result(s).ranking[0],s.ants.find(p=>p.lives)!.id)
  }
})

test('the briefing keeps the army comparison when different armies get the same lives',()=>{
  for(const counts of [[5,4],[5,1],[2,5],[4,5,2]]){
    const s=hot.init(counts.map((lives,i)=>({...pair[0],id:String(i),lives})),14)
    assert.deepEqual(s.ants.map(p=>p.headStart),counts)
    assert.deepEqual(s.ants.map(p=>p.initial),counts.map(n=>counts.length>2||n<3?1:2))
  }
})
