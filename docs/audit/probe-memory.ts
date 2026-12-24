// Are physics worlds freed? Counts worlds made and freed, and reads the size of the engine's memory, over many duels.
// Run: node docs/audit/probe-memory.ts [duels]
import R from '@dimforge/rapier3d-deterministic-compat'
import { games } from '../../src/sim/games.ts'
import { stepDuel } from '../../src/sim/mini.ts'
import { random } from '../../src/sim/random.ts'

const N = +(process.argv[2] ?? 300), W = R.World.prototype as any, seen = new Set<any>()
let freed = 0; const free = W.free, step = W.step
W.free = function () { freed++; seen.delete(this); return free.call(this) }
let made = 0; const ids = new WeakSet<any>(); W.step = function (...a: any[]) { if (!ids.has(this)) { ids.add(this); made++ } return step.apply(this, a) }
const mb = () => { (globalThis as any).gc?.(); const m = process.memoryUsage(); return `node memory ${(m.rss / 1e6).toFixed(0)} MB, outside the heap ${((m.external + m.arrayBuffers) / 1e6).toFixed(1)} MB` }
const fighters = [0, 1].map(i => ({ id: String(i), lives: 5, speed: 1, power: 1, shield: 0, defender: i === 1 }))
let worst = 0, total = 0, steps = 0
const play = (ticks: number, seed: number) => { const g = seed % 2 ? games.sumo : games.cookie, s = g.init(fighters, seed); for (let i = 0; i < ticks && !g.over(s); i++) { const t = performance.now(); stepDuel(g, s, {}); const d = performance.now() - t; total += d; steps++; if (steps > 5000) worst = Math.max(worst, d) } }
console.log(`start: ${mb()}`)
for (let i = 0; i < N; i++) play(1e9, i)
console.log(`${N} duels played to the end: ${made} worlds made, ${freed} freed. ${mb()}. A step takes ${(total / steps).toFixed(3)} ms on average, ${worst.toFixed(1)} ms at worst`)
made = freed = 0
for (let r = 1; r <= 4; r++) { for (let i = 0; i < N * 5; i++) play(20, i); console.log(`${N * 5 * r} duels quit after 20 steps (Escape in practice, or a player leaving): ${made} worlds made, ${freed} freed by the game. ${mb()}`); await new Promise(f => setTimeout(f, 200)) }
