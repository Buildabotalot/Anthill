// Free walking uses the same ground and stepped inputs as a real match.
import test from 'node:test'
import { PerspectiveCamera } from 'three'
import { blend, remember } from '../src/client/blend.ts'
import { clearAngle, followAnt, frameAnt, lookAhead, lookAround, resetView, steer, view3 } from '../src/client/follow.ts'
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
test('turning on the slopes keeps the lens clear of the ground and the shell',()=>{
  for(const {x,z} of Object.values(hills)){
    for(const radius of [1.4,2.2,4.3,4.9,6.9,7.5,8]){
      const px=x+radius,y=ground(px*scale,z*scale)/scale
      for(let i=0;i<24;i++){
        const yaw=i*Math.PI/12,{distance,angle}=frameAnt(px,y,z,yaw,true),back=distance*Math.cos(angle)
        const eye={x:px+Math.sin(yaw)*back,y:y+.22+distance*Math.sin(angle),z:z+Math.cos(yaw)*back}
        assert.equal(clearAngle(px,y,z,yaw,distance,angle),angle)
        assert.ok(Math.hypot(eye.x-px,eye.y-y,eye.z-z)>2.8)
        for(let j=1;j<=32;j++){
          const t=j/32,rx=px+t*(eye.x-px),rz=z+t*(eye.z-z)
          const ray=y+.22+t*(eye.y-y-.22)
          assert.ok(ray>ground(rx*scale,rz*scale)/scale+.1)
        }
      }
    }
  }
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
test('looking around turns the same at any frame rate, and C swings behind the ant until you look yourself',()=>{
  const camera=new PerspectiveCamera(),a=champion('g')
  let time=1000
  const frames=(hz:number,seconds:number)=>{for(let i=0;i<Math.round(hz*seconds);i++)followAnt(camera,a,time+=1/hz)}
  const turns=[60,120].map(hz=>{
    resetView(0);frames(hz,1)
    steer(1,1);frames(hz,1)
    steer(0,0);frames(hz,.5)
    return view3.yaw
  })
  assert.ok(turns[0]>1.9&&turns[0]<2.4&&Math.abs(turns[0]-turns[1])<.03,String(turns))
  assert.ok(view3.tilt>.3&&view3.tilt<=.32)
  const off=()=>Math.acos(Math.cos(a.facing+Math.PI-view3.yaw))
  assert.ok(off()>1.9)
  lookAhead();frames(60,.4)
  assert.ok(off()<.1&&view3.tilt<.02)
  resetView(2);frames(60,.1)
  lookAhead();frames(60,.05)
  lookAround(.1,0)
  const held=view3.yaw
  frames(60,.5)
  assert.equal(view3.yaw,held)
})
