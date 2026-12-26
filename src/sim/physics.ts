// Step deterministic Rapier bodies and copy their motion back to the duel snapshot.
import { sin, cos, atan2 } from './trig.ts'
import { anatomy } from './shape.ts'
import { boostTicks } from './content.ts'
import R from '@dimforge/rapier3d-deterministic-compat'
import { alive, contactMass, deficit, idle, loseLife, power, size, speed, stick, type Ant, type Arena, type Input } from './mini.ts'
import { surface } from './minigames/rock.ts'
import { Fracture } from './minigames/fracture.ts'
import { DT, HZ } from './random.ts'

await R.init()
const gravity=32
function build(s:Arena,course:Course){
  const world=new R.World({x:0,y:-gravity,z:0})
  world.timestep=DT
  const bodies=s.ants.map(p=>{
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(p.x,p.height,p.y).lockRotations().setCanSleep(false))
    const k=size(s,p)
    const hulls=anatomy.map(({z,radius,fraction})=>world.createCollider(
      R.ColliderDesc.ball(radius*k).setTranslation(0,0,z*k).setFriction(.14)
        .setRestitution(course.bounce).setMass(fraction*contactMass(s,p)),body))
    return {body,hulls,rotating:false}
  })
  return {world,bodies,fracture:s.tiles.length?new Fracture(world):null}
}
// The largest contact locates the spray even when a side swipe clips two segments.
function contactPoint(world:R.World,hulls:R.Collider[],center:R.Vector){
  let best=0,point=center
  for(const a of hulls)world.contactPairsWith(a,b=>{
    world.contactPair(a,b,m=>{
      let force=0
      for(let j=0;j<m.numContacts();j++)force+=m.contactImpulse(j)
      if(force>best&&m.numSolverContacts()){
        point=m.solverContactPoint(0)??point
        best=force
      }
    })
  })
  return point
}
const engines=new WeakMap<Arena,ReturnType<typeof build>>()
export function release(s:Arena){
  engines.get(s)?.world.free()
  engines.delete(s)
}
export type Course = {
  button:'lunge'|'dash'
  dashSpeed:number
  speed:number
  bounce:number
  minImpact:number
  pastReach?:(s:Arena,p:Ant)=>boolean
  edgeTicks:number
  levels:number[]
  outBelow:number
  solid:(s:Arena,x:number,y:number,layer:number)=>boolean
}
function turn(s:Arena,p:Ant,raw:Input,course:Course) {
  const {x,y,a}=stick(raw.x,raw.y,raw.a)
  if(a&&!p.pressed)p.buffer=7
  p.pressed=a
  if(!p.dash&&!p.stun&&(x||y)){
    const angle=atan2(x,y),d=angle-p.facing
    const change=atan2(sin(d),cos(d))
    p.facing+=p.buffer?change:Math.max(-.32,Math.min(.32,change))
  }
  if(p.buffer>0){
    p.buffer--
    if(!p.cooldown&&!p.stun&&(!p.falling||p.edge&&course.button==='lunge')){
      if(course.button==='lunge'){
        p.falling=false;p.hop=25;p.vh=6.85;p.edge=0;p.cooldown=Math.round(39/speed(s,p))
        p.vx=course.dashSpeed*sin(p.facing);p.vy=course.dashSpeed*cos(p.facing)
      }else{
        p.dash=8;p.cooldown=60
        const thrust=course.dashSpeed*(1+.025*(power(s,p)-1))
        p.vx=thrust*sin(p.facing);p.vy=thrust*cos(p.facing)
      }
      p.buffer=0
    }
  }
  if(!p.dash){
    const top=course.speed*(course.button==='lunge'?1+(speed(s,p)-1)*.4:1)
    const slope=!p.falling&&s.rock&&p.height<=surface(s.rock,p.x,p.y)+.1?s.rock:null
    // Below the static grip threshold an idle ant can hold still.
    const slide=slope?8*Math.max(0,1-.036/Math.max(.036,Math.hypot(slope.x,slope.z))):0
    const dx=x*top+(slope?.x??0)*slide-p.vx,dy=y*top+(slope?.z??0)*slide-p.vy
    const airborne=p.falling&&!p.edge||p.hop||p.height>(s.rock?surface(s.rock,p.x,p.y):0)+.12
    // Smooth metal slows a sliding ant less. Once it has its feet back
    // it can brake normally, regardless of where the collision happened.
    const brake=s.rock?2+10*Math.min(1,Math.hypot(p.x,p.y)/s.radius):8
    const accel=p.stun?brake:airborne?14:42
    const f=Math.min(1,accel*DT/Math.max(.0001,Math.hypot(dx,dy)))
    p.vx+=dx*f;p.vy+=dy*f
  }
}

const upright={x:0,y:0,z:0,w:1}
const rest={x:0,y:0,z:0}

// The legs brace a walking body, catch the rim and right it after a roll.
// Let Rapier integrate the angular velocity during the hit and the fall.
function rotate(p:Ant,body:R.RigidBody){
  const q=p.tilt??upright
  const loose=p.falling||p.roll>0||p.edge>0
  const len=Math.hypot(q.x,q.y,q.z)
  const free=loose||len>.003
  // Keep yaw free for glancing impacts. Tilt is unlocked only for a fall or roll.
  body.setEnabledRotations(free,true,free,true)
  const sn=sin(p.facing/2),cs=cos(p.facing/2)
  body.setRotation({x:q.x*cs-q.z*sn,y:q.y*cs+q.w*sn,z:q.z*cs+q.x*sn,w:q.w*cs-q.y*sn},true)
  if(!free){
    p.tilt=p.spin=null
    body.setAngvel({x:0,y:(p.twist??0)*.84,z:0},true)
    return false
  }
  let w=p.spin
  if(!loose){
    // Take the short way up. Cap the correction to avoid snapping after a hard hit.
    const angle=2*atan2(len,Math.abs(q.w))
    const k=(q.w<0?1:-1)*Math.min(21,angle*26)/len
    w={x:q.x*k,y:q.y*k,z:q.z*k}
  }else if(p.edge&&!p.roll){
    // Reach down toward the last foothold as the body tips over the lip.
    const speed=Math.hypot(p.vx,p.vy)
    const gain=7*Math.exp(-p.edge/6)
    const x=speed>.1?p.vx/speed:sin(p.facing)
    const z=speed>.1?p.vy/speed:cos(p.facing)
    w={x:z*gain,y:0,z:-x*gain}
  }else if(p.falling&&(!w||Math.hypot(w.x,w.z)<5)){
    const speed=Math.hypot(p.vx,p.vy)
    const k=Math.min(16,6+speed*.7)
    w={x:k*(speed>.1?p.vy/speed:cos(p.facing)),y:0,z:-k*(speed>.1?p.vx/speed:sin(p.facing))}
  }
  body.setAngvel(w??rest,true)
  return true
}

// The vertical ground query is analytic. It casts through the footprint of
// the active surface, so collisions cannot snag a foot at a seam.
export function physics(s:Arena,inputs:Record<string,Input>,course:Course) {
  let engine=engines.get(s)
  if(!engine){engine=build(s,course);engines.set(s,engine)}
  const {world,bodies,fracture}=engine
  if(fracture){
    if(s.round!.began===s.tick)fracture.clear()
    fracture.step(s)
  }
  const {levels,solid,edgeTicks,outBelow}=course
  const floor=(p:Ant,level=p.layer)=>s.rock?surface(s.rock,p.x,p.y):levels[level]
  for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i],{body,hulls}=bodies[i]
    if(s.tick===boostTicks+1 && (p.boostSize||p.boostPower)){
      hulls.forEach((hull,j)=>{
        const {radius,z,fraction}=anatomy[j]
        hull.setRadius(radius)
        hull.setTranslationWrtParent({x:0,y:0,z})
        hull.setMass(fraction*contactMass(s,p))
      })
    }
    if(!alive(p)){
      if(body.isEnabled()){
        body.setRotation(upright,true);body.setAngvel(rest,true);body.setEnabled(false)
      }
      continue
    }
    if(!body.isEnabled())body.setEnabled(true)
    for(const hull of hulls)hull.setSensor(!!p.safe||p.falling&&!fracture)
    turn(s,p,inputs[p.id]??idle,course)
    // A coiled dash rebounds more than a sustained push. Let the solver
    // combine the two shells' restitution during contact.
    if(s.rock)for(const hull of hulls)hull.setRestitution(p.dash?.94:course.bounce)
    const ground=floor(p)
    const support=solid(s,p.x,p.y,p.layer)
    const flying=p.height>ground+.045||p.vh>1
    p.compression=(p.compression??0)*.72
    if(!p.falling&&!flying){
      if(support){p.edge=0;p.drop=0}
      else {p.edge=1;p.falling=true}
    }
    if(p.edge){
      // The body drops immediately. Only the feet can catch the lip for a short recovery.
      const grip=edgeTicks+(course.button==='lunge'?
        Number(!!p.defender)+Math.round(20*(speed(s,p)-1))+Math.round(6*(power(s,p)-1)):0)
      // A bark shield acts as a springboard once, just as the ant slips.
      if(course.button==='lunge'&&p.shield&&p.edge===5&&!s.round?.rest){
        p.shield--;p.edge=0;p.falling=false;p.vh=5;p.hop=18
      }else if(++p.edge>grip||course.pastReach?.(s,p))p.edge=0
      else if(course.button==='dash'&&p.height<ground-.16)
        p.vh=(ground-.22-p.height)*12+gravity*DT*.625
    }
    if(!p.falling&&!flying&&!p.drop) {
      // Damped support spring including gravity compensation.
      p.vh=(ground-p.height)*20+p.vh*.22+gravity*DT*.625
    }
    body.setTranslation({x:p.x,y:p.height+.5*size(s,p),z:p.y},true)
    body.setLinvel({x:p.vx,y:p.vh,z:p.vy},true)
    bodies[i].rotating=rotate(p,body)
  }
  world.step()
  fracture?.sync(s.tick)
  // Use the lower ant’s side for an exactly centered landing, so the pair cannot balance.
  // Redirect part of the vertical impact along the slope of the lower ant.
  if(course.button==='lunge')for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i],body=bodies[i].body
    if(!alive(p)||p.safe||p.falling||p.vh>=-.5||body.linvel().y-p.vh<.6)continue
    for(let j=0;j<s.ants.length;j++){
      const q=s.ants[j]
      if(!alive(q)||q.safe||q.falling||p.height-q.height<.32||p.layer!==q.layer)continue
      const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy)
      if(d>2.5)continue
      // Only the actual contact partner receives the landing impulse.
      if(!bodies[i].hulls.some(a=>bodies[j].hulls.some(b=>a.contactCollider(b,.05))))continue
      const lower=bodies[j].body
      const impulse=-p.vh*1.65/(1/body.mass()+1/lower.mass())
      const x=impulse*(d>.08?dx/d:cos(q.facing))
      const z=impulse*(d>.08?dy/d:-sin(q.facing))
      const y=Math.max(0,-p.vh*.6-body.linvel().y)*body.mass()
      body.applyImpulse({x,y,z},true)
      lower.applyImpulse({x:-x,y:-y,z:-z},true)
      q.compression=Math.min(.105,impulse*.025)
      p.hop=Math.max(p.hop,14)
      break
    }
  }
  for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i]
    if(!alive(p))continue
    const body=bodies[i].body, pos=body.translation(),v=body.linvel()
    if(bodies[i].rotating){
      const q=body.rotation(),w=body.angvel()
      const sn=sin(p.facing/2),cs=cos(p.facing/2)
      p.tilt={x:q.x*cs+q.z*sn,y:q.y*cs-q.w*sn,z:q.z*cs-q.x*sn,w:q.w*cs+q.y*sn}
      p.spin={x:w.x,y:w.y,z:w.z}
      p.twist=0
    }else{
      p.twist=Math.max(-15,Math.min(15,body.angvel().y))
      p.facing+=p.twist*DT
    }
    const oldX=p.x,oldY=p.y,oldHeight=p.height,vx=p.vx,vy=p.vy
    p.x=pos.x;p.y=pos.z;p.height=pos.y-.5*size(s,p);p.vh=v.y
    p.vx=v.x;p.vy=v.z
    if(Math.hypot(v.x-vx,v.z-vy)>=course.minImpact){
      // Save a shield for a blow that actually sends its wearer outward.
      const blocked=p.shield>0&&s.rock&&p.x*v.x+p.y*v.z>s.radius*3.5
      if(blocked){
        p.shield--;p.safe=15
        // A glancing rebound off bark sends a sliding ant back up the cap.
        p.vx=-v.x*.35;p.vy=-v.z*.35
      }else{
        const gap=deficit(s,p)
        if(s.rock){
          // Rapier has already exchanged momentum. Ground grip can only
          // remove energy from the outgoing motion, even on the sloping lip.
          const planted=!p.dash&&!p.stun&&!p.edge&&!p.falling&&
            p.height<=floor(p)+.045&&Math.hypot(vx,vy)<=course.speed*.5
          const grip=(planted&&p.defender?.96:1)*(p.defender&&s.tick>3*HZ?.965:1)*
            (1-Math.min(.4,gap*.012))/(1+.165*(speed(s,p)-1)+.12*(power(s,p)-1))
          p.vx*=grip;p.vy*=grip
        }else{
          const grip=Math.min(.4,gap*.06)
          p.vx+=(vx-v.x)*grip;p.vy+=(vy-v.z)*grip
        }
      }
      const dx=p.vx-vx,dz=p.vy-vy,change=Math.hypot(dx,dz)
      if(change>0){
        const at=contactPoint(world,bodies[i].hulls,pos)
        s.effects.push({kind:'hit',id:p.id,x:at.x,y:at.z,height:at.y,layer:p.layer,tick:s.tick,
          dx:dx/change,dz:dz/change,strength:Math.min(1,change/20)})
      }
      if(!blocked){
        p.stun=Math.min(25,Math.round(change*.93/(s.rock?speed(s,p):1)));p.dash=0
        if(p.stun>12){
          p.roll=13
          const k=Math.min(1.38,23/change)
          p.spin={x:dz*k,y:0,z:-dx*k}
        }
      }
    }
    // Land on a ledge from above. Below its surface the side of the
    // platform blocks re-entry, including through a neighboring hex.
    const lip=p.falling?p.layer:p.drop?p.layer-1:-1
    if(p.falling&&p.height>=floor(p)&&solid(s,p.x,p.y,p.layer)){
      p.falling=false;p.edge=0
    }else if(lip>=0 && p.height<floor(p,lip) && solid(s,p.x,p.y,lip)){
      if(p.edge||oldHeight>=floor(p,lip)-.04){
        p.layer=lip;p.height=floor(p,lip);p.vh=p.drop=p.hop=p.edge=0;p.falling=false
      }else{
        p.x=oldX;p.y=oldY;p.vx=p.vy=0
      }
    }
    const h=floor(p)
    if(!p.falling&&!solid(s,p.x,p.y,p.layer)&&(s.rock||p.height<=h+.045&&p.vh<=1)){
      p.falling=true
      p.edge=course.pastReach?.(s,p)||p.height>h+.12||p.vh>1?0:1
    }
    if(!p.falling&&p.height<h&&solid(s,p.x,p.y,p.layer)){
      p.height=h-(p.compression??0);p.vh=p.drop=p.hop=0
    }
    if(!p.falling&&p.height<h-.15){
      if(p.layer+1<levels.length){p.layer++;p.drop=18}
      else p.falling=true
    }
    if(p.falling){
      if(fracture&&p.height< -2.5&&(p.height<=-3.33||p.vh> -1)){
        // Keep the fallen body on the soil until the next round, even on the last life.
        p.landed=p.tilt??upright
        const height=Math.max(-3.45,p.height)
        if(s.round!.rest)p.respawn=1
        else loseLife(s,p)
        p.height=height
      }else if(!fracture&&p.height< -outBelow){
        p.landed=p.tilt??upright
        loseLife(s,p)
        p.height=-outBelow
      }
    }
  }
}
