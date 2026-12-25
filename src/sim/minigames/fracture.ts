// Six triangular prisms meet at an off-center fracture. The same indexed faces
// make both the baked Rapier shapes and the instanced pieces on screen.
import { sin, cos } from '../trig.ts'
import R from '@dimforge/rapier3d-deterministic-compat'
import type {Arena} from '../mini.ts'
import {random} from '../random.ts'

export const HEX=.86
export const faces=[0,1,2, 3,5,4, 0,3,4,0,4,1, 1,4,5,1,5,2, 2,5,3,2,3,0]
const corners=Array.from({length:6},(_,i)=>{
  const angle=i*Math.PI/3
  return [sin(angle)*HEX*.96,cos(angle)*HEX*.96]
})
export const cuts=corners.map((v,i)=>{
  const triangle=[[.18,-.13],v,corners[(i+1)%6]]
  const x=triangle.reduce((sum,p)=>sum+p[0],0)/3
  const z=triangle.reduce((sum,p)=>sum+p[1],0)/3
  const vertices=[.224,-.224].flatMap(y=>triangle.flatMap(([a,b])=>[(a-x)*.95,y,(b-z)*.95]))
  return {x,z,vertices}
})
const molds=cuts.map(({vertices})=>R.ColliderDesc.convexMesh(new Float32Array(vertices),new Uint32Array(faces))!
  .setDensity(.48).setFriction(.68).setRestitution(.26))

// Compact poses only. A room never needs to send mesh data or Rapier handles.
export type Chunk=[piece:number,x:number,y:number,z:number,qx:number,qy:number,qz:number,qw:number]
const pack=(v:number)=>Math.round(v*1000)/1000
type Piece={body:R.RigidBody;pose:Chunk;born:number}
export class Fracture {
  private waiting=new Map<number,Piece[]>()
  private loose:Piece[]=[]
  private world:R.World
  constructor(world:R.World){
    this.world=world
    world.createCollider(R.ColliderDesc.cuboid(40,.4,40).setTranslation(0,-4.4,0).setFriction(.82))
  }
  // Spread allocation over the crack warning. Only enable collisions on the break tick.
  step(s:Arena){
    for(let i=0;i<s.tiles.length;i++){
      const tick=s.tiles[i].breaks
      if(tick<=0)continue
      if(tick===s.tick){
        const pieces=this.waiting.get(i)??this.cut(s,i)
        const chunks=s.chunks??=[]
        for(const piece of pieces){
          piece.body.setEnabled(true)
          this.loose.push(piece)
          chunks.push(piece.pose)
        }
        this.waiting.delete(i)
      }else if(tick-s.tick===1+i%9){
        this.waiting.set(i,this.cut(s,i))
      }
    }
  }
  private cut(s:Arena,index:number){
    const t=s.tiles[index],stream={seed:s.seed^Math.imul(index+1,7919)^t.breaks}
    // Rotate the cut by a whole sixth-turn so the outline still matches the tile.
    const yaw=Math.floor(random(stream)*6)*Math.PI/3
    const rotation={x:0,y:sin(yaw/2),z:0,w:cos(yaw/2)}
    const pieces:Piece[]=[]
    for(const [part,cut] of cuts.entries()){
      const x=cut.x*cos(yaw)+cut.z*sin(yaw),z=cut.z*cos(yaw)-cut.x*sin(yaw)
      const spread=.65+random(stream)*1.7
      const body=this.world.createRigidBody(R.RigidBodyDesc.dynamic()
        .setTranslation(t.x+x,-.24,t.y+z).setRotation(rotation)
        .setLinvel(x*spread+t.x*.14,-random(stream)*2,z*spread+t.y*.14)
        .setAngvel({x:random(stream)*13-6.5,y:random(stream)*8-4,z:random(stream)*13-6.5})
        .setAngularDamping(.45))
      this.world.createCollider(molds[part],body)
      const pose:Chunk=[part,t.x+x,-.24,t.y+z,0,0,0,1]
      if(t.breaks>s.tick)body.setEnabled(false)
      pieces.push({body,pose,born:t.breaks})
    }
    return pieces
  }
  sync(tick:number){
    for(let i=this.loose.length-1;i>=0;i--){
      const {body,pose,born}=this.loose[i],p=body.translation(),q=body.rotation()
      pose[1]=pack(p.x);pose[2]=pack(p.y);pose[3]=pack(p.z)
      pose[4]=pack(q.x);pose[5]=pack(q.y);pose[6]=pack(q.z);pose[7]=pack(q.w)
      if(tick-born>50&&p.y< -3){
        const v=body.linvel(),w=body.angvel()
        if(v.x*v.x+v.y*v.y+v.z*v.z>.1||w.x*w.x+w.y*w.y+w.z*w.z>2)continue
        this.world.removeRigidBody(body)
        this.loose.splice(i,1)
      }
    }
  }
  clear(){
    for(const pieces of this.waiting.values())for(const {body} of pieces)this.world.removeRigidBody(body)
    this.waiting.clear()
    for(const {body} of this.loose)this.world.removeRigidBody(body)
    this.loose.length=0
  }
}
