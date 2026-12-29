import test from 'node:test'
import assert from 'node:assert/strict'
import { pincer,reach } from '../src/sim/minigames/pincer.ts'
import { powerUps } from '../src/sim/content.ts'
import { stick } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'

const pair=['0','1'].map(id=>({id,lives:1,speed:1,power:1,shield:0,defender:id==='1'}))
function line(range=2.6){
  const s=pincer.init(pair,71)
  s.ants.forEach((p,i)=>Object.assign(p,{x:0,y:i*range,facing:i*Math.PI}))
  return s
}
function tick(s:ReturnType<typeof line>,a=false,b=false){
  pincer.step(s,{0:stick(0,0,a),1:stick(0,0,b)},DT)
}
test('a tap commits to a ten tick windup, then a miss costs 34 ticks',()=>{
  const s=line(2.9),p=s.ants[0]
  tick(s,true);tick(s)
  assert.equal(s.strike[0],s.tick+10)
  for(let i=0;i<9;i++)tick(s)
  assert.equal(p.stun,0)
  tick(s)
  assert.equal(p.stun,34)
  for(let i=0;i<33;i++)pincer.step(s,{0:stick(1,0)},DT)
  assert.equal(p.x,0)
  pincer.step(s,{0:stick(1,0)},DT)
  assert.ok(p.x>0)
})
test('a frontal guard stops one snap per round, a rear bite goes through',()=>{
  for(const front of [true,false]){
    const s=line()
    if(!front)s.ants[1].facing=0
    tick(s,true,true)
    for(let i=0;i<11;i++)tick(s,false,true)
    if(front){
      assert.ok(s.spent[1])
      assert.equal(s.ants[1].lives,1)
      for(let i=0;i<34;i++)tick(s,false,true)
      tick(s,true,true)
      for(let i=0;i<11;i++)tick(s,false,true)
    }
    assert.equal(s.ants[1].lives,0)
    for(let i=0;i<18&&!pincer.over(s);i++)tick(s)
    assert.ok(pincer.over(s))
    assert.equal(pincer.result(s).ranking[0],'0')
  }
})
test('simultaneous bites replay, including when the ants are listed in reverse',()=>{
  for(const reversed of [true,false]){
    const s=line()
    if(reversed)s.ants.reverse()
    tick(s,true,true)
    for(let i=0;i<11;i++)tick(s)
    assert.ok(s.round!.rest)
    assert.deepEqual(s.ants.map(p=>p.lives),[1,1])
    assert.equal(s.round!.winner,'')
    s.tick=1500
    assert.ok(pincer.over(s))
    assert.equal(pincer.result(s).ranking[0],'1')
  }
})
test('extra lives survive a bite, strength and speed extend reach and bark absorbs a hit',()=>{
  const s=pincer.init([{...pair[0],lives:4},pair[1]],981)
  const [a,b]=s.ants
  assert.equal(a.lives,4)
  const r=reach(s,a)
  powerUps['Growth spurt'](a)
  assert.ok(reach(s,a)>r)
  const next=reach(s,a)
  powerUps['Sugar rush'](a)
  assert.ok(reach(s,a)>next)
  const t=line()
  powerUps['Bark shield'](t.ants[1])
  tick(t,true)
  for(let i=0;i<11;i++)tick(t)
  assert.equal(t.ants[1].lives,b.lives)
  assert.equal(t.ants[1].shield,0)
})
test('a fallen fighter waits for the last pair to finish',()=>{
  const s=pincer.init([...pair,{...pair[0],id:'2'}],17)
  const [a,b,c]=s.ants
  Object.assign(a,{x:0,y:0,facing:0})
  Object.assign(b,{x:0,y:2})
  Object.assign(c,{x:0,y:-2,facing:0})
  s.strike[0]=1
  tick(s)
  assert.equal(b.lives,1)
  assert.equal(b.respawn,1)
  assert.equal(s.round!.rest,0)
  s.strike[2]=2
  tick(s)
  assert.equal(s.round!.winner,'2')
  assert.deepEqual(s.ants.map(p=>p.lives),[0,0,1])
})
