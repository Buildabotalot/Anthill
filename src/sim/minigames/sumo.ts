import { HZ, random } from '../random.ts'
import { physics, type Course } from '../physics.ts'
import { alive, arena, noise, over, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'

const course:Course={speed:5.9,button:'dash',edgeTicks:24,levels:[0],outBelow:3.45,
  solid:(s,p)=>p.x*p.x+p.y*p.y<=s.radius*s.radius
}
export const sumo: MiniGame<Arena> = {
  id: 'sumo', name: 'Bottle Cap Sumo', category: 'survive', seconds: 30,
  howTo: 'Shove your rivals off the shrinking cap. Dash to hit harder!',
  init: (fighters, seed) => arena(fighters, seed, 7),
  step(s, inputs) {
    startTick(s)
    s.radius = 7 - 4.75 * s.tick / (30 * HZ)
    for (const p of s.ants) {
      if (!p.lives) continue
      if (p.respawn) {
        if (--p.respawn) continue
        const angle = random(s) * Math.PI * 2
        p.x = Math.sin(angle) * s.radius * 0.26
        p.y = Math.cos(angle) * s.radius * 0.26
        p.safe = 30;p.height=1.45
      }
    }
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
    if (!target || Math.hypot(p.x,p.y) > s.radius*0.83) return stick(-p.x,-p.y)
    const dx = target.x-p.x, dy = target.y-p.y
    const risky=target.lives-p.lives>=2
    const drift = (noise(s,p,26)-0.5)*(risky?.8:1.2)
    return stick(dx+dy*drift, dy-dx*drift, !p.cooldown && d2 < 16 && noise(s,p,14,91) < (risky?.68:.48))
  }
}
