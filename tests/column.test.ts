import test from 'node:test'
import assert from 'node:assert/strict'
import { column, forget, heave, marching } from '../src/client/column.ts'
import { solids } from '../src/sim/walk.ts'

const dt=1/60,pace=2.33
// Walks straight ahead and gives the drawn speed at each step.
function walk(seconds:number,load:number,from=0){
  const speeds:number[]=[];let last=heave('0',from,0,load,dt).x,x=from
  for(let i=0;i<seconds*60;i++){x+=pace*dt;const at=heave('0',x,0,load,dt).x;speeds.push((at-last)/dt);last=at}
  return {speeds,x,behind:x-last}
}
test('nothing changes until an ant pushes something, and seeds hardly count',()=>{
  forget();assert.equal(walk(2,0).behind,0)
  forget();assert.ok(Math.min(...walk(2,.01).speeds)>.95*pace)
})
test('a sugar cube slows the drawn ant for a moment, never by more than half its length, and it catches up after',()=>{
  forget();const push=walk(1.5,.1)
  assert.ok(Math.min(...push.speeds)<.65*pace&&Math.min(...push.speeds)>.4*pace,`${Math.min(...push.speeds)}`)
  assert.ok(push.behind>.2&&push.behind<.35,`${push.behind}`)
  const free=walk(1.5,0,push.x);assert.equal(free.behind,0)
  // No jerk either way: never faster than a third over walking pace.
  assert.ok(Math.max(...free.speeds)<1.34*pace)
})
test('an ant that stops stays where it is drawn',()=>{
  forget();const {x,behind}=walk(1,.1)
  for(let i=0;i<120;i++)assert.ok(Math.abs(x-heave('0',x,0,0,dt).x-behind)<1e-9)
})

// Leads n ants along legs of [seconds, east, south] and looks at every step.
function lead(n:number,legs:number[][],start={x:0,z:0}){
  forget()
  let {x,z}=start,way=Math.atan2(legs[0][1],legs[0][2]),was:number[][]=[],line:ReturnType<typeof column>=[]
  const seen={near:9,apart:9,fast:0,jerk:0,side:0,steps:0}
  for(const [seconds,vx,vz] of legs)for(let i=0;i<seconds*60;i++){
    x+=vx*dt;z+=vz*dt;if(vx||vz)way=Math.atan2(vx,vz)
    line=column('0',x,z,way,n,dt,[],()=>null,()=>0)
    const now=line.map(a=>[a.x,a.z])
    now.forEach(([ax,az],j)=>{
      seen.near=Math.min(seen.near,Math.hypot(ax-x,az-z))
      now.forEach(([bx,bz],k)=>{if(k!==j)seen.apart=Math.min(seen.apart,Math.hypot(ax-bx,az-bz))})
      if(!was[j])return
      const mx=ax-was[j][0],mz=az-was[j][1],moved=Math.hypot(mx,mz)
      seen.fast=Math.max(seen.fast,moved/dt)
      if(moved/dt>.6){seen.steps++;seen.side+=+(Math.abs(Math.atan2(Math.sin(Math.atan2(mx,mz)-line[j].way),Math.cos(Math.atan2(mx,mz)-line[j].way)))>1)}
    })
    was=now
  }
  return {...seen,side:seen.side/Math.max(1,seen.steps),x,z,line}
}
test('six ants walk behind in order, spread out, and face the way they go',()=>{
  const r=lead(6,[[3,0,-pace]])
  r.line.forEach((a,j)=>{assert.ok(a.z>r.z+.4+.42*j&&a.z<r.z+.95+.42*j,`${j} ${a.z-r.z}`);assert.ok(Math.abs(a.x-r.x)<.33)})
  assert.ok(r.apart>.28,`${r.apart}`);assert.ok(r.near>.5,`${r.near}`);assert.ok(r.side<.02,`${r.side}`)
})
test('they stop when you stop, and then stay exactly there for 30 seconds',()=>{
  forget();lead(6,[[2,pace,0],[2,0,0]])
  const at=(s:number)=>JSON.stringify(Array.from({length:s*60},()=>column('0',2*pace,0,Math.PI/2,6,dt,[],()=>null,()=>0)).at(-1)!.map(a=>[a.x,a.z,a.way]))
  const before=at(1);assert.ok(!marching());assert.equal(at(30),before)
})
test('after a dash they hurry, and are back in place within 3 seconds',()=>{
  const r=lead(6,[[1,0,-pace],[.2,0,-5.8],[3,0,-pace]])
  assert.ok(r.fast<5.6,`${r.fast}`)
  r.line.forEach((a,j)=>assert.ok(a.z<r.z+1.15+.43*j,`${j} ${a.z-r.z}`))
})
test('turning back through them, they step aside instead of being walked over',()=>{
  const r=lead(6,[[2,0,-pace],[.17,.7*pace,0],[2,0,pace],[2,0,0]])
  assert.ok(r.near>.2,`${r.near}`);assert.ok(r.apart>.14,`${r.apart}`);assert.ok(r.side<.25,`${r.side}`)
})
test('they start in line behind you, also when your trail starts right where you stand',()=>{
  for(const trail of [[],[[3,4]],[[3,4],[3,4.1],[3,4.3]]]){
    forget();const line=column('0',3,4,Math.PI,6,dt,trail,()=>null,()=>0)
    line.forEach((a,j)=>assert.ok(a.z>4.45+.4*j&&a.z<4.9+.45*j&&Math.abs(a.x-3)<.3,`${trail.length} ${j} ${a.x},${a.z}`))
  }
})
test('ants you add walk over from the spot, and nobody jumps',()=>{
  forget();column('0',0,0,Math.PI,2,dt,[],()=>null,()=>0)
  const seat=(j:number)=>[.6*j-1,-.6];let line=column('0',0,0,Math.PI,5,dt,[],seat,()=>0).map(a=>[a.x,a.z])
  for(let i=0;i<240;i++){
    const now=column('0',0,0,Math.PI,5,dt,[],seat,()=>0).map(a=>[a.x,a.z])
    now.forEach(([x,z],j)=>assert.ok(Math.hypot(x-line[j][0],z-line[j][1])<.06));line=now
  }
  assert.ok(!marching());line.forEach(([,z],j)=>assert.ok(z>.4+.4*j,`${j} ${z}`))
})
test('an ant whose place is inside something solid gives up and stands still beside it',()=>{
  for(const b of [...solids].filter(b=>b.r>.2).slice(0,6)){
    // Walk just past its edge, so the ants on that side belong inside it.
    const x=b.x+b.r+.1
    const r=lead(6,[[1.5,0,pace],[4,0,0]],{x,z:b.z-1.5*pace+1.2})
    assert.ok(!marching(),`${b.x},${b.z}`)
    r.line.forEach(a=>assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>b.r))
  }
})
