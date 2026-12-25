// A knocked-out ant stays on the field through the reaction. Only the
// contestants still in play take input or block a second hit.
import { alive, type Ant, type Arena } from '../mini.ts'
import { cos,sin } from '../trig.ts'
import { finishRound } from './rounds.ts'
export function impact(s:Arena,p:Ant,x:number,y:number,strength=1){
  const d=Math.hypot(x,y)||1
  s.effects.push({kind:'hit',tick:s.tick,id:p.id,layer:p.layer,x:p.x,y:p.y,height:p.height+.36,
    dx:x/d,dz:y/d,strength})
}
export function out(s:Arena,p:Ant,x:number,y:number){
  impact(s,p,x,y)
  p.offAt=s.tick;p.respawn=1
  p.vx=x/(p.mass??1);p.vy=y/(p.mass??1)
  p.vh=6;p.stun=18
}
export function resolve(s:Arena,rest=20){
  const standing=s.ants.filter(alive)
  if(standing.length>1)return
  if(standing.length)for(const p of s.ants){
    if(p.offAt!==undefined&&!--p.lives)p.deadAt=s.tick
  }
  finishRound(s,standing[0],rest)
}

export function reactions(s:Arena){
  for(const p of s.ants)if(p.offAt!==undefined&&p.stun){
    p.x+=p.vx/60;p.y+=p.vy/60;p.vx*=.91;p.vy*=.91
    p.height=Math.max(0,p.height+p.vh/60)
    p.vh-=.9
    const angle=(18-p.stun)*.069
    const t=sin(angle)/Math.max(.001,Math.hypot(p.vx,p.vy))
    p.tilt={x:p.vy*t,y:0,z:-p.vx*t,w:cos(angle)}
  }
}
export const decided=(s:Arena)=>s.ants.filter(p=>p.lives>0).length<=1&&!s.ants.some(p=>p.offAt!==undefined&&p.stun>1)
