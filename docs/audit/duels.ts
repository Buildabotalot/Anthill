// Plays many two-ant duels with no graphics and prints what a player would feel.
// Run: node docs/audit/duels.ts [game] [duels]
import { games, type GameId } from '../../src/sim/games.ts'
import { stepDuel, type Input } from '../../src/sim/mini.ts'
import { random } from '../../src/sim/random.ts'

type Player = (game: any, s: any, id: string, tick: number) => Input | undefined
const still = { x: 0, y: 0, a: false }
const bot: Player = () => undefined
const idle: Player = () => still
const center: Player = (_g, s, id) => { const p = s.ants.find((a: any) => a.id === id); const d = Math.hypot(p.x, p.y); return d > .4 ? { x: -p.x / d, y: -p.y / d, a: false } : still }
const masher = (seed: number): Player => { const r = { seed }; let v = still; return (_g, _s, _i, t) => { if (t % 12 === 0) { const a = random(r) * 6.283; v = { x: Math.sin(a), y: Math.cos(a), a: random(r) < .5 } } else v = { ...v, a: false }; return v } }
// The same bot reacting late, to test whether better reactions win.
const slow = (delay: number): Player => { const q: Input[] = []; return (g, s, id) => { const p = s.ants.find((a: any) => a.id === id); q.push(p.lives > 0 && !p.respawn ? g.bot(s, id) : still); return q.length > delay ? q.shift()! : still } }

function duel(id: GameId, lives: [number, number], seed: number, a: Player, b: Player) {
  const game = games[id] as any
  const s = game.init(lives.map((n, i) => ({ id: String(i), lives: n, speed: 1, power: 1, shield: 0, defender: i === 1, troops: n })), seed)
  let hits = 0, lead = 0, changes = 0, tick = 0; const led = [false, false], falls: number[] = []; let before = lives[0] + lives[1]
  while (!game.over(s)) {
    const n = s.effects.length ? s.effects[s.effects.length - 1] : null
    const human: Record<string, Input> = {}; const i0 = a(game, s, '0', tick), i1 = b(game, s, '1', tick)
    if (i0) human['0'] = i0; if (i1) human['1'] = i1
    stepDuel(game, s, human); tick++
    hits += s.effects.filter((e: any) => e.kind === 'hit' && e.tick === s.tick && e !== n).length
    const [p, q] = s.ants; const now = p.lives + q.lives; if (now < before) { falls.push(tick / 60); before = now }
    const d = Math.sign(p.lives / lives[0] - q.lives / lives[1]); if (d) { led[d > 0 ? 0 : 1] = true; if (lead && d !== lead) changes++; lead = d }
  }
  const w = +game.result(s).ranking[0]
  return { w, secs: tick / 60, timeout: tick >= 1800, tied: s.ants[0].lives === s.ants[1].lives, hits, changes, comeback: led[1 - w], falls: falls.length, first: falls[0] ?? 30 }
}
const N = +(process.argv[3] ?? 300), avg = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length
const pct = (v: boolean[]) => Math.round(100 * avg(v.map(Number))) + '%'
for (const id of (process.argv[2] ? [process.argv[2]] : Object.keys(games)) as GameId[]) {
  const run = (l: [number, number], a: (i: number) => Player, b: (i: number) => Player) => Array.from({ length: N }, (_, i) => duel(id, l, 1000 + i * 7919, a(i), b(i)))
  const even = run([5, 5], () => bot, () => bot)
  console.log(`\n${id}: two equal bots, ${N} duels`)
  console.log(`  length ${avg(even.map(r => r.secs)).toFixed(1)} s, ran out of time ${pct(even.map(r => r.timeout))}, tied on lives ${pct(even.map(r => r.tied))}`)
  console.log(`  bumps ${avg(even.map(r => r.hits)).toFixed(1)}, lives lost ${avg(even.map(r => r.falls)).toFixed(1)}, first at ${avg(even.map(r => r.first)).toFixed(1)} s`)
  console.log(`  winner had been behind ${pct(even.map(r => r.comeback))}, lead changes ${avg(even.map(r => r.changes)).toFixed(2)}, seat 1 wins ${pct(even.map(r => r.w === 0))}`)
  console.log('  bigger army wins: ' + [[5, 4], [5, 3], [5, 2]].map(l => { const x = run(l as any, () => bot, () => bot), y = run([l[1], l[0]] as any, () => bot, () => bot); return `${l.join(' v ')} ${pct([...x.map(r => r.w === 0), ...y.map(r => r.w === 1)])}` }).join(', '))
  const against = (name: string, p: (i: number) => Player) => { const x = run([5, 5], p, () => bot), y = run([5, 5], () => bot, p); return `${name} ${pct([...x.map(r => r.w === 0), ...y.map(r => r.w === 1)])}` }
  console.log('  wins against the bot: ' + [against('doing nothing', () => idle), against('sitting in the middle', () => center), against('button mashing', i => masher(i + 1)), against('same bot 0.1 s late', () => slow(6)), against('same bot 0.25 s late', () => slow(15))].join(', '))
}
