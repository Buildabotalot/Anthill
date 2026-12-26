import test from 'node:test'
import assert from 'node:assert/strict'
import { DT } from '../src/sim/random.ts'
import { idle, stick } from '../src/sim/mini.ts'
import { hose } from '../src/sim/minigames/hose.ts'
import { soccer, pitch } from '../src/sim/minigames/soccer.ts'
import { curl } from '../src/sim/minigames/curl.ts'
import { crumb } from '../src/sim/minigames/crumb.ts'

for(const n of [3,4]){
  const fs=Array.from({length:n},(_,i)=>({id:String(i),speed:1,power:1,lives:5,shield:0}))
  test(n+' bases have equal runs and each goal accepts a kick from midfield',()=>{
    for(const game of [crumb,soccer]){
      const s=game.init(fs,9)
      const radii=s.ants.map(p=>Math.hypot(p.x,p.y))
      assert.ok(Math.max(...radii)-Math.min(...radii)<.001)
    }
    for(const [i,g] of pitch(n).entries()){
      const s=soccer.init(fs,7),last=String((i+1)%n)
      assert.ok(Math.abs(Math.hypot(g.x,g.y)-7)<.001)
      Object.assign(s.pea,{x:g.x*.92,y:g.y*.92,vx:2*g.x,vy:2*g.y,last})
      soccer.step(s,{},DT)
      assert.equal(s.scorer,last)
    }
  })
  test(n+' curlers and hose jumpers get a turn at every mark',()=>{
    const h=hose.init(fs,19),c=curl.init(fs,1)
    const angles=new Set<string>(),marks=new Set<number>()
    for(let i=0;i<n;i++){
      Object.assign(h.round!,{winner:'0',rest:1})
      hose.step(h,{},DT)
      angles.add(String(h.ants[0].start))
      marks.add(c.ants[0].x)
      curl.step(c,{0:stick(0,-1,true)},DT)
      curl.step(c,{0:idle},DT)
      while(c.ants[0].cooldown)curl.step(c,{},DT)
    }
    assert.equal(marks.size,n)
    assert.equal(angles.size,n)
  })
}
