import test from 'node:test'
import assert from 'node:assert/strict'
import { clearScuff, grains, puffs, rings, room, scuff, surface } from '../src/client/scuff.ts'
import { ground, scale } from '../src/sim/walk.ts'
const dt=1/60,open=()=>9,floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
// Walks one ant from x,z and counts what it kicked up.
function walk(x:number,z:number,vx:number,vz:number,s:number,up=(_:number)=>0,trail:(x:number,z:number)=>number=open,size=.2){
  clearScuff();const most={grains:0,puffs:0,rings:0,high:0}
  for(let i=0;i<s*60;i++){
    x+=vx*dt;z+=vz*dt;const h=up(i*dt)
    scuff([{id:'0',x,y:floor(x,z)+h,z,vx,vz,heading:0,size,up:h}],dt,trail)
    most.grains=Math.max(most.grains,grains.length);most.puffs=Math.max(most.puffs,puffs.length);most.rings=Math.max(most.rings,rings.length)
    for(const g of grains){most.high=Math.max(most.high,g.y-floor(g.x,g.z));assert.ok(g.y>=floor(g.x,g.z)-.001)}
  }
  return {...most,x,z}
}
test('the ground under an ant is what it looks like',()=>{
  assert.equal(surface(-14,-7,open),'soil');assert.equal(surface(18,-15,open),'cloth');assert.equal(surface(18,15,open),'sand')
  assert.equal(surface(0,17,open),'water');assert.equal(surface(0,17,()=>0),'stone');assert.equal(surface(-14,8,open),'chips');assert.equal(surface(4,-7,open),'litter')
  assert.equal(surface(0,0,open),'lawn');assert.equal(surface(0,0,()=>-.2),'path');assert.equal(surface(23,3,open),'hard')
})
test('sand throws grains, a path throws dust, water throws rings, and cloth throws nothing',()=>{
  const sand=walk(16,15,1,2,1),path=walk(0,-1,0,2.33,1,()=>0,()=>-.2),cloth=walk(24,-6,0,-2.33,1),water=walk(-1,16.8,2,0,1)
  assert.ok(sand.grains>30&&!sand.rings);assert.ok(path.puffs>3);assert.deepEqual([cloth.grains,cloth.puffs,cloth.rings],[0,0,0])
  assert.ok(water.rings>3&&!water.puffs);assert.ok(sand.high<.2,`${sand.high}`)
})
test('a dash throws more, and a landing leaves a puff all round',()=>{
  const slow=walk(16,14,.8,2.1,.5),fast=walk(16,14,2,5.3,.2)
  assert.ok(fast.grains>slow.grains*1.4,`${fast.grains} ${slow.grains}`);assert.ok(fast.high>slow.high)
  const land=walk(0,0,0,0,.6,t=>Math.max(0,.3-t),()=>-.2)
  assert.ok(land.puffs>=8,`${land.puffs}`)
})
test('standing still kicks up nothing, everything settles, and there is always a limit',()=>{
  const r=walk(16,15,0,0,2);assert.equal(r.grains+r.puffs+r.rings,0)
  walk(16,14,2,5.3,1)
  let s=0;while(scuff([],dt,open)&&s<6)s+=dt;assert.ok(s<4,`${s}`)
  clearScuff()
  for(let i=0;i<600;i++)scuff(Array.from({length:30},(_,k)=>({id:String(k),x:12+k*.2,y:0,z:14+(i*.09)%5,vx:0,vz:5.4,heading:0,size:.2,up:0})),dt,open)
  assert.ok(grains.length<=room.grains&&puffs.length<=room.puffs&&rings.length<=room.rings)
})
