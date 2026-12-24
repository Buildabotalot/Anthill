import { HZ, random } from '../random.ts'
import { alive, arena, idle, loseLife, noise, over, result, size, speed, startTick, stick,
  type Ant, type Arena, type MiniGame } from '../mini.ts'

function shove(s: Arena, p: Ant, dx: number, dy: number, force: number) {
  if (p.shield) { p.shield--; p.safe = 18; return }
  p.stun = force > 10 ? 12 : 5
  p.vx = dx * force
  p.vy = dy * force
  p.dash = 0
}
function force(s: Arena, p: Ant, dx: number, dy: number) {
  const attack = p.dash ? 19 : 4 + Math.max(0, p.vx * dx + p.vy * dy) * 0.8
  return attack * p.power * (s.tick <= HZ * 8 ? p.boostPower ?? 1 : 1)
}
function collide(s: Arena, a: Ant, b: Ant) {
  const x = b.x - a.x, y = b.y - a.y
  const d = Math.sqrt(x*x + y*y)
  const contact = 0.61 * (size(s,a) + size(s,b))
  if (d >= contact) return
  const dx = d ? x/d : 1, dy = d ? y/d : 0
  const move = (contact - d) / 2
  a.x -= dx * move; a.y -= dy * move
  b.x += dx * move; b.y += dy * move
  if ((a.vx-b.vx)*dx + (a.vy-b.vy)*dy <= 0) return
  const hitA = force(s,b,-dx,-dy), hitB = force(s,a,dx,dy)
  const recoil = a.dash !== b.dash && (!a.dash || !b.dash)
  shove(s,a,-dx,-dy,recoil && a.dash ? 2 : hitA)
  shove(s,b,dx,dy,recoil && b.dash ? 2 : hitB)
  s.effects.push({kind:'hit', x:(a.x+b.x)/2, y:(a.y+b.y)/2, tick:s.tick, layer:0})
}

export const sumo: MiniGame<Arena> = {
  id: 'sumo', name: 'Bottle Cap Sumo', category: 'survive', seconds: 30,
  howTo: 'Shove your rivals off the shrinking cap. Dash to hit harder!',
  init: (fighters, seed) => arena(fighters, seed, 7),
  step(s, inputs, dt) {
    startTick(s)
    s.radius = 7 - 4.75 * s.tick / (30 * HZ)
    for (const p of s.ants) {
      if (!p.lives) continue
      if (p.respawn) {
        if (--p.respawn) continue
        const angle = random(s) * Math.PI * 2
        p.x = Math.sin(angle) * s.radius * 0.26
        p.y = Math.cos(angle) * s.radius * 0.26
        p.safe = 30
      }
      const { x, y, a } = inputs[p.id] ?? idle
      const input = stick(x, y)
      if (!p.stun && !p.dash) {
        if (x || y) p.facing = Math.atan2(x,y)
        if (a && !p.pressed && !p.cooldown) {
          p.cooldown = HZ; p.dash = 10
          p.vx = Math.sin(p.facing) * 18; p.vy = Math.cos(p.facing) * 18
        } else {
          const rate = speed(s,p) * 5.8
          p.vx += (input.x * rate - p.vx) * 0.18
          p.vy += (input.y * rate - p.vy) * 0.18
        }
      }
      p.pressed = a
      p.x += p.vx*dt; p.y += p.vy*dt
    }
    for (let i = 0; i < s.ants.length; i++) {
      const p = s.ants[i]
      if (!alive(p) || p.safe) continue
      for (let j = i+1; j < s.ants.length; j++) {
        const q = s.ants[j]
        if (alive(q) && !q.safe && !p.safe) collide(s,p,q)
      }
    }
    for (const p of s.ants) if (alive(p) && p.x*p.x+p.y*p.y > s.radius*s.radius) loseLife(s,p)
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
    if (!target || Math.hypot(p.x,p.y) > s.radius*0.78) return stick(-p.x,-p.y)
    const dx = target.x-p.x, dy = target.y-p.y
    const drift = (noise(s,p,26)-0.5)*1.2
    return stick(dx+dy*drift, dy-dx*drift, !p.cooldown && d2 < 16 && noise(s,p,14,91) < 0.48)
  }
}
