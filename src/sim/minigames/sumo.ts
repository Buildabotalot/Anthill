// Shrink the cap, resolve the match and steer Bottle Cap Sumo bots.
import { finishRound, firstRound, matchOver, paused, resetRound } from './rounds.ts'
import { rock } from './rock.ts'
import { physics, type Course } from '../physics.ts'
import { alive, arena, noise, idle, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'

const course:Course={speed:5.9,button:'dash',dashSpeed:15,bounce:.3,minImpact:3.5,edgeTicks:24,levels:[0],outBelow:3.45,
  solid:(s,x,y)=>x*x+y*y<=s.radius*s.radius,
  pastReach:(s,p)=>Math.hypot(p.x,p.y)>s.radius+.6
}
function restart(s:Arena){
  resetRound(s)
  s.radius=7
  s.rock={x:0,z:0,vx:0,vz:0}
}
export const sumo: MiniGame<Arena> = {
  id: 'sumo', name: 'Bottle Cap Sumo', category: 'survive', seconds: 30,
  howTo: 'Shove your rivals off the shrinking cap. Dash to hit harder!',
  init: (fighters, seed) => ({...arena(fighters,seed,7),round:firstRound(),rock:{x:0,z:0,vx:0,vz:0}}),
  step(s, inputs) {
    startTick(s)
    if(paused(s,restart))return
    const r=s.round!, age=s.tick-r.began
    const progress=Math.max(0,age-(r.n===1?130:0))/180
    s.radius=Math.max(.28,7-6.72*progress)
    rock(s)
    physics(s,inputs,course)
    const standing=s.ants.filter(alive)
    for(const p of standing){
      if(p.falling)p.offAt??=s.tick
      else delete p.offAt
    }
    if(standing.length>1||standing[0]?.falling)return
    let winner=standing[0]
    if(!winner){
      // Compare exits, not landings. Two ants can have different fall speeds.
      const last=s.ants.filter(a=>a.landed).sort((a,b)=>(b.offAt??s.tick)-(a.offAt??s.tick))
      if(last.length>1&&last[0].offAt!==last[1].offAt){
        winner=last[0];winner.lives++;winner.deadAt=0
      }
    }
    finishRound(s,winner,winner?22:60)
  },
  over:matchOver, result,
  bot(s, id) {
    const p = s.ants.find(a => a.id === id)!
    let target: Ant | undefined, d2 = Infinity
    for (const q of s.ants) {
      if (p === q || !alive(q) || q.safe) continue
      const dist = (q.x-p.x)**2 + (q.y-p.y)**2
      if (dist < d2) { d2 = dist; target = q }
    }
    // Circle while reading the opening, then close on a rival.
    if(s.round!.rest)return idle
    if(s.round!.n===1&&s.tick<130)return stick(-p.y-p.x*.16,p.x-p.y*.16)
    const age=s.tick-s.round!.began
    // Choose a flanking line. If it misses, momentum makes the rim a danger.
    const flank=noise(s,p,1e6,s.round!.began+45)
    const flankOpen=target&&Math.hypot(target.vx,target.vy)>2
    if(target&&s.round!.n>1&&flank<.27&&age<65&&(age<30||flankOpen)){
      const [x,y]=p.start
      const side=(flank<.135?-1:1)*.65
      return stick(-x+y*side,-y-x*side,age===36)
    }
    if (!target || Math.hypot(p.x,p.y) > s.radius*0.83) return stick(-p.x,-p.y)
    const dx = target.x-p.x, dy = target.y-p.y
    const risky=target.lives>p.lives
    // Line up a square hit on a slow rival holding the middle. A glancing dash
    // here carries the attacker straight past the target and over the far lip.
    if(Math.hypot(target.x,target.y)<s.radius*.36 && Math.hypot(target.vx,target.vy)<2){
      return stick(dx,dy,!p.cooldown&&d2<6.25)
    }
    // A committed charge can carry past a sidestep. Hold that line for
    // a few strides instead of tracking the rival every frame.
    if(noise(s,p,22,701)<.35&&Math.hypot(p.vx,p.vy)>2)return stick(p.vx,p.vy)
    if(target.falling)return stick(-p.x,-p.y)
    // After connecting, let momentum carry the opponent out instead of
    // following them downhill with the dash on cooldown.
    if(p.cooldown&&target.stun)return stick(-p.x,-p.y)
    // Read the closing line before the rival is within dash range.
    const drift = (noise(s,p,26)-0.5)*(risky?1:1.55)
    return stick(dx+dy*drift, dy-dx*drift, !p.cooldown && d2 < 23 && noise(s,p,14,91) < (risky?.68:.48))
  }
}
