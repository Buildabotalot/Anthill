// Staged situations for Bottle Cap Sumo and Cookie Crumble. Each block sets up one moment and prints what happens.
// Run: node docs/audit/probe-physics.ts [block letters]
import { games, type GameId } from '../../src/sim/games.ts'
import { DT } from '../../src/sim/random.ts'
import { release } from '../../src/sim/physics.ts'
import { stepDuel } from '../../src/sim/mini.ts'
import { under } from '../../src/sim/minigames/cookie.ts'

const only = process.argv[2] ?? 'ABCDEFGHIJKLMNO'
const no = { x: 0, y: 0, a: false }, right = { x: 1, y: 0, a: false }, left = { x: -1, y: 0, a: false }
const f1 = (v: number, n = 2) => v.toFixed(n)
const top: Record<string, number> = { sumo: 5.9, cookie: 4.8 }
type S = any
function stage(id: GameId, a: object, b: object, extra: object[] = [{}, {}]): S {
  const s = (games[id] as any).init([0, 1].map(i => ({ id: String(i), lives: 5, speed: 1, power: 1, shield: 0, ...extra[i] })), 3)
  Object.assign(s.ants[0], { x: 0, y: 0, facing: Math.PI / 2 }, a); Object.assign(s.ants[1], { x: 5, y: 0, facing: -Math.PI / 2 }, b)
  return s
}
const step = (id: GameId, s: S, i0: any = no, i1: any = no) => (games[id] as any).step(s, { 0: i0, 1: i1 }, DT)
const block = (l: string, title: string, run: () => void) => { if (only.includes(l)) { console.log(`\n${l}. ${title}`); run() } }
const both: GameId[] = ['sumo', 'cookie']

block('A', 'Start, stop and turn around (bar: 90% of top speed in 0.10 to 0.35 s, stop within one body length; collider 1.3 wide, drawn ant about 2.3 long)', () => {
  for (const id of both) {
    const s = stage(id, { x: -4 }, { x: 0, y: 4 }); let t90 = 0
    for (let i = 1; i <= 40; i++) { step(id, s, right); if (!t90 && s.ants[0].vx >= top[id] * .9) t90 = i }
    const x = s.ants[0].x; let n = 0; while (Math.abs(s.ants[0].vx) > .05 && n < 200) { step(id, s); n++ }
    const stop = s.ants[0].x - x
    for (let i = 0; i < 20; i++) step(id, s, right); let back = 0; while (s.ants[0].vx > -top[id] * .9) { step(id, s, left); back++ }
    console.log(`  ${id}: 90% in ${f1(t90 / 60)} s, stops in ${f1(stop)} units and ${f1(n / 60)} s, full reverse in ${f1(back / 60)} s`); release(s)
  }
  const s = stage('sumo', { x: -4 }, { x: 0, y: 5 }); let max = 0
  step('sumo', s, { ...no, a: true }); const x = s.ants[0].x
  for (let i = 0; i < 60; i++) { step('sumo', s); max = Math.max(max, s.ants[0].vx) }
  console.log(`  sumo dash with the stick let go: peak ${f1(max)} units/s, carries ${f1(s.ants[0].x - x)} units`); release(s)
})

// One ant hits another standing still. Reports the victim's speed right after and how far it slides with no input.
function hit(id: GameId, o: { v?: number; dash?: boolean; off?: number; m0?: number; m1?: number; hold?: boolean }) {
  const s = stage(id, { x: -3, y: o.off ?? 0, mass: o.m0 ?? 1 }, { x: 0, y: 0, mass: o.m1 ?? 1 }), [a, b] = s.ants
  if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6
  let v = 0, va = 0, stun = 0, stunA = 0, peak = [0, 0], at = 0, ang = 0, before = 0, contacts = 0
  for (let i = 0; i < 150; i++) {
    const near = !at, speed = Math.hypot(a.vx, a.vy)
    step(id, s, near ? { ...right, a: !!o.dash && i === 6 } : o.hold ? right : no)
    if (s.effects.some((e: any) => e.kind === 'hit' && e.tick === s.tick)) contacts++
    if (near && contacts) { at = s.tick; before = speed; v = Math.hypot(b.vx, b.vy); va = a.vx; ang = Math.atan2(b.vy, b.vx) * 57.3; stun = b.stun; stunA = a.stun }
    if (b.falling || b.respawn) break
    peak = [b.x, b.y]
  }
  release(s)
  return { before, v, va, ang, stun, stunA, slide: Math.hypot(...(peak as [number, number])), out: b.falling || !!b.respawn, contacts }
}
block('B', 'Weight: the same hit on a heavier ant (mass is never set in the real game, so this only tests the engine code)', () => {
  for (const id of both) for (const [m0, m1] of [[1, 1], [1, 1.5], [1, 2], [2, 1], [3, 1]]) {
    const r = hit(id, { dash: id === 'sumo', m0, m1 }); console.log(`  ${id}: hitter ${m0}, target ${m1}: target leaves at ${f1(r.v)}, slides ${f1(r.slide)}${r.out ? ' and falls off' : ''}, hitter keeps ${f1(r.va)}`)
  }
})
block('C', 'Speed: walking bump against dash', () => {
  for (const [id, dash] of [['sumo', false], ['sumo', true], ['cookie', false]] as [GameId, boolean][]) {
    const r = hit(id, { dash }); console.log(`  ${id} ${dash ? 'dash' : 'walk'}: hits at ${f1(r.before)}, target leaves at ${f1(r.v)}, slides ${f1(r.slide)}, stunned ${r.stun} ticks (${r.stun > 12 ? 'bowled over' : 'stays upright'}), hitter keeps ${f1(r.va)} and is stunned ${r.stunA} ticks`)
  }
})
block('D', 'Glancing: the same hit off center', () => {
  for (const id of both) for (const off of [0, .3, .6, .9, 1.2, 1.35]) {
    const r = hit(id, { dash: id === 'sumo', off }); console.log(`  ${id} offset ${off}: target leaves at ${f1(r.v)} and ${f1(r.ang, 0)} degrees, slides ${f1(r.slide)}`)
  }
})
block('E', 'Head-on: both charge at once', () => {
  for (const [id, a] of [['sumo', true], ['sumo', false], ['cookie', false]] as [GameId, boolean][]) {
    const s = stage(id, { x: -3 }, { x: 3 }), [p, q] = s.ants; let first = 0, line = ''
    if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6
    for (let i = 0; i < 90; i++) { const go = !first; step(id, s, go ? { ...right, a: a && i === 4 } : no, go ? { ...left, a: a && i === 4 } : no)
      if (!first && s.effects.length) { first = s.tick; line = `after the hit ${f1(p.vx)} and ${f1(q.vx)}, stun ${p.stun} and ${q.stun}` } }
    console.log(`  ${id} ${a ? 'dash' : 'walk'} into each other: ${line}; end at x ${f1(p.x)} and ${f1(q.x)}`); release(s)
  }
})
block('F', 'Shoving match: both hold the stick toward each other for 3 seconds, no button', () => {
  for (const id of both) for (const who of ['both push', 'one pushes, one stands']) {
    const s = stage(id, { x: -1.5 }, { x: 1.5 }), [p, q] = s.ants; if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6
    let contacts = 0, flips = 0, last = 0, stunned = 0, track: string[] = [], gap: number[] = []
    for (let i = 0; i < 180; i++) {
      step(id, s, right, who === 'both push' ? left : no)
      if (s.effects.some((e: any) => e.kind === 'hit' && e.tick === s.tick)) contacts++
      const d = Math.sign(Math.round(p.vx * 2)); if (d && last && d !== last) flips++; if (d) last = d
      if (p.stun) stunned++; gap.push(q.x - p.x)
      if (i % 6 === 0 && i < 96) track.push(f1(p.x))
      if (p.falling || q.falling) break
    }
    console.log(`  ${id}, ${who}: ${contacts} separate knocks, pusher changed direction ${flips} times, stunned ${Math.round(stunned / gap.length * 100)}% of the time, ends at ${f1(p.x)} and ${f1(q.x)}\n    pusher x every 0.1 s: ${track.join(' ')}`); release(s)
  }
})
block('G', 'Sumo rim: walk off, then turn back after n ticks past the edge', () => {
  for (const n of [1, 2, 3, 4, 6, 9, 12, 18]) {
    const s = stage('sumo', { x: 5 }, { x: -3 }), p = s.ants[0]; let past = 0, far = 0, inside = 0, deep = 0
    for (let i = 0; i < 200; i++) { step('sumo', s, past < n ? right : left); if (p.x > s.radius) past++; if (!p.falling && p.lives === 5) far = Math.max(far, p.x - s.radius); if (p.falling && p.x < s.radius && p.height < 0 && p.height > -1.4) { inside++; deep = Math.max(deep, s.radius - p.x) } if (p.lives < 5 || (!p.falling && past && p.x < s.radius - .5)) break }
    console.log(`  turns back at ${n} ticks: ${p.lives < 5 ? 'falls' : 'makes it back'}, stood up to ${f1(far)} units past the edge${inside ? `, then sinks through the solid cap for ${inside} ticks, up to ${f1(deep)} units in from the edge` : ''}`); release(s)
  }
  const s = stage('sumo', { x: 6 }, { x: -3 }), p = s.ants[0]; const log: string[] = []; let off = 0, fell = 0
  for (let i = 0; i < 200 && p.lives === 5; i++) { step('sumo', s, right); if (!off && p.x > s.radius) off = s.tick; if (!fell && p.falling) fell = s.tick; if (off && (s.tick - off) % 6 === 0) log.push(`${f1(p.x - s.radius)}/${f1(p.height)}`) }
  console.log(`  walks straight off: stands on air ${f1((fell - off) / 60)} s, then falls ${f1((s.tick - fell) / 60)} s. Past edge/height every 0.1 s: ${log.join('  ')}`); release(s)
})
block('H', 'Cookie: hop at the edge of a gap', () => {
  const gapStage = () => { const s = stage('cookie', { x: -3, y: 0 }, { x: 0, y: 5 }); for (const t of s.tiles) if (t.layer === 0 && Math.abs(t.x) < 1.2 && Math.abs(t.y) < 2) t.breaks = -1; else if (t.layer === 0) t.breaks = 1e6; return s }
  for (const late of [-6, -3, 0, 2, 4, 6, 8, 9, 10]) {
    const s = gapStage(), p = s.ants[0]; let n = -100, hopped = false, x0 = 0, x1 = 0
    // Find the tick the ant runs out of floor by dry running, then press that many ticks later.
    const dry = gapStage(); let edge = 0; for (let i = 0; i < 200 && !edge; i++) { step('cookie', dry, right); if (!under(dry, dry.ants[0].x, dry.ants[0].y, 0)) edge = i } release(dry)
    for (let i = 0; i < 140; i++) { step('cookie', s, { ...right, a: i === edge + 1 + late }); if (p.hop && !hopped) { hopped = true; x0 = p.x } if (hopped && !x1 && !p.hop) x1 = p.x; if (p.x > 3.5) break }
    console.log(`  press ${late} ticks after the floor ends: ${hopped ? 'hops' : 'no hop'}, ${p.layer ? 'falls to the lower cookie' : 'lands on top'}${x1 ? `, hop covers ${f1(x1 - x0)} units` : ''}`); release(s)
  }
  for (const early of [2, 4, 6, 7, 8, 12]) {
    const s = stage('cookie', {}, { x: 0, y: 5 }), p = s.ants[0]; for (const t of s.tiles) t.breaks = 1e6
    step('cookie', s, { ...no, a: true }); let ready = 0; while (p.cooldown > early) step('cookie', s)
    step('cookie', s, { ...no, a: true }); let again = p.hop > 20 ? 1 : 0; for (let i = 0; i < 30 && !again; i++) { step('cookie', s); if (p.hop > 20) again = 1 } ready = again
    console.log(`  second press ${early} ticks before the hop is ready: ${ready ? 'happens' : 'ignored'}`); release(s)
  }
})
block('I', 'Cookie: landing on a rival', () => {
  for (const off of [0, .1, .3, .6, .9]) {
    const s = stage('cookie', { x: -off, height: .9 + .5, vh: -4 }, { x: 0 }), [p, q] = s.ants; for (const t of s.tiles) t.breaks = 1e6
    let peak = 0, low = 0, bounces = 0, prev = p.vh, sink = 0, apart = 0, layer = 0
    for (let i = 0; i < 150; i++) { step('cookie', s); if (p.vh > 1 && prev <= 0) bounces++; prev = p.vh; if (bounces) peak = Math.max(peak, p.height); low = Math.min(low, q.height); sink = Math.min(sink, p.height); if (!apart && i > 3 && p.height < .05 && q.height < .05) apart = i; layer = Math.max(p.layer, q.layer) }
    console.log(`  ${off} off center: ${bounces ? `bounces ${bounces} times, up to ${f1(peak)}` : 'no bounce'}, lower one ${low < -.02 ? `pushed down ${f1(-low)}` : 'not pushed'}, ${apart ? `both on the floor after ${f1(apart / 60)} s` : `never comes back to the floor, still ${f1(p.height)} up after 2.5 s`} at x ${f1(p.x)} and ${f1(q.x)}, layers ${p.layer} ${q.layer}`); release(s)
  }
  const s = stage('cookie', { x: 0, y: 0 }, { x: 0, layer: 1, height: -2 }), [p, q] = s.ants; for (const t of s.tiles) t.breaks = t.layer ? 1e6 : (Math.hypot(t.x, t.y) < 1 ? -1 : 1e6)
  const log: string[] = []; for (let i = 0; i < 80; i++) { step('cookie', s); if (i % 5 === 0) log.push(`${f1(p.height)}`) }
  console.log(`  dropping through a hole onto a rival below: height every 5 ticks ${log.join(' ')}; end x ${f1(p.x)} and ${f1(q.x)}, falling ${p.falling} ${q.falling}, layers ${p.layer} ${q.layer}`); release(s)
})
block('J', 'Overlap when the untouchable time runs out after coming back', () => {
  for (const id of both) for (const d of [0, .05, .3, .8]) {
    const s = stage(id, { x: 0, safe: 3, height: 0 }, { x: d }), [p, q] = s.ants; if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6
    let maxv = 0, jump = 0, px = p.x, h = 0; const log: string[] = []
    for (let i = 0; i < 60; i++) { step(id, s); const v = Math.max(Math.hypot(p.vx, p.vy), Math.hypot(q.vx, q.vy)); maxv = Math.max(maxv, v); jump = Math.max(jump, Math.abs(p.x - px)); px = p.x; h = Math.max(h, p.height, q.height); if (i < 24 && i % 3 === 0) log.push(f1(Math.hypot(q.x - p.x, q.y - p.y))) }
    console.log(`  ${id}, ${d} apart: gap every 3 ticks ${log.join(' ')}, biggest step ${f1(jump)}, top speed ${f1(maxv)}, highest ${f1(h)}`); release(s)
  }
})
block('K', 'Standing still for 5 seconds', () => {
  for (const id of both) { const s = stage(id, {}, { x: 4 }), p = s.ants[0]; if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6; let lo = 9, hi = -9
    for (let i = 0; i < 300; i++) { step(id, s); if (i > 10) { lo = Math.min(lo, p.height); hi = Math.max(hi, p.height) } }
    console.log(`  ${id}: height stays between ${f1(lo, 4)} and ${f1(hi, 4)}, drifts ${f1(Math.hypot(p.x, p.y), 4)}`); release(s) }
})
block('L', 'Time until control is back: hit, then hold the stick against the slide until moving 90% of top speed the other way', () => {
  for (const [id, name, a, b] of [['sumo', 'dash into a standing ant', { x: -3 }, { x: 0 }], ['sumo', 'dash into an ant walking at you', { x: -3 }, { x: 2 }], ['cookie', 'walk into a standing ant', { x: -3 }, { x: 0 }], ['cookie', 'walk into each other', { x: -3 }, { x: 2 }]] as any[]) {
    const s = stage(id, a, b), q = s.ants[1]; if (id === 'cookie') for (const t of s.tiles) t.breaks = 1e6; s.radius = 40
    let at = 0, stun = 0, free = 0, turn = 0, full = 0, x = 0, far = 0
    for (let i = 0; i < 200 && !full; i++) { games[id as GameId].step === undefined; s.tick = Math.min(s.tick, 100)
      step(id, s, at ? no : { ...right, a: id === 'sumo' && i === 6 }, at || b.x === 2 ? left : no)
      if (!at && s.effects.some((e: any) => e.kind === 'hit')) { at = i; stun = q.stun; x = q.x } else if (at) { far = Math.max(far, q.x - x); if (!free && !q.stun) free = i - at; if (!turn && q.vx < 0) turn = i - at; if (q.vx < -.9 * top[id]) full = i - at } }
    console.log(`  ${id}, ${name}: stunned ${stun} ticks, grip back ${f1(free / 60)} s, stops sliding ${f1(turn / 60)} s, full speed back ${f1(full / 60)} s, thrown ${f1(far)} units`); release(s)
  }
})
block('M', 'Bowled over and falling: the roll angle the client draws each tick (same formula as src/client/arena.ts)', () => {
  const roll = (p: any) => p.falling ? p.height * 2 : p.stun > 12 ? p.stun * .13 : 0
  const s = stage('sumo', { x: -3 }, { x: 2.5 }), q = s.ants[1]; const log: string[] = []; let at = 0
  for (let i = 0; i < 60; i++) { step('sumo', s, { ...right, a: i === 6 }, at ? no : { ...left, a: i === 6 }); if (q.stun) { at ||= i; log.push(f1(roll(q), 1)) } else if (at) { log.push(f1(roll(q), 1)); break } }
  console.log(`  dash against dash, roll in radians per tick: ${log.join(' ')}`); release(s)
  const c = stage('cookie', { layer: 1, height: -2 }, { x: 0, y: 5 }), p = c.ants[0]; for (const t of c.tiles) if (t.layer && Math.hypot(t.x, t.y) < 1) t.breaks = -1
  const r: string[] = []; for (let i = 0; i < 40 && p.lives === 5; i++) { step('cookie', c); r.push(f1(roll(p), 1)) }
  console.log(`  falling through the lower cookie, roll per tick: ${r.join(' ')}`); release(c)
})
block('N', 'Standing still from the start: when is the first life lost?', () => {
  const s = stage('cookie', {}, {}); let t = 0; while (s.ants[0].lives === 5) { step('cookie', s); t++ } console.log(`  cookie, nobody touches the keys: first life lost at ${f1(t / 60)} s, both ants ${s.ants.map((p: any) => p.lives).join(' and ')} lives`); release(s)
})
block('O', 'How often each problem shows up in 200 duels between equal bots', () => {
  for (const id of both) {
    const g = games[id] as any, n = 200; let ticks = 0, air = 0, airFar = 0, falls = 0, through = 0, head = 0, heads = 0, hidden = 0, below = 0, bowled = 0, both0 = 0, soon = 0
    for (let i = 0; i < n; i++) {
      const s = g.init([0, 1].map(k => ({ id: String(k), lives: 5, speed: 1, power: 1, shield: 0, defender: k === i % 2 })), 100 + i * 7919), was = [false, false], on = [0, 0], down = [false, false], sunk = [false, false], lost = [-99, -99]
      while (!g.over(s)) {
        const lives = s.ants.map((p: any) => p.lives); stepDuel(g, s, {}); ticks++; let hid = false
        s.ants.forEach((p: any, k: number) => {
          if (p.lives < lives[k]) { falls++; if (sunk[k]) through++; sunk[k] = false; if (s.tick - lost[1 - k] < 30) both0++; lost[k] = s.tick }
          if (!p.lives || p.respawn) { was[k] = false; return }
          if (id === 'sumo') { const past = Math.hypot(p.x, p.y) - s.radius; if (past > 0 && !p.falling) { air++; airFar = Math.max(airFar, past) } if (p.falling && past < -.2 && p.height < -.1 && p.height > -1.4) sunk[k] = true }
          else if (!p.falling && !under(s, p.x, p.y, p.layer) && p.edge) air++
          if (p.stun > 12 && !down[k]) bowled++; down[k] = p.stun > 12
          const q = s.ants[1 - k]; if (id === 'cookie' && !p.hop && !p.drop && !p.safe && !p.falling && p.height + 2 * p.layer > .25 && Math.hypot(p.x - q.x, p.y - q.y) < .9 && q.layer === p.layer) { head++; if (++on[k] === 12) heads++ } else on[k] = 0
          if (p.layer === 1) { below++
            // Trace from the ant's back to the camera (28 units out, same spot as src/client/arena.ts) and see if a top tile is in the way.
            const eye = [0, 28 * .83, 28 * .56], y = p.height + .5, t = (-.2 - y) / (eye[1] - y); if (under(s, p.x + (eye[0] - p.x) * t, p.y + (eye[2] - p.y) * t, 0)) { hid = true } }
        }); if (hid) hidden++
      }
    }
    const per = (v: number) => f1(v / n)
    console.log(id === 'sumo'
      ? `  sumo: ants walk on air ${per(air / 60)} s per duel, up to ${f1(airFar)} units past the edge; ${falls} falls, ${through} (${Math.round(100 * through / falls)}%) sink through the solid cap; ${per(bowled)} ants bowled over per duel, each snapping upside down and back; both ants fall within half a second in ${Math.round(200 * both0 / falls)}% of falls`
      : `  cookie: someone is hidden under the top cookie ${Math.round(100 * hidden / ticks)}% of the time (ants spend ${Math.round(50 * below / ticks)}% of their time down there); ants stand on a rival's head ${per(head / 60)} s per duel, for 0.2 s or more ${per(heads)} times; ${per(bowled)} bowled over; stands on nothing after a tile falls ${per(air / 60)} s per duel`)
  }
})
