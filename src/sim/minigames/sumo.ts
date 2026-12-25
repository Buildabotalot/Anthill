// Shrink the cap, resolve the match and steer Bottle Cap Sumo bots.
import { sin, cos } from '../trig.ts'
import { rock } from './rock.ts'
import { HZ, random } from '../random.ts'
import { physics, type Course } from '../physics.ts'
import { alive, arena, noise, over, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'

const course:Course={speed:5.9,button:'dash',dashSpeed:15,bounce:.3,minImpact:3.5,edgeTicks:24,levels:[0],outBelow:3.45,
  solid:(s,x,y)=>x*x+y*y<=s.radius*s.radius,
  pastReach:(s,p)=>Math.hypot(p.x,p.y)>s.radius+.6
}
export const sumo: MiniGame<Arena> = {
  id: 'sumo', name: 'Bottle Cap Sumo', category: 'survive', seconds: 30,
  howTo: 'Shove your rivals off the shrinking cap. Dash to hit harder!',
  init: (fighters, seed) => ({...arena(fighters,seed,7),rock:{x:0,z:0,vx:0,vz:0}}),
  step(s, inputs) {
    startTick(s)
    const progress=s.tick/(30*HZ)
    s.radius=7-5.12*progress*(1.35-.35*progress)
    for (const p of s.ants) {
      if (!p.lives) continue
      if (p.respawn) {
        if (--p.respawn) continue
        const angle = random(s) * Math.PI * 2
        p.x = sin(angle) * s.radius * 0.26
        p.y = cos(angle) * s.radius * 0.26
        p.safe = 30;p.height=1.45
      }
    }
    rock(s)
    physics(s,inputs,course)
  },
  over, result,
  bot(s, id) {
    const p = s.ants.find(a => a.id === id)!
    let target: Ant | undefined, d2 = Infinity
    for (const q of s.ants) {
      if (p === q || !alive(q) || q.safe) continue
      const dist = (q.x-p.x)**2 + (q.y-p.y)**2
      if (dist < d2) { d2 = dist; target = q }
    }
    // Circle while reading the opening, then close on a rival.
    if(s.tick<120)return stick(-p.y-p.x*.16,p.x-p.y*.16)
    if (!target || Math.hypot(p.x,p.y) > s.radius*0.83) return stick(-p.x,-p.y)
    const dx = target.x-p.x, dy = target.y-p.y
    // A tie will cost the attacker the match. Press for a hit before time runs out.
    const losingTie=target.defender&&target.lives===p.lives&&s.tick>=25*HZ
    const risky=target.lives>p.lives||losingTie
    // Line up a square hit on a slow rival holding the middle. A glancing dash
    // here carries the attacker straight past the target and over the far lip.
    if(Math.hypot(target.x,target.y)<s.radius*.36 && Math.hypot(target.vx,target.vy)<2){
      if(p.safe)return stick(-p.y,p.x)
      return stick(dx,dy,!p.cooldown&&d2<6.25)
    }
    if(target.falling||p.safe>12)return stick(-p.x,-p.y)
    // After connecting, let momentum carry the opponent out instead of
    // following them downhill with the dash on cooldown.
    if(p.cooldown&&target.stun)return stick(-p.x,-p.y)
    const drift = (noise(s,p,26)-0.5)*(risky?.8:1.2)
    return stick(dx+dy*drift, dy-dx*drift, !p.cooldown && d2 < 16 && noise(s,p,14,91) < (risky?.68:.48))
  }
}
