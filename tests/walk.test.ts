// Free walking uses the same ground and stepped inputs as a real match.
import test from 'node:test'
import { PerspectiveCamera, Vector3 } from 'three'
import { blend, remember } from '../src/client/blend.ts'
import { followAnt, heading, lookToward, resetView, steer, toggleView, turnView, view3 } from '../src/client/follow.ts'
import assert from 'node:assert/strict'
import { hills, links, spots } from '../src/sim/board.ts'
import { champion, climbs, crumb, followers, ground, props, scale, solids, walk } from '../src/sim/walk.ts'
import { arena, idle } from '../src/sim/mini.ts'
import { newWorld } from '../src/sim/world.ts'

test('all six hills meet their spots at map height and props can be climbed',()=>{
  assert.equal(Object.keys(hills).length,6)
  assert.equal(scale,6)
  for(const s of Object.values(spots)){
    assert.ok(Math.abs(ground(s.x*scale,s.z*scale)-s.y*scale)<.01,JSON.stringify(s))
  }
  for(const prop of climbs){
    const p=champion('g')
    p.x=(prop.x-prop.r-.2)*scale;p.z=prop.z*scale;p.y=ground(p.x,p.z)
    for(let i=0;i<300&&p.y<prop.h*scale;i++)walk(p,{...idle,x:1})
    assert.equal(p.y,prop.h*scale)
  }
})
test('a turn follows the route, leaving the last ant on the previous leg',()=>{
  const p=champion('g')
  Object.assign(p,{count:3,x:4,z:4,trail:[[4,0],[0,0],[-4,0]]})
  const line=followers(p)
  assert.equal(line.length,3)
  assert.ok(line[0].z>0&&line[0].x===4)
  assert.ok(line[2].z===0&&line[2].x<1)
  for(let n=0;n<300;n++)walk(p,{...idle,x:1})
  assert.ok(p.trail.length<=14)
  assert.deepEqual(followers(structuredClone(p)),followers(p))
})
test('dash from rest takes the requested direction and a jump lands once on the yard',()=>{
  const p=champion('g')
  Object.assign(p,{x:0,y:0,z:0})
  walk(p,{...idle,x:1,dash:true,jump:true})
  assert.ok(p.vx>0&&Math.abs(p.vz)<.001&&p.vy>0)
  for(let i=0;i<9;i++)walk(p,{...idle,x:1,jump:true})
  assert.ok(p.vx>14&&p.y>1)
  for(let i=0;i<60;i++)walk(p,{...idle,jump:true})
  assert.equal(p.y,ground(p.x,p.z))
})
test('an ant slides around every solid thing and never ends up inside one',()=>{
  const inside=(x:number,z:number)=>Math.max(...solids.map(s=>s.r-Math.hypot(x/scale-s.x,z/scale-s.z)))
  for(const s of solids)for(let k=0;k<8;k++){
    const a=k*Math.PI/4,x=Math.sin(a),z=Math.cos(a),p=champion('g')
    // Aim a little off the middle, as anyone would.
    Object.assign(p,{x:(s.x-3.5*x+.3*z)*scale,z:(s.z-3.5*z-.3*x)*scale})
    if(Math.abs(p.x)>160||Math.abs(p.z)>120||inside(p.x,p.z)>-.2)continue
    p.y=ground(p.x,p.z)
    for(let i=0;i<240;i++){
      walk(p,{...idle,x,y:z,dash:i===30})
      assert.ok(inside(p.x,p.z)<0,s.kind+' from side '+k)
    }
  }
  for(let seed=0;seed<3000;seed++){const {x,z}=crumb(seed);assert.ok(inside(x,z)<0)}
})
test('every spot can be walked to along every path',()=>{
  const reached=new Set<string>()
  for(const [i,j] of links)for(const [from,to] of [[i,j],[j,i]]){
    const p=champion('g'),a=spots[from],b=spots[to]
    Object.assign(p,{x:a.x*scale,z:a.z*scale,y:a.y*scale})
    for(let n=0;n<900&&!reached.has(from+to);n++){
      const dx=b.x*scale-p.x,dz=b.z*scale-p.z,d=Math.hypot(dx,dz)
      if(d<2)reached.add(from+to).add(to)
      walk(p,{...idle,x:dx/d,y:dz/d})
    }
    assert.ok(reached.has(from+to),from+' to '+to)
  }
  assert.ok(Object.keys(spots).every(i=>reached.has(i)))
  assert.equal(Object.keys(spots).length,38)
})
test('an ant keeps its feet down every slope, even dashing, but falls off a prop',()=>{
  const p=champion('g')
  Object.assign(p,{x:hills.c.x*scale,z:hills.c.z*scale})
  p.y=ground(p.x,p.z)
  for(let i=0;i<200;i++){
    walk(p,{...idle,y:1,dash:i%60===0})
    assert.equal(p.y,ground(p.x,p.z),'step '+i)
  }
  const can=props[0]
  Object.assign(p,{x:can.x*scale,z:can.z*scale,y:can.h*scale,vx:0,vz:0,dash:0,cool:0})
  let falling=0
  for(let i=0;i<200;i++){walk(p,{...idle,x:1});falling+=+(p.y>ground(p.x,p.z)+.02)}
  assert.ok(falling>30)
  assert.equal(p.y,0)
})
test('a jump pressed just before landing or just after an edge works once',()=>{
  const p=champion('g'),can=props[0]
  const jumps=(steps:number,press:(i:number)=>boolean,x=0)=>{
    let n=0
    for(let i=0;i<steps;i++){const v=p.vy;walk(p,{...idle,x,jump:press(i)});n+=+(p.vy>9&&v<=9)}
    return n
  }
  Object.assign(p,{x:0,z:0,y:1.5,vy:-8})
  assert.equal(jumps(90,i=>i===3),1)
  Object.assign(p,{y:0,vy:0})
  assert.equal(jumps(90,i=>i%2===0&&i<30),1)
  assert.equal(jumps(90,()=>true),1)
  Object.assign(p,{x:can.x*scale,z:can.z*scale,y:can.h*scale,vx:0,vz:0,vy:0})
  for(let off=0;off<4;off+=+(p.y>ground(p.x,p.z)+.02))walk(p,{...idle,x:1})
  assert.equal(jumps(8,i=>i===0,1),1)
  assert.equal(jumps(8,i=>i===4,1),0)
})
test('hills almost never hide the ant from the view from above, wherever it stands on them',()=>{
  const camera=new PerspectiveCamera(),a=champion('g')
  const high=(x:number,z:number)=>ground(x*scale,z*scale)/scale
  let seen=0,all=0,time=0
  resetView();toggleView()
  for(const h of Object.values(hills))for(let r=.3;r<9;r+=.3)for(let k=0;k<24;k++){
    const x=h.x+r*Math.cos(k*Math.PI/12),z=h.z+r*Math.sin(k*Math.PI/12),y=high(x,z)
    Object.assign(a,{x:x*scale,y:y*scale,z:z*scale})
    followAnt(camera,a,time+=9)
    const eye=camera.position
    let clear=true
    for(let i=1;i<=40&&clear;i++){
      const t=i/40
      clear=y+.2+t*(eye.y-y-.2)>high(x+t*(eye.x-x),z+t*(eye.z-z))
    }
    seen+=+clear;all++
  }
  assert.ok(seen/all>.985,String(seen/all))
})
test('drawing blends between steps, turns the short way, cuts on a respawn and leaves the game as it was',()=>{
  const s=newWorld(3),a=s.players[0].ant,duel=arena(['0','1'].map(id=>({id,lives:3,speed:1,power:1,shield:0})),5,7)
  const [p,q]=duel.ants
  a.facing=3;q.respawn=1
  remember(s,duel)
  a.x+=.2;a.facing=-3;p.x+=.1;q.x+=.1;q.respawn=0;s.players[1].ant.x+=30
  const now=structuredClone({s,duel})
  const settle=blend(.5,s,duel)
  assert.ok(Math.abs(a.x-now.s.players[0].ant.x+.1)<1e-9)
  assert.ok(Math.cos(a.facing)<-.999)
  assert.ok(Math.abs(p.x-now.duel.ants[0].x+.05)<1e-9)
  assert.equal(q.x,now.duel.ants[1].x)
  assert.equal(s.players[1].ant.x,now.s.players[1].ant.x)
  settle()
  assert.deepEqual({s,duel},now)
})
test('the view from above never turns, tilts or changes distance, and a jump does not move it',()=>{
  const camera=new PerspectiveCamera(),a=champion('g'),h=hills.g
  Object.assign(a,{x:(h.x+11)*scale,y:0,z:h.z*scale})
  resetView();toggleView()
  let time=2000
  followAnt(camera,a,time)
  const turned=camera.quaternion.clone(),from=camera.position.x-a.x/scale,back=camera.position.z-a.z/scale
  let steepest=0
  for(let i=0;i<900;i++){
    const angle=i/60,was=camera.position.y
    walk(a,{...idle,x:i<300?-1:Math.cos(angle),y:i<300?0:Math.sin(angle)})
    followAnt(camera,a,time+=1/60)
    assert.ok(camera.quaternion.equals(turned))
    assert.ok(Math.abs(camera.position.x-a.x/scale-from)<1e-9&&Math.abs(camera.position.z-a.z/scale-back)<1e-9)
    steepest=Math.max(steepest,Math.abs(camera.position.y-was)*60)
  }
  assert.ok(steepest<3.2,String(steepest))
  Object.assign(a,{x:0,y:0,z:0,vx:0,vy:0,vz:0});a.y=ground(0,0)
  followAnt(camera,a,time+=9)
  const rest=camera.position.y
  for(let i=0;i<60;i++){walk(a,{...idle,jump:i<3});followAnt(camera,a,time+=1/60)}
  assert.ok(Math.abs(camera.position.y-rest)<1e-6)
})
test('from behind, only you turn the view, and it stays over the ground with your ant in it',()=>{
  const camera=new PerspectiveCamera(55,1.6,.1,200),a=champion('g'),h=hills.g,p=new Vector3()
  let time=4000,tip=0,out=0,n=0
  for(let k=0;k<8;k++){
    const w=k*Math.PI/4+.2,dx=Math.sin(w),dz=Math.cos(w)
    Object.assign(a,{x:(h.x-dx*9.5)*scale,z:(h.z-dz*9.5)*scale,vx:0,vy:0,vz:0,facing:w});a.y=ground(a.x,a.z)
    resetView();followAnt(camera,a,time+=9)
    const yaw=camera.rotation.y
    for(let i=0;i<500;i++){
      const was=camera.rotation.x
      walk(a,{...idle,x:dx,y:dz});followAnt(camera,a,time+=1/60);camera.updateMatrixWorld()
      assert.ok(Math.abs(camera.rotation.y-yaw)<1e-9&&Math.abs(camera.rotation.z)<1e-9)
      assert.ok(camera.position.y>ground(camera.position.x*scale,camera.position.z*scale)/scale+.1)
      tip=Math.max(tip,Math.abs(camera.rotation.x-was)*60)
      p.set(a.x/scale,a.y/scale+.12,a.z/scale).project(camera)
      out+=+(Math.abs(p.x)>.98||Math.abs(p.y)>.98);n++
    }
  }
  assert.ok(tip<.9,String(tip));assert.ok(out/n<.01,String(out/n))
})
test('forward goes where you look, and turning is the same at any frame rate',()=>{
  const camera=new PerspectiveCamera(),a=champion('g')
  let time=5000
  const frames=(hz:number,seconds:number)=>{for(let i=0;i<Math.round(hz*seconds);i++)followAnt(camera,a,time+=1/hz)}
  const turned=[60,120].map(hz=>{
    resetView();lookToward(0,-1);frames(hz,.1);steer(1);frames(hz,.5);steer(0);frames(hz,.4)
    return view3.yaw
  })
  assert.ok(turned[0]<-.8&&Math.abs(turned[0]-turned[1])<.05,String(turned))
  lookToward(1,0)
  const go=heading(0,-1)
  assert.ok(Math.abs(go.x-1)<1e-9&&Math.abs(go.y)<1e-9)
  turnView(0,9);assert.ok(view3.pitch<1.1)
  toggleView();assert.deepEqual(heading(0,-1),{x:0,y:-1})
  const still=view3.yaw;turnView(2,0);assert.equal(view3.yaw,still)
  toggleView()
})
