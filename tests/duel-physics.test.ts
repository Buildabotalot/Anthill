import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { DT } from '../src/sim/random.ts'
import { release } from '../src/sim/physics.ts'
import { cuts } from '../src/sim/minigames/fracture.ts'

const roster=Array.from({length:4},(_,i)=>({id:String(i),power:1,speed:1,lives:5,shield:0}))
test('a whole cookie fractures deterministically and the fallen ants stay on the soil',()=>{
  function run(){
    const g=games.cookie,s=g.init(roster,13)
    try{
      for(const t of s.tiles)t.breaks=5
      for(let n=0;n<5;n++)g.step(s,{},DT)
      assert.ok(cuts.length>=5&&cuts.length<=8)
      assert.equal(s.chunks?.length,s.tiles.length*cuts.length)
      assert.ok(new Set(cuts.map(c=>Math.hypot(c.x,c.z))).size>3)
      for(let n=0;n<75;n++)g.step(s,{},DT)
      assert.ok(s.chunks!.every(c=>c[2]>-4&&c[2]<-2))
      assert.ok(s.chunks!.some(c=>Math.abs(c[7])<.6))
      assert.ok(s.ants.every(p=>p.landed&&p.respawn&&p.height< -2.5))
      const snapshot=JSON.stringify(s)
      while(s.round!.rest)g.step(s,{},DT)
      assert.equal(s.chunks?.length,0)
      assert.ok(s.ants.every(p=>!p.landed))
      return snapshot
    }finally{release(s)}
  }
  assert.ok(run()===run())
})

import { maxGrade, surface } from '../src/sim/minigames/rock.ts'
test('a pile-up tips the cap toward the load, carries planted feet and pulls ants downhill',()=>{
  const g=games.sumo,s=g.init(roster,22),r=s.rock!
  s.ants.forEach((p,i)=>Object.assign(p,{x:4.7,y:1.5*(i-1.5)}))
  try{
    for(let tick=0;tick<40;tick++){
      g.step(s,{},DT)
      assert.ok(Math.hypot(r.x,r.z)<=maxGrade+1e-6)
      for(const p of s.ants)assert.ok(Math.abs(surface(r,p.x,p.y)-p.height)<.02)
    }
    assert.ok(r.x>.095&&Math.abs(r.z)<.001)
    assert.ok(s.ants.every(p=>p.x>4.85&&p.vx>.2))
    for(const p of s.ants){p.x=-4;p.height=surface(r,p.x,p.y)}
    for(let i=0;i<40;i++)g.step(s,{},DT)
    assert.ok(r.x< -.095)
  }finally{release(s)}
})
