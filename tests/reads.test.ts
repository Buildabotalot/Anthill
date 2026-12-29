import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { initDuel, stepDuel, stick } from '../src/sim/mini.ts'
import { tug, cueFor } from '../src/sim/minigames/tug.ts'
import { DT } from '../src/sim/random.ts'

const fs=['0','1'].map(id=>({id,speed:1,power:1,shield:0,lives:5,defender:id==='1'}))
const pulls=Array.from({length:16},(_,i)=>34+68*i-i*i)
for(const [id,start,period] of [['sprint',6,21],['snail',53,53],['tug',21,23]] as const){
  test(id+' rejects a faster blind cadence too',()=>{
    const g=games[id]
    let wins=0
    for(let seed=60000;seed<60128;seed++){
      const s=initDuel(g,fs,seed)
      while(!g.over(s))stepDuel(g,s,{0:stick(0,0,(s.tick+1-start)%period===0)})
      if(g.result(s).ranking[0]==='0')wins++
    }
    assert.ok(wins<64,id+' won '+wins+' of 128')
  })
}

for(const id of ['sprint','tug','snail','hose','twig','jump'] as const){
  test(id+' rewards responding over repeating the old winning pattern',()=>{
    const g=games[id]
    let wins=0
    for(let seed=19000;seed<19048;seed++){
      const s=initDuel(g,fs,seed),p=s.ants.find(p=>p.id==='0')!
      while(!g.over(s)){
        const t=s.tick+1
        const tap=id==='sprint'?t>=69&&(t-69)%46===0:id==='tug'?pulls.includes(t):
          id==='snail'?t>=39&&(t-39)%38===0:id==='hose'?t%44===10:
          id==='twig'?t%48===0:p.x>=-2.18&&p.x< -2
        stepDuel(g,s,{0:stick(0,id==='twig'?-Math.sign(p.y):0,tap)})
      }
      if(g.result(s).ranking[0]==='0')wins++
    }
    assert.ok(wins<24,id+' won '+wins+' of 48 without watching')
  })
}

test('a rival chooses when the counter window opens',()=>{
  for(const wait of [12,24]){
    const s=tug.init(fs,32)
    while(!s.call)tug.step(s,{},DT)
    for(let i=1;i<wait;i++)tug.step(s,{},DT)
    assert.equal(cueFor(s,'1'),0)
    tug.step(s,{0:stick(0,0,true)},DT)
    assert.equal(cueFor(s,'1'),s.call+wait)
  }
})

test('following the last stride beats every fixed delay after gold',async()=>{
  const {jump}=await import('../src/sim/minigames/jump.ts')
  function wins(delay?:number){
    let won=0
    for(let i=0;i<40;i++){
      const s=initDuel(jump,fs,(0x612f3a+Math.imul(i,0x9e3779b1))>>>0)
      const p=s.ants.find(a=>a.id==='0')!
      while(!jump.over(s)){
        const tap=delay?!!s.flash&&s.tick+1-s.flash===delay:
          p.x< -2&&p.x+p.vx/60>=-2.001
        stepDuel(jump,s,{0:stick(0,0,tap)})
      }
      if(jump.result(s).ranking[0]==='0')won++
    }
    return won
  }
  const best=Math.max(...Array.from({length:13},(_,i)=>wins(i+12)))
  assert.ok(wins()>best+10)
})

test('a berry intercepts a steady circle but a reversal can dodge the lob',async()=>{
  const {berry}=await import('../src/sim/minigames/berry.ts')
  function escapes(reverse:boolean,keyboard=false){
    let won=0
    for(let seed=1;seed<=16;seed++){
      const s=initDuel(berry,fs,seed),p=s.ants.find(a=>a.id==='1')!
      let dir=1,keys=stick(0,0)
      while(!berry.over(s)){
        if(reverse&&s.shots.some(b=>b.age===13))dir=-dir
        // Eight-way steering traces a wider circle along the very edge.
        if(keyboard&&s.tick%8===0){
          const angle=Math.round(Math.atan2(p.x,-p.y)*4/Math.PI)*Math.PI/4
          keys=stick(Math.round(Math.cos(angle)),Math.round(Math.sin(angle)))
        }
        stepDuel(berry,s,{1:keyboard?keys:stick(-dir*p.y,dir*p.x)})
      }
      if(berry.result(s).ranking[0]==='1')won++
    }
    return won
  }
  assert.ok(escapes(false)<8)
  assert.ok(escapes(false,true)<8)
  assert.ok(escapes(true)>8)
})
