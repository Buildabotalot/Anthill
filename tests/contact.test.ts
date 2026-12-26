import test from 'node:test'
import assert from 'node:assert/strict'
import { curl } from '../src/sim/minigames/curl.ts'
import { soccer } from '../src/sim/minigames/soccer.ts'
import { distance } from '../src/sim/minigames/field.ts'
import { stepDuel,stick,idle } from '../src/sim/mini.ts'

const pair=['0','1'].map(id=>({id,lives:5,speed:1,mass:1,power:1,shield:0}))
test('a glancing path transfers momentum even when both endpoints clear the stone',()=>{
  const s=curl.init(pair,37)
  s.stones=[{x:-.4,y:.85,vx:.8,vy:0,id:'0'},{x:0,y:0,vx:0,vy:0,id:'1'}]
  stepDuel(curl,s,{0:idle,1:idle})
  const [a,b]=s.stones
  assert.ok(b.vx>0&&b.vy<0&&distance(a,b)>=.9)
  assert.ok(Math.abs(a.vx+b.vx-.8*.92)<1e-8)
})
test('overlapping stones separate at rest',()=>{
  const s=curl.init(pair,37)
  s.stones=pair.map(({id})=>({id,x:0,y:0,vx:0,vy:0}))
  for(let i=0;i<30;i++)stepDuel(curl,s,{0:idle,1:idle})
  assert.ok(distance(s.stones[0],s.stones[1])>=.89999)
})
test('players pressing into one sideline stay inside and apart in both mass orders',()=>{
  for(const heavy of ['','0','1']){
    const s=soccer.init(pair.map(p=>({...p,mass:p.id===heavy?1.3:1})),9)
    for(let i=0;i<450;i++){
      const [a,b]=s.ants
      stepDuel(soccer,s,{0:stick(9.4-a.x,-a.y),1:stick(9.4-b.x,-b.y)})
      assert.ok(distance(a,b)>1.3399)
      assert.ok(s.ants.every(p=>Math.abs(p.x)<=9.42&&Math.abs(p.y)<=6.42))
    }
  }
})
