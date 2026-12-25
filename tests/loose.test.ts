import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { gatherLoose, moved, pushLoose, tidyLoose } from '../src/client/loose.ts'
import { hills } from '../src/sim/board.ts'
import { ground, scale } from '../src/sim/walk.ts'
import type { Foot } from '../src/client/press.ts'

const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale,scene=new T.Scene()
// Many of one thing, spread around a point.
function spread(kind:string,g:T.BufferGeometry,n:number,size:number,x:number,z:number,wide:number,lift:number){
  const m=new T.MeshBasicMaterial(),mesh=new T.InstancedMesh(g,m,n),at=new T.Matrix4(),d=new T.Object3D()
  m.customProgramCacheKey=()=>kind
  for(let i=0;i<n;i++){
    const a=i*2.4,r=wide*Math.sqrt((i+.5)/n),px=x+r*Math.sin(a),pz=z+r*Math.cos(a)
    d.position.set(px,floor(px,pz)+lift*size,pz);d.rotation.set(0,i,0);d.scale.setScalar(size);d.updateMatrix();mesh.setMatrixAt(i,at.copy(d.matrix))
  }
  scene.add(mesh);return mesh
}
const lawn={x:-9,z:0},hill=hills.g,slope={x:hill.x+3.4,z:hill.z}
const crumbs=spread('crumb',new T.IcosahedronGeometry(1,1),80,.05,lawn.x,lawn.z,1.4,.4)
spread('sugarclear',new T.BoxGeometry(1,1,1,2,2,2),5,.3,lawn.x+.2,lawn.z+1,.7,.5)
spread('leafclear',new T.PlaneGeometry(1,1,4,4).rotateX(-1.4),3,.5,lawn.x-.4,lawn.z-1,.8,.2)
spread('berryclear',new T.SphereGeometry(1,12,8),6,.16,slope.x+.75,slope.z,.35,.9)
spread('crumb',new T.IcosahedronGeometry(1,1),60,.05,slope.x+.75,slope.z,.8,.3)
gatherLoose(scene,()=>false)
const eye=new T.Vector3(),look=new T.Vector3(0,0,-1)
let at={x:0,z:0}
function walk(seconds:number,vx=0,vz=0,id='0',see=eye.set(at.x,1,at.z+3)){
  for(let i=0;i<seconds*60;i++){
    at.x+=vx/60;at.z+=vz/60
    const f:Foot={id,x:at.x,y:floor(at.x,at.z),z:at.z,vx,vz,heading:Math.atan2(vx,vz),size:.2,up:0}
    pushLoose([f],1/60+1e-7,see,look);for(const t of vx||vz?moved():[])assert.ok(t.above>Math.min(0,t.before)-.03,JSON.stringify(t))
  }
}
const above=()=>{for(const t of moved())assert.ok(t.above>Math.min(0,t.before)-.02&&t.above<.35,`${JSON.stringify(t)}`)}
test('nothing moves until an ant comes near',()=>{
  const before=crumbs.instanceMatrix.array.slice()
  at={x:lawn.x+6,z:0};walk(1,1);assert.equal(moved().length,0)
  assert.deepEqual(crumbs.instanceMatrix.array,before)
})
test('walking through crumbs, leaves and sugar shoves them out of the way',()=>{
  at={x:lawn.x,z:lawn.z-2.4};walk(2.1,0,2.3);above()
  assert.ok(moved().length>15,`${moved().length} moved`)
  // The middle of the way through is clear now.
  assert.equal(moved().filter(t=>Math.hypot(t.x-at.x,t.z-at.z)<.1).length,0)
})
test('everything comes to rest within 8 seconds and then stays exactly there for 30',()=>{
  walk(8);assert.equal(moved().filter(t=>t.awake).length,0);above()
  const before=JSON.stringify(moved().map(t=>t.at));walk(30);assert.equal(JSON.stringify(moved().map(t=>t.at)),before)
})
test('berries pushed off a ledge roll down the hill and stop on the ground',()=>{
  tidyLoose();at={x:slope.x-.6,z:slope.z};walk(1,1.6)
  const rolled=()=>moved().filter(t=>t.r>.2)
  walk(10);above();assert.ok(rolled().length>=2,`${rolled().length}`)
  assert.ok(rolled().some(t=>t.x>hill.x+5),JSON.stringify(rolled().map(t=>t.x-hill.x)))
  assert.equal(moved().filter(t=>t.awake).length,0)
})
test('things go home once nobody is near or looking',()=>{
  at={x:9,z:3};walk(18,0,0,'0',new T.Vector3(-9,1,-20));assert.equal(moved().length,0)
})
test('sugar in a heap stays on top of other sugar, and a twig never ends up balanced on its end',()=>{
  const x=9,z=0
  // Two cubes with one across them, and a twig standing up.
  const cube=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial(),3),twig=new T.InstancedMesh(new T.CylinderGeometry(.03,.03,1,6),new T.MeshBasicMaterial(),1)
  const place=(m:T.InstancedMesh,i:number,x:number,y:number,k:number)=>m.setMatrixAt(i,new T.Matrix4().compose(new T.Vector3(x,floor(x,z)+y,z),new T.Quaternion(),new T.Vector3(k,k,k)))
  cube.material.customProgramCacheKey=()=>'sugar';twig.material.customProgramCacheKey=()=>'twig'
  place(cube,0,x-.2,.15,.3);place(cube,1,x+.2,.15,.3);place(cube,2,x,.45,.3)
  const yard=new T.Scene();yard.add(cube);gatherLoose(yard,()=>false)
  const alone=new T.Scene();place(twig,0,x+3,.35,.7);alone.add(twig);gatherLoose(alone,()=>false)
  at={x,z:1};walk(.32,0,-2);walk(20)
  const top=new T.Vector3(),m=new T.Matrix4();cube.getMatrixAt(2,m);top.setFromMatrixPosition(m)
  const others=[0,1].map(i=>{cube.getMatrixAt(i,m);return new T.Vector3().setFromMatrixPosition(m)})
  assert.ok(others.every(o=>o.distanceTo(top)>.28),JSON.stringify([top,others]))
  at={x:x+3,z:1};walk(.42,0,-2);walk(6)
  twig.getMatrixAt(0,m);const up=new T.Vector3(0,1,0).transformDirection(m)
  assert.ok(Math.abs(up.y)<.5,`${up.y}`)
})
