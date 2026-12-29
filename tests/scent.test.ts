import test from 'node:test'
import assert from 'node:assert/strict'
import { scent,side,tile } from '../src/sim/minigames/scent.ts'
import { powerUps } from '../src/sim/content.ts'
import { stick,stepDuel } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0,defender:id==='1'}))
const center=tile(0,0)
function clear(){
  const s=scent.init(pair,7)
  s.ink.fill('')
  s.scores={0:0,1:0}
  s.ants.forEach((p,i)=>Object.assign(p,{x:0,y:i*5}))
  return s
}
test('crossing a rival tile takes it, a dash claims three wide and recharges in three seconds',()=>{
  const s=clear()
  s.ink[center]='1';s.scores[1]=1
  scent.step(s,{0:stick(1,0,true)},DT)
  for(const i of [-side,0,side])assert.equal(s.ink[center+i],'0')
  assert.deepEqual(s.scores,{0:3,1:0})
  for(let k=0;k<179;k++)scent.step(s,{},DT)
  assert.equal(s.ants[0].cooldown,1)
  scent.step(s,{0:stick(-1,0,true)},DT)
  assert.equal(s.ants[0].cooldown,180)
})
test('opposing dashes leave disputed tiles alone in either order',()=>{
  for(const reverse of [true,false]){
    const s=clear()
    s.ants[0].y=-1.36;s.ants[1].y=1.36
    if(reverse)s.ants.reverse()
    scent.step(s,{0:stick(1,0,true),1:stick(-1,0,true)},DT)
    assert.equal(s.ink[center],'')
    assert.deepEqual(s.scores,{0:2,1:2})
    s.tick=1320
    assert.ok(scent.over(s))
    assert.equal(scent.result(s).ranking[0],'1')
  }
})
test('more troops and sugar increase pace, growth extends a dash, bark protects a late claim',()=>{
  const s=scent.init([pair[0],{...pair[1],lives:3}],79)
  const [a,b]=s.ants
  scent.step(s,{0:stick(1,0),1:stick(1,0)},DT)
  assert.ok(a.vx>b.vx)
  const t=clear()
  t.ink[center]='1';t.scores[1]=1;t.tick=1280
  powerUps['Bark shield'](t.ants[1])
  powerUps['Growth spurt'](a)
  powerUps['Sugar rush'](a)
  scent.step(s,{0:stick(1,0,true),1:stick(1,0,true)},DT)
  assert.ok(a.dash>b.dash&&a.vx>b.vx)
  scent.step(t,{0:stick(1,0,true)},DT)
  assert.equal(t.ink[center],'1')
  assert.equal(t.ants[1].shield,0)
})
test('four live scores match the tiles throughout a short fight',()=>{
  const s=scent.init([...pair,{...pair[0],id:'2'},{...pair[0],id:'wild'}],411)
  while(!scent.over(s)){
    stepDuel(scent,s,{})
    for(const p of s.ants)assert.equal(s.scores[p.id],s.ink.filter(v=>v===p.id).length)
  }
  assert.equal(s.tick,540)
  assert.equal(s.scores[scent.result(s).ranking[0]],Math.max(...Object.values(s.scores)))
})
