// Plays many two-ant duels with no graphics and prints what a player would feel.
// Run: node docs/audit/duels.ts [game] [duels] [even,army,skill]   (1,000 duels of one part takes under a minute)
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

function duel(id: GameId, lives: [number, number], seed: number, a: Player, b: Player, defender = 1) {
  const game = games[id] as any
  const s = game.init(lives.map((n, i) => ({ id: String(i), lives: n, speed: 1, power: 1, shield: 0, defender: i === defender, troops: n })), seed)
  let knocks = 0, exchanges = 0, lastHit = -99, quiet = 0, bowled = 0, teeters = 0, saves = 0, apart = 0, lead = 0, changes = 0, tick = 0; const edge = [0, 0], down = [false, false]; const led = [false, false], falls: number[] = []; let before = lives[0] + lives[1]
  while (!game.over(s)) {
    const human: Record<string, Input> = {}; const i0 = a(game, s, '0', tick), i1 = b(game, s, '1', tick)
    if (i0) human['0'] = i0; if (i1) human['1'] = i1
    stepDuel(game, s, human); tick++
    // Each contact writes one 'hit' per ant and can last several steps, so count steps with a hit, and an exchange as a hit after half a second without one.
    if (s.effects.some((e: any) => e.kind === 'hit' && e.tick === s.tick)) { if (tick - lastHit > 1) knocks++; if (tick - lastHit >= 30) exchanges++; quiet = Math.max(quiet, tick - Math.max(0, lastHit)); lastHit = tick }
    s.ants.forEach((p: any, i: number) => { if (p.stun > 12 && !down[i]) bowled++; down[i] = p.stun > 12; if (p.edge >= 6 && edge[i] < 6) teeters++; if (edge[i] >= 6 && !p.edge && !p.falling && !p.drop && p.lives && !p.respawn) saves++; edge[i] = p.edge })
    if (s.ants[0].layer !== s.ants[1].layer && s.ants.every((p: any) => p.lives && !p.respawn)) apart++
    const [p, q] = s.ants; const now = p.lives + q.lives; if (now < before) { falls.push(tick / 60); before = now }
    // Raw scores include the starting advantage. Ties preserve the previous leader.
    const d = Math.sign(s.scores ? s.scores[p.id] - s.scores[q.id] : p.lives / lives[0] - q.lives / lives[1])
    if (d) { led[d > 0 ? 0 : 1] = true; if (lead && d !== lead) changes++; lead = d }
  }
  const w = +game.result(s).ranking[0]
  const scoring = !!s.scores
  const tied = scoring ? s.scores[0] === s.scores[1] : s.ants[0].lives === s.ants[1].lives
  return { w, scoring, secs: tick / 60, timeout: !scoring && s.ants.every((a: any) => a.lives > 0), tied, knocks, exchanges, quiet: Math.max(quiet, tick - Math.max(0, lastHit)) / 60, bowled, teeters, saves, apart: apart / tick, changes, comeback: led[1 - w], falls: falls.length, first: falls[0] ?? 30 }
}
const parts = process.argv[4] ?? 'even,army,skill', N = +(process.argv[3] ?? 300), avg = (v: number[]) => v.reduce((x, y) => x + y, 0) / v.length
const pct = (v: boolean[]) => Math.round(100 * avg(v.map(Number))) + '%'
for (const id of (process.argv[2] ? [process.argv[2]] : Object.keys(games)) as GameId[]) {
  const run = (l: [number, number], a: (i: number) => Player, b: (i: number) => Player) => Array.from({ length: N }, (_, i) => duel(id, l, 1000 + i * 7919, a(i), b(i), i % 2))
  console.log(`\n${id}: ${N} duels a line, twice that where the seats swap`)
  if (parts.includes('even')) { const even = run([5, 5], () => bot, () => bot)
  const scoring = even[0].scoring
  const finish = scoring ? "tied on score" : `ran out of time ${pct(even.map(r => r.timeout))}, tied on lives`
  console.log(`  length ${avg(even.map(r => r.secs)).toFixed(1)} s, ${finish} ${pct(even.map(r => r.tied))}`)
  const secs = avg(even.map(r => r.secs))
  if (even.some(r => r.exchanges)) console.log(`  separate exchanges ${avg(even.map(r => r.exchanges)).toFixed(1)} (one every ${(secs / avg(even.map(r => r.exchanges))).toFixed(1)} s), longest quiet stretch ${avg(even.map(r => r.quiet)).toFixed(1)} s, single knocks ${avg(even.map(r => r.knocks)).toFixed(1)}`)
  console.log(`  ants bowled over ${avg(even.map(r => r.bowled)).toFixed(2)}, teetered ${avg(even.map(r => r.teeters)).toFixed(2)} and saved it ${avg(even.map(r => r.saves)).toFixed(2)}, on different floors ${Math.round(100 * avg(even.map(r => r.apart)))}% of the time`)
  if (!scoring) console.log(`  lives lost ${avg(even.map(r => r.falls)).toFixed(1)}, first at ${avg(even.map(r => r.first)).toFixed(1)} s`)
  console.log(`  winner had been behind ${pct(even.map(r => r.comeback))}, lead changes ${avg(even.map(r => r.changes)).toFixed(2)}, first seat wins ${pct(even.map(r => r.w === 0))}, defender wins ${pct(even.map((r, i) => r.w === i % 2))}`)
  if (!scoring) {
    const alone = run([5, 5], () => idle, () => bot); console.log(`  standing still loses a life after ${Math.min(...alone.map(r => r.first)).toFixed(1)} s at worst, ${avg(alone.map(r => r.first)).toFixed(1)} s on average, before 3 s in ${pct(alone.map(r => r.first < 3))}`)
  }
  }
  if (parts.includes('army')) console.log('  bigger army wins: ' + [[5, 4], [5, 3], [5, 2]].map(l => { const x = run(l as any, () => bot, () => bot), y = run([l[1], l[0]] as any, () => bot, () => bot); return `${l.join(' v ')} ${pct([...x.map(r => r.w === 0), ...y.map(r => r.w === 1)])}` }).join(', '))
  const against = (name: string, p: (i: number) => Player) => { const x = run([5, 5], p, () => bot), y = run([5, 5], () => bot, p); return `${name} ${pct([...x.map(r => r.w === 0), ...y.map(r => r.w === 1)])}` }
  if (parts.includes('skill')) console.log('  wins against the bot: ' + [against('doing nothing', () => idle), against('sitting in the middle', () => center), against('button mashing', i => masher(i + 1)), against('same bot 0.1 s late', () => slow(6)), against('same bot 0.25 s late', () => slow(15))].join(', '))
}
