import {alive, contactMass, type Arena} from '../mini.ts'
import {cos,sin} from '../trig.ts'
import {DT} from '../random.ts'

// Direction and grade of the downhill slope, and its angular velocity.
// A damped two-axis pivot keeps the underside seated on the pebble.
export type Rock={x:number;z:number;vx:number;vz:number}
export const maxGrade=Math.tan(Math.PI/30)
export const pivot=1.39
export function surface(r:Rock,x:number,z:number){
  return pivot*(Math.sqrt(1+r.x*r.x+r.z*r.z)-1)-r.x*x-r.z*z
}
export function rock(s:Arena,wobble:number){
  const r=s.rock!
  const before={...r}
  let x=0,z=0
  for(const p of s.ants){
    if(!alive(p)||p.falling||p.height>surface(r,p.x,p.y)+.12)continue
    const load=contactMass(s,p)/s.radius
    x+=p.x*load;z+=p.y*load
  }
  // An unloaded, balanced cap still wobbles on its stone after a replay.
  // This breaks perfect symmetry when both players leave the sticks alone.
  if(s.round&&s.round.began>0&&s.tick-s.round.began>42&&Math.hypot(x,z)<.1){
    x+=.9*cos(wobble);z+=.9*sin(wobble)
  }
  const gain=maxGrade/Math.max(1.25,Math.hypot(x,z))
  r.vx+=((gain*x-r.x)*92-r.vx*11)*DT
  r.vz+=((gain*z-r.z)*92-r.vz*11)*DT
  r.x+=r.vx*DT;r.z+=r.vz*DT
  const grade=Math.hypot(r.x,r.z)
  if(grade>maxGrade){
    const outward=Math.max(0,(r.x*r.vx+r.z*r.vz)/(grade*grade))
    r.vx-=r.x*outward;r.vz-=r.z*outward
    r.x*=maxGrade/grade;r.z*=maxGrade/grade
  }
  // A foot already planted follows the surface as it rocks down as well as up.
  for(const p of s.ants){
    const old=surface(before,p.x,p.y)
    if(alive(p)&&!p.falling&&p.height<=old+.045&&p.vh<=1)p.height+=surface(r,p.x,p.y)-old
  }
}
