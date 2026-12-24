// Free walking uses the same ground and stepped inputs as a real match.
import test from 'node:test'
import { clearAngle, frameAnt } from '../src/client/follow.ts'
import assert from 'node:assert/strict'
import { hills, spots } from '../src/sim/board.ts'
import { champion, followers, ground, props, scale, walk } from '../src/sim/walk.ts'
import { idle } from '../src/sim/mini.ts'

test('all six hills meet their spots at map height and props can be climbed',()=>{
  assert.equal(Object.keys(hills).length,6)
  assert.equal(scale,6)
  for(const s of Object.values(spots)){
    assert.ok(Math.abs(ground(s.x*scale,s.z*scale)-s.y*scale)<.01,JSON.stringify(s))
  }
  for(const prop of props){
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
