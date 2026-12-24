import { boostTicks } from './content.ts'
import R from '@dimforge/rapier3d-deterministic-compat'
import { alive, idle, loseLife, power, rollTicks, size, speed, stick, type Ant, type Arena, type Input } from './mini.ts'
import { DT } from './random.ts'

await R.init()
const gravity=32
function build(s:Arena,course:Course){
  const world=new R.World({x:0,y:-gravity,z:0})
  world.timestep=DT
  const bodies=s.ants.map(p=>{
    const body=world.createRigidBody(R.RigidBodyDesc.dynamic()
      .setTranslation(p.x,p.height,p.y).lockRotations().setCanSleep(false))
    const hull=world.createCollider(R.ColliderDesc.ball(.65*size(s,p)).setFriction(.14)
      .setRestitution(course.bounce).setMass((p.mass??1)*power(s,p)),body)
    return {body,hull}
  })
  return {world,bodies}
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
  if(!p.dash&&!p.stun&&(x||y))p.facing=Math.atan2(x,y)
  if(p.buffer>0){
    p.buffer--
    if(!p.cooldown&&!p.stun&&!p.falling){
      if(course.button==='lunge'){
        p.hop=25;p.vh=6.85;p.edge=0;p.cooldown=39
        p.vx=course.dashSpeed*Math.sin(p.facing);p.vy=course.dashSpeed*Math.cos(p.facing)
      }else{
        p.dash=8;p.cooldown=60
        const thrust=course.dashSpeed*Math.sqrt(power(s,p))
        p.vx=thrust*Math.sin(p.facing);p.vy=thrust*Math.cos(p.facing)
      }
      p.buffer=0
    }
  }
  if(!p.dash){
    const top=course.speed*speed(s,p)
    const dx=x*top-p.vx,dy=y*top-p.vy
    const accel=p.stun?8:p.falling||p.hop?14:42
    const f=Math.min(1,accel*DT/Math.max(.0001,Math.hypot(dx,dy)))
    p.vx+=dx*f;p.vy+=dy*f
  }
}

// The vertical ground query is analytic. It casts through the footprint of
// the active surface, so collisions cannot snag a foot at a seam.
export function physics(s:Arena,inputs:Record<string,Input>,course:Course) {
  let engine=engines.get(s)
  if(!engine){engine=build(s,course);engines.set(s,engine)}
  const {world,bodies}=engine
  const {levels,solid,edgeTicks,outBelow}=course
  for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i],{body,hull}=bodies[i]
    if(s.tick===boostTicks+1 && (p.boostSize||p.boostPower)){
      hull.setRadius(.65)
      hull.setMass((p.mass??1)*p.power)
    }
    if(!alive(p)){if(body.isEnabled())body.setEnabled(false);continue}
    if(!body.isEnabled())body.setEnabled(true)
    hull.setSensor(!!p.safe||p.falling)
    turn(s,p,inputs[p.id]??idle,course)
    const ground=levels[p.layer]
    const support=solid(s,p.x,p.y,p.layer)
    const flying=p.height>ground+.045||p.vh>1
    if(!p.falling&&!flying){
      if(support){p.edge=0;p.drop=0}
      else if(++p.edge>=edgeTicks||course.pastReach?.(s,p)){
        p.edge=0
        if(p.layer+1<levels.length){p.layer++;p.drop=22}
        else p.falling=true
      }
    }
    if(!p.falling&&!flying&&!p.drop) {
      // Damped support spring including gravity compensation.
      p.vh=(ground-p.height)*20+p.vh*.22+gravity*DT*.625
    }
    body.setTranslation({x:p.x,y:p.height,z:p.y},true)
    body.setLinvel({x:p.vx,y:p.vh,z:p.vy},true)
    const tumble=p.falling||p.stun>12
    body.setEnabledRotations(tumble,false,tumble,true)
    if(tumble)body.setAngvel({x:p.vy*.65,y:0,z:-p.vx*.65},true)
  }
  world.step()
  // A centered landing on two round colliders can balance indefinitely.
  // Redirect part of the vertical impact along the slope of the lower ant.
  if(course.button==='lunge')for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i],body=bodies[i].body
    if(!alive(p)||p.safe||p.falling||p.vh>=-.5||body.linvel().y-p.vh<.6)continue
    for(let j=0;j<s.ants.length;j++){
      const q=s.ants[j]
      if(!alive(q)||q.safe||q.falling||p.height-q.height<.6||p.layer!==q.layer)continue
      const dx=p.x-q.x,dy=p.y-q.y,d=Math.hypot(dx,dy)
      if(d>1.15)continue
      const lower=bodies[j].body
      const impulse=-p.vh*.9/(1/body.mass()+1/lower.mass())
      const x=impulse*(d>.01?dx/d:Math.sin(p.facing))
      const z=impulse*(d>.01?dy/d:Math.cos(p.facing))
      const y=Math.max(0,-p.vh*.6-body.linvel().y)*body.mass()
      body.applyImpulse({x,y,z},true)
      lower.applyImpulse({x:-x,y:-y,z:-z},true)
      p.hop=Math.max(p.hop,14)
      break
    }
  }
  for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i]
    if(!alive(p))continue
    const body=bodies[i].body, pos=body.translation(),v=body.linvel()
    const impulse=Math.hypot(v.x-p.vx,v.z-p.vy)
    const oldX=p.x,oldY=p.y,oldHeight=p.height
    p.x=pos.x;p.y=pos.z;p.height=pos.y;p.vh=v.y
    const hit=impulse>=course.minImpact
    if(hit)s.effects.push({kind:'hit',x:p.x,y:p.y,layer:p.layer,tick:s.tick})
    if(hit&&p.shield){
      p.shield--;p.safe=15
    }else{
      p.vx=v.x;p.vy=v.z
      if(hit){
        p.stun=Math.min(25,Math.round(impulse*.93));p.dash=0
        if(p.stun>12 && s.tick-p.rollStart>=rollTicks)p.rollStart=s.tick
      }
    }
    // Land on a ledge from above. Below its surface the side of the
    // platform blocks re-entry, including through a neighboring hex.
    const lip=p.falling?p.layer:p.drop?p.layer-1:-1
    if(lip>=0 && p.height<levels[lip] && solid(s,p.x,p.y,lip)){
      if(oldHeight>=levels[lip]-.04){
        p.layer=lip;p.height=levels[lip];p.vh=p.drop=p.hop=p.edge=0;p.falling=false
      }else{
        p.x=oldX;p.y=oldY;p.vx=p.vy=0
      }
    }
    const h=levels[p.layer]
    if(!p.falling && course.pastReach?.(s,p)){p.falling=true;p.edge=0}
    if(!p.falling && p.height<h && solid(s,p.x,p.y,p.layer)){p.height=h;p.vh=p.drop=p.hop=0}
    if(!p.falling&&p.height<h-.15){
      if(p.layer+1<levels.length){p.layer++;p.drop=18}
      else p.falling=true
    }
    if(p.falling){
      if(s.tick-p.rollStart>=rollTicks && p.height>h-.15)p.rollStart=s.tick
      if(p.height<h-outBelow)loseLife(s,p)
    }
  }
}
