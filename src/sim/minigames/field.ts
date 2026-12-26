// Shared ground movement for flat playfields. Distances are in ant lengths.
import { alive,speed,stick,type Ant,type Arena,type Input } from '../mini.ts'
import { atan2 } from '../trig.ts'
import { impact } from './contest.ts'
export type Point={x:number,y:number}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
export function run(s:Arena,p:Ant,v:Input,top:number){
  const u=stick(v.x,v.y),rate=top*speed(s,p)
  if(!p.stun){
    p.vx+=(u.x*rate-p.vx)*.2;p.vy+=(u.y*rate-p.vy)*.2
    if(u.x||u.y)p.facing=atan2(u.x,u.y)
  }
  p.x+=p.vx/60;p.y+=p.vy/60
}
export function wall(p:Ant,radius:number){
  const d=Math.hypot(p.x,p.y)
  if(d<=radius)return
  const x=p.x/d,y=p.y/d,v=Math.max(0,x*p.vx+y*p.vy)
  p.x=x*radius;p.y=y*radius;p.vx-=x*v;p.vy-=y*v
}
export function bump(s:Arena,confine?:(p:Ant)=>void){
  const players=s.ants.filter(alive)
  // Separating one pair can press a neighbor into a wall. Project both
  // constraints until they agree. Only approaching bodies exchange speed.
  if(confine)players.forEach(confine)
  for(let pass=0;pass<(confine?36:1);pass++){
    let overlap=false
    for(const [i,a] of players.entries())for(const b of players.slice(i+1)){
      const d=distance(a,b)
      if(d>=1.34)continue
      if(d<1.34-1e-6)overlap=true
      const x=d?(a.x-b.x)/d:1,y=d?(a.y-b.y)/d:0
      const speed=(b.vx-a.vx)*x+(b.vy-a.vy)*y
      const m=(a.mass??1)+(b.mass??1)
      for(const p of [a,b]){
        const share=(p===a?1:-1)*(1-(p.mass??1)/m)
        p.x+=share*x*(1.34-d);p.y+=share*y*(1.34-d)
        if(speed>0){
          p.vx+=x*share*1.4*speed;p.vy+=y*share*1.4*speed
          if(speed>3)impact(s,p,share*x,share*y,Math.min(1,speed/15))
        }
      }
    }
    if(!confine)break
    players.forEach(confine)
    if(!overlap)break
  }
}
