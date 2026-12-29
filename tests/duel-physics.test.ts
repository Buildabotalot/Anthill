import test from 'node:test'
import { recoil } from '../src/client/impact.ts'
import { listener } from '../src/client/cues.ts'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { DT } from '../src/sim/random.ts'
import { release } from '../src/sim/physics.ts'
import { maxGrade, surface } from '../src/sim/minigames/rock.ts'
import { cuts } from '../src/sim/minigames/fracture.ts'

const roster=Array.from({length:4},(_,i)=>({id:String(i),power:1,speed:1,lives:5,shield:0}))
test('a whole cookie fractures deterministically and the fallen ants stay on the soil',()=>{
  function run(){
    const g=games.cookie,s=g.init(roster,13)
    try{
      for(const t of s.tiles)t.breaks=12
      for(let n=0;n<11;n++){
        g.step(s,{},DT)
        assert.equal(s.chunks?.length??0,0)
        assert.ok(s.ants.every(p=>!p.falling&&!p.stun&&p.height===0))
      }
      g.step(s,{},DT)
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

test('a side blow spins the head and abdomen in opposite directions, a centered blow stays straight',()=>{
  function strike(offset:number){
    const s=games.sumo.init(roster.slice(0,2),7),[p,q]=s.ants
    Object.assign(p,{x:-2.25,y:offset,vx:15,dash:7,facing:Math.PI/2})
    Object.assign(q,{x:0,y:0,facing:0})
    try{
      for(let i=0;i<16;i++)games.sumo.step(s,{},DT)
      return q.facing
    }finally{release(s)}
  }
  assert.ok(Math.abs(strike(0))<.01)
  assert.ok(strike(.64)>.5&&strike(-.8)< -.5)
})

test('the cap releases an ant the instant it crosses the lip, including a launch above the rim',()=>{
  for(const height of [0,.7]){
    const s=games.sumo.init(roster.slice(0,2),81),p=s.ants[0]
    Object.assign(p,{x:6.97,y:0,vx:10,height,vh:height?3:0})
    try{
      games.sumo.step(s,{},DT)
      assert.ok(p.x>s.radius&&p.falling)
      for(let i=0;i<12;i++)games.sumo.step(s,{},DT)
      assert.ok(p.height<height)
    }finally{release(s)}
  }
})

test('contact location, recoil, tumble and sound scale with the actual blow',()=>{
  function collide(speed:number){
    const g=games.sumo,s=g.init(roster.slice(0,2),7)
    s.ants.forEach((p,i)=>{
      const sign=i?-1:1
      Object.assign(p,{x:-1.06*sign,y:0,facing:sign*Math.PI/2,dash:6,vx:speed*sign})
    })
    try{
      for(let i=0;i<6;i++)g.step(s,{},DT)
      const [a,b]=s.effects
      assert.ok(a.kind==='hit'&&b.kind==='hit')
      assert.ok(Math.abs(a.x)<.01&&Math.abs(a.height-.5)<.01)
      assert.ok(a.dx<-.99&&b.dx>.99)
      const peaks:number[]=[],hear=listener()
      const sound=(arena:typeof s)=>{
        for(const c of hear({world:null,arena,countdown:0,left:0,winner:'',mine:()=>true}))if(c.name==='hit')peaks.push(c.strength)
      }
      sound({...s,tick:0,effects:[]})
      sound(s)
      sound(structuredClone(s))
      g.step(s,{},DT)
      sound(s)
      assert.deepEqual(peaks,[a.strength])
      return {peak:a.strength,kick:recoil(s,a.id)!.amount,roll:s.ants[0].roll}
    }finally{release(s)}
  }
  const tap=collide(5),dash=collide(15)
  assert.ok(dash.peak>tap.peak&&dash.peak<=1&&dash.kick>tap.kick)
  assert.ok(!tap.roll&&dash.roll)
})

test('smaller armies resist shoves in both games, with a cap and no bonus for losing lives',()=>{
  for(const game of [games.sumo,games.cookie]){
    function hit(initial:number,lives=initial){
      const s=game.init([roster[0],{...roster[1],lives:initial}],7)
      const [p,q]=s.ants
      Object.assign(p,{x:-1.31,y:0,vx:14,dash:6,facing:Math.PI/2})
      Object.assign(q,{x:0,y:0,lives,facing:-Math.PI/2})
      try{
        game.step(s,{},DT)
        return q.vx
      }finally{release(s)}
    }
    const equal=hit(5)
    assert.ok(equal>0)
    assert.equal(hit(5,2),equal)
    assert.ok(hit(2)<hit(4)&&hit(4)<equal)
    assert.ok(hit(1)>=.599*equal)
  }
})

test('a dash transfers momentum once at the center, slope and rim',()=>{
  for(const x of [0,2,4])for(const tick of [0,192]){
    const s=games.sumo.init([roster[0],{...roster[1],defender:true}],7),[p,q]=s.ants
    s.tick=tick
    Object.assign(p,{x:x-2.04,y:0,vx:15,dash:8,facing:Math.PI/2})
    Object.assign(q,{x,y:0,facing:-Math.PI/2})
    try{
      for(let i=0;i<6&&!s.effects.length;i++)games.sumo.step(s,{},DT)
      const hit=s.effects.find(e=>e.kind==='hit'&&e.id===q.id)
      assert.ok(hit?.kind==='hit')
      assert.ok(q.vx>9)
      assert.ok(p.vx**2+p.vy**2+q.vx**2+q.vy**2<=225)
      assert.ok(Math.abs(hit.strength-Math.hypot(q.vx,q.vy)/20)<.001)
    }finally{release(s)}
  }
})

test('bark catches one Cookie slip and leaves the next one to the player',()=>{
  const s=games.cookie.init([{...roster[0],shield:1},roster[1]],5)
  const p=s.ants[0]
  try{
    for(const bounce of [true,false]){
      Object.assign(p,{x:-9,y:0,height:-.1,vh:-2,hop:0,edge:5,falling:true})
      games.cookie.step(s,{},DT)
      assert.equal(p.shield,0)
      assert.equal(p.vh>0,bounce)
      assert.equal(p.falling,!bounce)
    }
  }finally{release(s)}
})

test('balanced Sumo replays tilt in seeded, rotating directions',()=>{
  function tips(seed:number){
    const g=games.sumo,s=g.init(roster.slice(0,2),seed)
    try{
      return [1,2].map(()=>{
        s.round!.rest=1
        g.step(s,{},DT)
        s.round!.ready=0;s.tick=s.round!.began+42
        g.step(s,{},DT)
        return [s.rock!.x,s.rock!.z]
      })
    }finally{release(s)}
  }
  const a=tips(37)
  assert.deepEqual(tips(37),a)
  assert.notDeepEqual(a[0],a[1])
  assert.notDeepEqual(tips(38)[0],a[0])
})
