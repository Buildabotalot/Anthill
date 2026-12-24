// Schedule tile collapses, track safe ground and steer Cookie Crumble bots.
import { physics, type Course } from '../physics.ts'
import { pick } from '../random.ts'
import { alive, arena, idle, noise, result, startTick, stick,
  type Arena, type MiniGame, type Tile } from '../mini.ts'

export const HEX = 0.86
const N = 5
const crackTicks = 20
// First break at 3.5 seconds. Then shed the outer rings.
const opening = 210 - crackTicks
const rings: number[][] = Array.from({length:N+1},()=>[])
const width = Math.sqrt(3) * HEX
const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]
const key = (q: number, r: number) => (q+N)*(2*N+1) + r+N
const lookup = new Map<number, number>()
const pattern: Tile[] = []
for (let q=-N; q<=N; q++) for (let r=-N; r<=N; r++) {
  if (Math.abs(q+r)>N) continue
  lookup.set(key(q,r), pattern.length)
  rings[Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r))].push(pattern.length)
  pattern.push({x:width*(q+r/2), y:1.5*HEX*r, layer:0, breaks:0})
}
export const perLayer = pattern.length
function index(q: number, r: number) {
  if (Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r)) > N) return -1
  return lookup.get(key(q,r)) ?? -1
}
// Round axial coordinates in cube space so shared hex edges line up exactly.
function cell(x: number, y: number) {
  const r = y / (1.5*HEX), q = x / width - r/2
  let a = Math.round(q), b = Math.round(r)
  const c = Math.round(-q-r)
  const da = Math.abs(a-q), db = Math.abs(b-r), dc = Math.abs(c+q+r)
  if (da > db && da > dc) a = -b-c
  else if (db > dc) b = -a-c
  return { q:a, r:b }
}
export function under(s: Arena, x: number, y: number, layer: number) {
  const {q,r} = cell(x,y)
  const i = index(q,r)
  if (i < 0 || layer!==0) return
  const tile = s.tiles[i]
  if (!tile.breaks || tile.breaks > s.tick) return tile
}
const course:Course={speed:4.8,button:'lunge',dashSpeed:8.5,bounce:.83,minImpact:.6,edgeTicks:9,levels:[0],outBelow:3.45,
  solid:(s,x,y,layer)=>!!under(s,x,y,layer)
}
export const cookie: MiniGame<Arena> = {
  id: 'cookie', name: 'Cookie Crumble', category: 'survive', seconds: 30,
  howTo: 'Lunge into rivals and dodge the cracks!',
  init(fighters, seed) {
    const s = arena(fighters, seed, 8.4)
    // Extra inertia on the cookie keeps the defender planted during a lunge.
    for(const p of s.ants)if(p.defender)p.mass=(p.mass??1)*1.17
    s.tiles = pattern.map(t => ({...t}))
    return s
  },
  step(s, inputs) {
    startTick(s)
    for (const t of s.tiles) if (t.breaks === s.tick)
      s.effects.push({ kind:'crumb', x:t.x, y:t.y, tick:s.tick, layer:t.layer })
    for (const p of s.ants) {
      if (!p.lives) continue
      if (p.respawn) {
        if (--p.respawn) continue
        const fresh = s.tiles.filter(t => !t.breaks)
        // When the cookie runs out, drop back in on a crumb and its neighbors.
        // Keep these landings inside the final ring so players can still lunge.
        if (!fresh.length) {
          const free=rings[1].map(i=>s.tiles[i]).filter(t=>t.breaks<=s.tick)
          if(!free.length){p.respawn=1;continue}
          const near=free.filter(t=>s.ants.some(a=>a!==p && alive(a)&&Math.hypot(a.x-t.x,a.y-t.y)<2))
          const crumb=pick(s,near.length?near:free)
          for(const t of free)if(Math.hypot(t.x-crumb.x,t.y-crumb.y)<width+.01){
            t.breaks=0
            t.restored=s.tick
          }
          fresh.push(crumb)
        }
        const nearby = fresh.filter(t=>s.ants.some(a=>a!==p && alive(a) && !a.falling &&
          a.layer===t.layer && Math.abs(Math.hypot(a.x-t.x,a.y-t.y)-2.8)<1))
        const outmatched = s.ants.some(a=>a.lives>p.lives+1)
        const t = pick(s,nearby.length&&!outmatched?nearby:fresh)
        p.x = t.x; p.y = t.y; p.layer = t.layer;p.height=.5;p.safe=12
      }
    }
    physics(s,inputs,course)
    if(s.tick<opening)return
    const ring=N-(s.tick-240)/300
    if(ring>0&&rings[ring]){
      for(const i of rings[ring])s.tiles[i].breaks ||= s.tick+crackTicks
    }
    for(const p of s.ants) {
      if(!alive(p)||p.falling||p.hop||p.drop||p.height>.08)continue
      const tile=under(s,p.x,p.y,p.layer)
      if(tile&&!tile.breaks)tile.breaks=s.tick+crackTicks
    }
  },
  over(s) {
    if(s.ants.filter(p=>p.lives>0).length<=1)return true
    if(s.tick<1800)return false
    // Tied leaders get up to five seconds of sudden death on the remaining tiles.
    const lead=Math.max(...s.ants.map(p=>p.lives))
    return s.tick>=2100||s.ants.filter(p=>p.lives===lead).length===1
  }, result,
  bot(s,id) {
    const p = s.ants.find(a => a.id === id)!
    if (!alive(p)) return idle
    const {q,r} = cell(p.x,p.y)
    let best = -Infinity, x = -p.x, y = -p.y, jump = false
    const rival=s.ants.find(a=>a!==p&&alive(a)&&a.layer===p.layer)
    const deficit=Math.max(...s.ants.map(other=>other.lives))-p.lives
    const behind=deficit>0
    const distance=rival?Math.hypot(p.x-rival.x,p.y-rival.y):Infinity
    const closing=rival&&((p.x-rival.x)*rival.vx+(p.y-rival.y)*rival.vy)>distance*2
    const patient=rival&&Math.hypot(rival.vx,rival.vy)<2.4
    const conserve=rival&&p.lives===rival.lives&&(distance>3.3||!closing&&noise(s,p,65,19)<.72)
    if(s.tick>=opening&&(behind||conserve||!rival||patient)){
      // Save fresh hexes and keep an escape route while chasing the lead.
      const here=under(s,p.x,p.y,0)
      if(here&&(!here.breaks||here.breaks-s.tick>(deficit>=2?18:16)))
        return stick((here.x-p.x)*4,(here.y-p.y)*4)
      for(const [u,v] of offsets){
        const t=s.tiles[index(q+u,r+v)]
        if(!t||t.breaks)continue
        let exits=0
        for(const [a,b] of offsets){
          const next=s.tiles[index(q+u+a,r+v+b)]
          if(next&&!next.breaks)exits++
        }
        const room=rival?Math.min(3,Math.hypot(t.x-rival.x,t.y-rival.y)):0
        const score=exits+room*.56
        if(score>best){best=score;x=t.x-p.x;y=t.y-p.y}
      }
      if(best>-Infinity)return stick(x,y)
      let nearest=Infinity
      for(const t of s.tiles){
        if(t.breaks)continue
        const d=Math.hypot(t.x-p.x,t.y-p.y)
        if(d<nearest){nearest=d;x=t.x-p.x;y=t.y-p.y}
      }
      // Only take a blind leap as a last chance while hanging over a gap.
      const leap=nearest<3.5||nearest===Infinity&&p.edge>4
      return stick(x,y,leap&&!p.cooldown)
    }
    if(rival&&!rival.falling){
      const dx=rival.x-p.x,dy=rival.y-p.y,d=Math.hypot(dx,dy)
      if(s.tick<opening||d<3.1 && noise(s,p,57,18)<.97){
        const sweep=s.tick<opening?(noise(s,p,38,67)-.5)*.32:0
        const aim=.14
        return stick(dx+rival.vx*aim+dy*sweep,dy+rival.vy*aim-dx*sweep,!p.cooldown&&d<3&&d>1.4&&s.tick>160)
      }
    }
    // With room to take risks, intercept the rival.
    const pursuit=rival&&noise(s,p,130,13)<.81?rival:null
    const turn = Math.floor(noise(s,p,35)*6)
    for (let j=0; j<6; j++) {
      const [u,v] = offsets[(turn+j)%6]
      for (let k=1; k<=2; k++) {
        const i = index(q+u*k,r+v*k)
        if (i < 0 || (k === 2 && p.cooldown)) continue
        const t = s.tiles[i]
        if (t.breaks) continue
        const dx = t.x-p.x, dy = t.y-p.y
        const chase=pursuit?Math.hypot(pursuit.x-t.x,pursuit.y-t.y):0
        const score = (dx*p.vx+dy*p.vy)*0.075 - j*0.25 - k*2.4 - chase*1.32
        if (score > best) { best = score; x=dx; y=dy; jump=k===2 }
      }
    }
    if (noise(s,p,65,123) < .23) return stick(p.vx,p.vy)
    return stick(x,y,jump||(!p.cooldown&&best===-Infinity))
  }
}
