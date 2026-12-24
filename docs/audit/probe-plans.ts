// Looks for a boring plan that wins. Each plan plays both seats and both sides (attacker and defender) against the bot,
// then against itself, because two friends who both find it will play it that way.
// Players see their rival 0.2 s late and steer up to 15 degrees off, so a plan can't win on perfect reactions and mirror matches aren't mirrored.
// Run: node docs/audit/probe-plans.ts <game> [duels per plan] [plan name | table [names to match]]
import { games, type GameId } from '../../src/sim/games.ts'
import { stepDuel, type Input } from '../../src/sim/mini.ts'
import { random } from '../../src/sim/random.ts'
import { under } from '../../src/sim/minigames/cookie.ts'

type Plan = (s: any, me: any, foe: any, mem: any) => Input
const still = { x: 0, y: 0, a: false }
const go = (x: number, y: number, a = false): Input => { const d = Math.hypot(x, y) || 1; return { x: x / d, y: y / d, a } }
const up = (p: any) => p.lives > 0 && !p.respawn && !p.falling
const seen = (f: any) => up(f) && !f.safe

// Anyone who has lost two lives to the rim brakes near it, and won't dash where a miss carries them off.
const careful = (plan: Plan): Plan => (s, m, f, mem) => {
  if (Math.hypot(m.x + m.vx * .22, m.y + m.vy * .22) > s.radius * .92) return go(-m.x, -m.y)
  const v = plan(s, m, f, mem), d = Math.hypot(f.x - m.x, f.y - m.y); return { ...v, a: v.a && (d < 2.2 || Math.hypot(m.x + v.x * 4.2, m.y + v.y * 4.2) < s.radius) }
}
const sumo: Record<string, Plan> = {
  'charge and spam dash': (_s, m, f) => seen(f) ? go(f.x - m.x, f.y - m.y, !m.cooldown) : go(-m.x, -m.y),
  'charge, never dash': (_s, m, f) => seen(f) ? go(f.x - m.x, f.y - m.y) : go(-m.x, -m.y),
  'hold the middle, dash when close': (_s, m, f) => { const d = Math.hypot(f.x - m.x, f.y - m.y); return seen(f) && d < 3.2 ? go(f.x - m.x, f.y - m.y, !m.cooldown) : Math.hypot(m.x, m.y) > .3 ? go(-m.x, -m.y) : still },
  'run in circles, never fight': (s, m) => { const r = Math.hypot(m.x, m.y) || 1, want = s.radius * .55, k = (want - r) * 1.2; return go(m.x / r * k - m.y / r, m.y / r * k + m.x / r) },
  'keep away': (s, m, f) => { const r = Math.hypot(m.x, m.y); let ax = m.x - f.x, ay = m.y - f.y; const d = Math.hypot(ax, ay) || 1; ax /= d; ay /= d; const pull = Math.max(0, r / s.radius - .45) * 4; return go(ax - m.x / (r || 1) * pull - ay * .6, ay - m.y / (r || 1) * pull + ax * .6) },
  'wait out the dash, then hit back': (s, m, f) => { const d = Math.hypot(f.x - m.x, f.y - m.y); if (!seen(f)) return go(-m.x, -m.y); if (!m.cooldown && d < 3.5 && f.cooldown > 15) return go(f.x - m.x, f.y - m.y, true); const side = Math.sign(m.x * f.y - m.y * f.x) || 1; return d < 4 ? go(-(f.y - m.y) * side - m.x * .5, (f.x - m.x) * side - m.y * .5) : go(-m.x, -m.y) },
  'get inside, then dash outward': (s, m, f) => { if (!seen(f)) return go(-m.x, -m.y); const r = Math.hypot(f.x, f.y) || 1, ix = f.x - f.x / r * 1.9, iy = f.y - f.y / r * 1.9, near = Math.hypot(ix - m.x, iy - m.y); const out = ((f.x - m.x) * f.x + (f.y - m.y) * f.y) / (r * (Math.hypot(f.x - m.x, f.y - m.y) || 1)); return out > .6 && Math.hypot(f.x - m.x, f.y - m.y) < 3.2 ? go(f.x - m.x, f.y - m.y, !m.cooldown) : go(ix - m.x, iy - m.y) || near },
}

sumo['careful: get inside, dash outward'] = careful(sumo['get inside, then dash outward']); sumo['careful: hold the middle, dash'] = careful(sumo['hold the middle, dash when close']); sumo['careful: charge and dash'] = careful(sumo['charge and spam dash'])
// The best attacker I could write: stays between the rival and the middle, aims where they will be, and only risks a miss that stays on the cap.
sumo['hunter: cut them off, lead the dash'] = (s, m, f) => {
  if (Math.hypot(m.x + m.vx * .22, m.y + m.vy * .22) > s.radius * .9 || !seen(f)) return go(-m.x, -m.y)
  let px = f.x + f.vx * .2, py = f.y + f.vy * .2; const d0 = Math.hypot(px - m.x, py - m.y); px += f.vx * d0 / 14.6; py += f.vy * d0 / 14.6
  const dx = px - m.x, dy = py - m.y, d = Math.hypot(dx, dy) || 1, r = Math.hypot(px, py) || 1, out = (dx * px + dy * py) / (d * r)
  if (!m.cooldown && d < 3.2 && out > .3 && Math.hypot(m.x + dx / d * 3.6, m.y + dy / d * 3.6) < s.radius * 1.02) return go(dx, dy, true)
  if (d < 1.9 && out > .5) return go(dx, dy)
  return go(px * (1 - 1.7 / Math.max(1.7, r)) - m.x, py * (1 - 1.7 / Math.max(1.7, r)) - m.y)
}
const HX = Math.sqrt(3) * .86
const nextTo = (s: any, x: number, y: number, layer: number) => { const out: any[] = []; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, t = under(s, x + HX * Math.cos(a), y + HX * Math.sin(a), layer); if (t && !t.breaks) out.push(t) } return out }
// Stand on each tile until it is about to give way, then step to the neighbor with the most fresh tiles around it.
const patient = (wait: number): Plan => (s, m, f) => {
  const t = under(s, m.x, m.y, m.layer)
  if (t && t.breaks && t.breaks - s.tick > wait) { const dx = t.x - m.x, dy = t.y - m.y; return Math.hypot(dx, dy) > .15 ? go(dx, dy) : still }
  if (t && !t.breaks) { const dx = t.x - m.x, dy = t.y - m.y; return Math.hypot(dx, dy) > .15 ? go(dx, dy) : still }
  let best: any, score = -1e9
  for (const n of nextTo(s, m.x, m.y, m.layer)) { const v = nextTo(s, n.x, n.y, n.layer).length + (f.layer === m.layer && up(f) ? Math.min(3, Math.hypot(n.x - f.x, n.y - f.y)) * .5 : 0); if (v > score) { score = v; best = n } }
  if (best) return go(best.x - m.x, best.y - m.y)
  // Nothing fresh next door: hop toward the closest fresh tile.
  let near: any, d = 1e9; for (const n of s.tiles) if (n.layer === m.layer && !n.breaks) { const v = Math.hypot(n.x - m.x, n.y - m.y); if (v < d) { d = v; near = n } }
  return near ? go(near.x - m.x, near.y - m.y, d < 3.4 && !m.cooldown) : go(-m.x, -m.y, !m.cooldown)
}
const cookie: Record<string, Plan> = {
  'wait on each tile, step off late': patient(9),
  'same, but react 0.25 s before': patient(18),
  'run in circles, never look': (_s, m) => { const r = Math.hypot(m.x, m.y) || 1, k = (6.2 - _s.tick / 1800 * 5 - r) * 1.2; return go(m.x / r * k - m.y / r, m.y / r * k + m.x / r) },
  'hop on the spot': (_s, m) => ({ ...still, a: !m.cooldown }),
  'chase and bump': (_s, m, f) => up(f) && f.layer === m.layer ? go(f.x - m.x, f.y - m.y) : patient(9)(_s, m, f, {}),
  'chase and hop on them': (_s, m, f) => up(f) && f.layer === m.layer ? go(f.x - m.x, f.y - m.y, !m.cooldown && Math.hypot(f.x - m.x, f.y - m.y) < 2) : patient(9)(_s, m, f, {}),
}
// Two attempts to beat the patient player: crack the tiles they need next, or shove them at the nearest hole.
cookie['steal the tiles around them'] = (s, m, f, mem) => {
  if (!up(f) || f.layer !== m.layer || Math.hypot(f.x - m.x, f.y - m.y) > 6) return patient(12)(s, m, f, mem)
  const t = under(s, m.x, m.y, m.layer); if (t && !t.breaks) return go(t.x - m.x, t.y - m.y)
  const near = nextTo(s, m.x, m.y, m.layer).sort((a, b) => Math.hypot(a.x - f.x, a.y - f.y) - Math.hypot(b.x - f.x, b.y - f.y)).filter(n => nextTo(s, n.x, n.y, n.layer).length > 0)[0]
  return near ? go(near.x - m.x, near.y - m.y) : patient(12)(s, m, f, mem)
}
cookie['shove them at the nearest hole'] = (s, m, f, mem) => {
  if (!up(f) || f.layer !== m.layer) return patient(12)(s, m, f, mem)
  let hx = f.x, hy = f.y, d = 99; for (let k = 0; k < 24; k++) for (const r of [.8, 1.3, 1.9, 2.6]) { const a = k * Math.PI / 12, x = f.x + r * Math.cos(a), y = f.y + r * Math.sin(a); if (r < d && !under(s, x, y, f.layer)) { d = r; hx = x; hy = y } }
  if (d > 50) return go(f.x - m.x, f.y - m.y)
  const ux = (hx - f.x) / d, uy = (hy - f.y) / d, bx = f.x - ux * 1.5 - m.x, by = f.y - uy * 1.5 - m.y
  const behind = ((f.x - m.x) * ux + (f.y - m.y) * uy) / (Math.hypot(f.x - m.x, f.y - m.y) || 1) > .8
  const v = behind ? go(ux, uy) : go(bx, by), ax = m.x + v.x * .7, ay = m.y + v.y * .7
  return under(s, ax, ay, m.layer) ? v : patient(12)(s, m, f, mem)
}
const id = (process.argv[2] ?? 'sumo') as GameId, N = +(process.argv[3] ?? 200), plans = id === 'sumo' ? sumo : cookie
function duel(seed: number, a: Plan | null, b: Plan | null, defender: number) {
  const g = games[id] as any, s = g.init([0, 1].map(i => ({ id: String(i), lives: 5, speed: 1, power: 1, shield: 0, defender: i === defender, troops: 5 })), seed), mem = [{}, {}]
  let last = -99, ex = 0; const r = { seed: seed ^ 0x5bd1 }, past: any[][] = [[], []], wobble = [0, 0]
  const play = (plan: Plan, me: number) => {
    const m = s.ants[me], old = past[1 - me], foe = old.length > 12 ? old[old.length - 13] : old[0] ?? s.ants[1 - me]
    if (s.tick % 10 === 0) wobble[me] = (random(r) - .5) * .52
    if (!up(m)) return still
    const v = plan(s, m, foe, mem[me]), c = Math.cos(wobble[me]), n = Math.sin(wobble[me]); return { x: v.x * c - v.y * n, y: v.x * n + v.y * c, a: v.a }
  }
  while (!g.over(s)) {
    const h: any = {}; s.ants.forEach((p: any, i: number) => past[i].push({ ...p }))
    if (a) h[0] = play(a, 0); if (b) h[1] = play(b, 1)
    stepDuel(g, s, h); if (s.effects.some((e: any) => e.kind === 'hit' && e.tick === s.tick)) { if (s.tick - last >= 30) ex++; last = s.tick }
  }
  return { w: +g.result(s).ranking[0], secs: s.tick / 60, left: s.ants.map((p: any) => p.lives), ex }
}
const pc = (n: number, d: number) => Math.round(100 * n / d) + '%'
if (process.argv[4] === 'table') {
  const names = Object.keys(plans).filter(n => !process.argv[5] || new RegExp(process.argv[5]).test(n)); console.log(`${id}, ${N} duels per pair: how often the plan on the left beats the plan in each column (${names.map((n, i) => `${i + 1} ${n}`).join('; ')})`)
  names.forEach((n, i) => { const row = names.map((o, j) => { if (i === j) return '  –'; let w = 0, tied = 0; for (let k = 0; k < N; k++) { const seat = k % 2, r = duel(3000 + k * 7919, plans[seat ? o : n], plans[seat ? n : o], (k >> 1) % 2); w += +(r.w === seat); tied += +(r.left[0] === r.left[1]) } return `${pc(w, N).padStart(4)} (${pc(tied, N)} tied)` }); console.log(`  ${i + 1} ${n.padEnd(36)}${row.join(' ')}`) })
  process.exit()
}
console.log(`${id}, ${N} duels against the bot and ${N} against itself for each plan`)
for (const [name, plan] of Object.entries(plans)) {
  if (process.argv[4] && !name.includes(process.argv[4])) continue
  let win = 0, winDef = 0, winAtt = 0, tie = 0, secs = 0, lost = 0
  for (let i = 0; i < N; i++) { const seat = i % 2, def = (i >> 1) % 2, r = duel(5000 + i * 7919, seat ? null : plan, seat ? plan : null, def); const w = r.w === seat; win += +w; if (def === seat) winDef += +w; else winAtt += +w; tie += +(r.left[0] === r.left[1]); secs += r.secs; lost += 5 - r.left[seat] }
  let ms = 0, mt = 0, ml = 0, md = 0, mx = 0, zero = 0
  for (let i = 0; i < N; i++) { const r = duel(9000 + i * 7919, plan, plan, i % 2); ms += r.secs; mt += +(r.left[0] === r.left[1]); ml += 10 - r.left[0] - r.left[1]; md += +(r.w === i % 2); mx += r.ex; zero += +(r.left[0] + r.left[1] === 10) }
  console.log(`  ${name}: beats the bot ${pc(win, N)} (defending ${pc(winDef, N / 2)}, attacking ${pc(winAtt, N / 2)}), loses ${(lost / N).toFixed(1)} lives, ${(secs / N).toFixed(0)} s\n      both play it: ${(ms / N).toFixed(0)} s, ${(ml / N).toFixed(1)} lives lost in all, ${pc(zero, N)} with no life lost at all, tied ${pc(mt, N)}, defender wins ${pc(md, N)}, ${(mx / N).toFixed(1)} exchanges`)
}
