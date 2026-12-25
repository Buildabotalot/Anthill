// Small things you can push: crumbs, seeds, pebbles, twigs, fallen leaves, bottle caps, sugar and berries. For looks only.
// Each becomes a solid body when an ant walks into it, and turns back into scenery once it lies still.
import '../sim/physics.ts' // starts Rapier
import R from '@dimforge/rapier3d-deterministic-compat'
import * as T from 'three'
import { ground, scale, solids, stems } from '../sim/walk.ts'
import type { Foot } from './press.ts'

// weight is per volume, slow is how fast a roll dies out, and air is how much a flat thing sails.
interface Stuff { weight:number; grip:number; bounce:number; slow:number; air?:number; heap?:boolean }
const stuff:Record<string,Stuff>={
  crumb:{weight:1,grip:.7,bounce:.15,slow:2.5},
  stone:{weight:2.6,grip:.8,bounce:.1,slow:2.5},
  pebble:{weight:2.6,grip:.6,bounce:.15,slow:2},
  chip:{weight:.5,grip:.7,bounce:.2,slow:2.5},
  twig:{weight:.6,grip:.7,bounce:.15,slow:2},
  leaf:{weight:.06,grip:.5,bounce:.05,slow:3,air:9},
  berry:{weight:1,grip:.5,bounce:.25,slow:.9},
  seed:{weight:.6,grip:.6,bounce:.2,slow:1.6},
  'bottle cap':{weight:.8,grip:.45,bounce:.3,slow:.9},
  sugar:{weight:1.5,grip:.6,bounce:.08,slow:1.5,heap:true}
}
interface Thing {
  mesh:T.InstancedMesh; i:number; kind:Stuff; r:number; x:number; z:number; home:T.Matrix4|null; fixed:boolean
  body:R.RigidBody|null; size:T.Vector3; was:Pose; is:Pose; age:number; quiet:number; touched:number
}
interface Pose { p:T.Vector3; q:T.Quaternion }
const pose=():Pose=>({p:new T.Vector3(),q:new T.Quaternion()})
const step=1/60,most=130,smallest=.02,largest=1.1,patch=4
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
const cells=new Map<string,Thing[]>(),cell=(x:number,z:number)=>Math.floor(x)+','+Math.floor(z)
const active=new Set<Thing>(),away=new Set<Thing>()
let world:R.World|null=null,left=0,clock=0
const patches=new Set<string>(),walkers=new Map<string,{body:R.RigidBody;x:number;y:number;z:number}>()
const m=new T.Matrix4(),p=new T.Vector3(),q=new T.Quaternion(),s=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),turn=new T.Quaternion()

// The outermost point of a shape in each of 26 directions. Enough for a cube's corners and a pebble's bulges.
const outlines=new WeakMap<T.BufferGeometry,{points:T.Vector3[];middle:T.Vector3;half:T.Vector3}>()
function outline(g:T.BufferGeometry){
  let o=outlines.get(g)
  if(o)return o
  const at=g.getAttribute('position'),points:T.Vector3[]=[],size=new T.Vector3()
  g.computeBoundingBox();g.boundingBox!.getSize(size)
  for(let x=-1;x<2;x++)for(let y=-1;y<2;y++)for(let z=-1;z<2;z++)if(x||y||z){
    let best=0,far=-Infinity
    // Measured against its own proportions, so a thin twig still gets its ends right.
    for(let i=0;i<at.count;i++){const d=at.getX(i)*x/size.x+at.getY(i)*y/size.y+at.getZ(i)*z/size.z;if(d>far){far=d;best=i}}
    points.push(new T.Vector3().fromBufferAttribute(at,best))
  }
  outlines.set(g,o={points,middle:g.boundingBox!.getCenter(new T.Vector3()),half:size.multiplyScalar(.5)})
  return o
}
const kindOf=(o:T.InstancedMesh)=>stuff[(o.material as T.Material).customProgramCacheKey?.().replace('clear','')]
// Lists everything loose in the yard. held says where things are built in, like the twigs of a bridge.
export function gatherLoose(scene:T.Object3D,held:(x:number,z:number)=>boolean){
  scene.traverse(o=>{
    if(!(o instanceof T.InstancedMesh)||!kindOf(o))return
    const kind=kindOf(o),{middle,half}=outline(o.geometry)
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,m);m.decompose(p,q,s)
      const r=a.copy(half).multiply(s).length()
      if(r<smallest||r>largest)continue
      a.copy(middle).applyMatrix4(m)
      if(held(a.x,a.z))continue
      put({mesh:o,i,kind,r,x:a.x,z:a.z,home:null,fixed:false,body:null,size:s.clone(),was:pose(),is:pose(),age:0,quiet:0,touched:0})
    }
    // Things can roll out of the box they were placed in.
    o.computeBoundingSphere();o.boundingSphere!.radius+=2
  })
}
function put(t:Thing){const k=cell(t.x,t.z),c=cells.get(k);if(c)c.push(t);else cells.set(k,[t])}
function lift(t:Thing){const c=cells.get(cell(t.x,t.z))!;c.splice(c.indexOf(t),1)}
function near(x:number,z:number,r:number,act:(t:Thing)=>void){
  for(let i=Math.floor(x-r);i<=x+r;i++)for(let j=Math.floor(z-r);j<=z+r;j++)cells.get(i+','+j)?.slice().forEach(act)
}
function draw(t:Thing,at:Pose){
  t.mesh.setMatrixAt(t.i,m.compose(at.p,at.q,t.size))
  t.mesh.instanceMatrix.addUpdateRange(16*t.i,16);t.mesh.instanceMatrix.needsUpdate=true
}
// The ground is added in patches as ants get there.
function lay(x:number,z:number){
  const i=Math.round(x/patch),j=Math.round(z/patch),key=i+','+j
  if(patches.has(key))return
  patches.add(key)
  const n=40,heights=new Float32Array((n+1)**2)
  for(let c=0;c<=n;c++)for(let r=0;r<=n;r++)heights[c*(n+1)+r]=floor(patch*(i-.5+c/n),patch*(j-.5+r/n))
  world!.createCollider(R.ColliderDesc.heightfield(n,n,heights,{x:patch,y:1,z:patch}).setTranslation(i*patch,0,j*patch).setFriction(.8))
}
function start(){
  world=new R.World({x:0,y:-7,z:0});world.timestep=step;world.integrationParameters.lengthUnit=.1
  for(const v of [...solids,...stems.map(v=>({x:v.x/scale,z:v.z/scale,r:.05,h:v.h/scale}))])
    world.createCollider(R.ColliderDesc.cylinder(v.h/2,v.r).setTranslation(v.x,v.h/2,v.z))
}
// An ant is a narrow boat with upright sides, so it pushes things ahead and aside and never into the ground.
const boat=(k:number)=>new Float32Array([-.3,1.4].flatMap(y=>[[0,1.6],[.5,1.1],[.7,.2],[.55,-1.1],[0,-1.6],[-.55,-1.1],[-.7,.2],[-.5,1.1]].flatMap(([x,z])=>[x*k,y*k,z*k])))
function wake(t:Thing){
  if(t.body||t.fixed||active.size>=most&&t.r<.1)return
  t.mesh.getMatrixAt(t.i,m);m.decompose(p,q,s)
  t.home??=m.clone()
  turn.copy(q).invert()
  let low=9
  // Whatever is sunk into the ground is cut off, or it would jump out when it wakes.
  // A thin skin keeps flat things from flickering against the ground they lie on.
  const {points:shape,middle}=outline(t.mesh.geometry),skin=Math.min(.015,t.r*.06)
  const points=shape.flatMap(v=>{
    a.copy(v).sub(middle).multiply(s).addScaledVector(b.copy(v).sub(middle).multiply(s).normalize(),skin).add(b.copy(middle).multiply(s)).applyQuaternion(q).add(p)
    const y=floor(a.x,a.z)+.002
    low=Math.min(low,a.y-y);a.y=Math.max(a.y,y)
    return a.sub(p).applyQuaternion(turn).toArray()
  })
  // Hanging, floating or on top of something that can't move.
  if(low>.05&&!t.kind.heap&&!away.has(t)){t.fixed=true;return}
  const {weight,grip,bounce,slow}=t.kind
  lay(p.x,p.z)
  t.body=world!.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(p.x,p.y,p.z).setRotation(q).setLinearDamping(.4).setAngularDamping(slow).setCcdEnabled(t.r<.15))
  world!.createCollider((R.ColliderDesc.convexHull(new Float32Array(points))??R.ColliderDesc.ball(t.r*.5)).setDensity(weight).setFriction(grip).setRestitution(bounce),t.body)
  t.was.p.copy(p);t.was.q.copy(q);t.is.p.copy(p);t.is.q.copy(q)
  t.age=t.quiet=0;t.touched=clock
  active.add(t);away.add(t)
  // Taking one out of a heap lets the ones resting on it fall.
  if(t.kind.heap)near(t.x,t.z,1,o=>{if(!o.body&&o.kind.heap&&Math.hypot(o.x-t.x,o.z-t.z)<o.r+t.r)wake(o)})
}
function settle(t:Thing){
  world!.removeRigidBody(t.body!);t.body=null;active.delete(t)
  draw(t,t.is);t.touched=clock
  lift(t);a.copy(outline(t.mesh.geometry).middle).applyMatrix4(m);t.x=a.x;t.z=a.z;put(t)
}
function goHome(t:Thing){
  if(t.body)settle(t)
  t.mesh.setMatrixAt(t.i,t.home!);t.mesh.instanceMatrix.addUpdateRange(16*t.i,16);t.mesh.instanceMatrix.needsUpdate=true
  lift(t);a.copy(outline(t.mesh.geometry).middle).applyMatrix4(t.home!);t.x=a.x;t.z=a.z;put(t)
  away.delete(t)
}
export function tidyLoose(){for(const t of away)goHome(t);for(const w of walkers.values())world!.removeRigidBody(w.body);walkers.clear()}
// How far a point is from the box a thing fits in.
function gap(t:Thing,x:number,y:number,z:number){
  t.mesh.getMatrixAt(t.i,m);m.decompose(p,q,s)
  const {middle,half}=outline(t.mesh.geometry)
  a.set(x,y,z).sub(p).applyQuaternion(q.invert()).sub(b.copy(middle).multiply(s));b.copy(half).multiply(s)
  return Math.hypot(Math.max(0,Math.abs(a.x)-b.x),Math.max(0,Math.abs(a.y)-b.y),Math.max(0,Math.abs(a.z)-b.z))
}
function follow(feet:Foot[],back:number){
  for(const f of feet){
    let w=walkers.get(f.id)
    const x=f.x-f.vx*back,z=f.z-f.vz*back,y=f.up>.03?f.y:floor(x,z)
    if(!w){
      walkers.set(f.id,w={body:world!.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(x,y,z)),x,y,z})
      world!.createCollider(R.ColliderDesc.convexHull(boat(f.size))!.setFriction(.3),w.body)
    }
    // Lean with the slope.
    const dx=Math.sin(f.heading)*.25,dz=Math.cos(f.heading)*.25
    turn.setFromEuler(new T.Euler(f.up>.03?0:-Math.atan2(floor(x+dx,z+dz)-floor(x-dx,z-dz),.5),f.heading,0,'YXZ'))
    if(Math.hypot(x-w.x,z-w.z)>.5){w.body.setTranslation({x,y,z},true);w.body.setRotation(turn,true)}
    w.body.setNextKinematicTranslation({x,y,z});w.body.setNextKinematicRotation(turn)
    w.x=x;w.y=y;w.z=z
  }
}
// Flat things sail along their own plane, tip over and slow down.
function sail(t:Thing,air:number){
  const v=t.body!.linvel(),w=t.body!.angvel(),r=t.body!.rotation()
  a.set(0,1,0).applyQuaternion(q.set(r.x,r.y,r.z,r.w));b.set(v.x,v.y,v.z)
  const into=a.dot(b)*Math.min(1,air*step)
  t.body!.setLinvel({x:v.x-a.x*into,y:v.y-a.y*into,z:v.z-a.z*into},false)
  a.cross(b).multiplyScalar(2.5*step)
  t.body!.setAngvel({x:w.x+a.x,y:w.y+a.y,z:w.z+a.z},false)
}
// Returns how many things are moving. eye and look are the camera: what's behind it can go home unseen.
export function pushLoose(feet:Foot[],dt:number,eye:T.Vector3,look:T.Vector3){
  if(!world)start()
  clock+=dt
  for(const [id,w] of walkers)if(!feet.some(f=>f.id===id)){world!.removeRigidBody(w.body);walkers.delete(id)}
  for(const f of feet){
    const fast=Math.hypot(f.vx,f.vz)
    if(fast<.05||f.up>.4)continue
    near(f.x,f.z,1.6,t=>{
      const d=Math.hypot(t.x-f.x,t.z-f.z),reach=1.5*f.size+fast*dt+.02
      if(!t.body&&d<t.r+reach&&gap(t,f.x+Math.sin(f.heading)*f.size*.6,f.y+.05,f.z+Math.cos(f.heading)*f.size*.6)<reach)wake(t)
    })
  }
  // One rolling thing sets off the next.
  for(const t of active)if(t.r>.12&&t.body!.isMoving()){
    const v=t.body!.linvel()
    if(Math.hypot(v.x,v.z)>.25)near(t.is.p.x,t.is.p.z,1,o=>{if(!o.body&&Math.hypot(o.x-t.is.p.x,o.z-t.is.p.z)<(o.r+t.r)*.8+.05)wake(o)})
  }
  for(left=Math.min(.05,left+dt);left>=step;left-=step){
    if(!active.size){left%=step;follow(feet,left);world!.step();break}
    follow(feet,left-step)
    for(const t of active){t.was.p.copy(t.is.p);t.was.q.copy(t.is.q);if(t.kind.air)sail(t,t.kind.air)}
    world!.step()
    for(const t of active){
      const v=t.body!.translation(),r=t.body!.rotation(),fast=t.body!.linvel(),low=floor(v.x,v.z)-.3*t.r
      // Should a tiny thing ever slip through, put it back on top.
      if(v.y<low-.02){v.y=low+.6*t.r;t.body!.setTranslation(v,true);t.body!.setLinvel({x:0,y:0,z:0},true)}
      t.is.p.set(v.x,v.y,v.z);t.is.q.set(r.x,r.y,r.z,r.w);t.age+=step
      lay(v.x+Math.sign(fast.x)*.5,v.z+Math.sign(fast.z)*.5)
      const calm=t.is.p.distanceTo(t.was.p)<.04*step*(1+t.age/3)&&t.is.q.angleTo(t.was.q)<.5*step*(1+t.age/3)
      t.quiet=calm?t.quiet+step:0
    }
  }
  const u=left/step
  for(const t of active){
    if(t.quiet>.25||t.body!.isSleeping()||t.age>15){settle(t);continue}
    m.compose(p.lerpVectors(t.was.p,t.is.p,u),q.slerpQuaternions(t.was.q,t.is.q,u),t.size)
    t.mesh.setMatrixAt(t.i,m);t.mesh.instanceMatrix.addUpdateRange(16*t.i,16);t.mesh.instanceMatrix.needsUpdate=true
  }
  // Paths and spots clear up again once you've been gone a while and aren't looking.
  for(const t of away)if(!t.body&&clock-t.touched>12&&a.set(t.x,floor(t.x,t.z),t.z).sub(eye).dot(look)<-.5&&!feet.some(f=>Math.hypot(f.x-t.x,f.z-t.z)<2.5))goHome(t)
  return active.size
}
// For tests: where everything that has been moved is now, and how far its lowest point is above the ground, now and at home.
const above=(t:Thing,at:T.Matrix4)=>Math.min(...outline(t.mesh.geometry).points.map(v=>{a.copy(v).applyMatrix4(at);return a.y-floor(a.x,a.z)}))
export const moved=()=>[...away].map(t=>{
  t.mesh.getMatrixAt(t.i,m)
  return {key:t.mesh.id+' '+t.i,x:t.x,z:t.z,r:t.r,awake:!!t.body,above:above(t,m),before:above(t,t.home!),at:new T.Vector3().setFromMatrixPosition(m).toArray()}
})
