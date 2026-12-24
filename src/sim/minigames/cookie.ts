import { physics, type Course } from '../physics.ts'
import { pick } from '../random.ts'
import { alive, arena, idle, loseLife, noise, result, startTick, stick,
  type Arena, type MiniGame, type Tile } from '../mini.ts'

export const HEX = 0.86
export const HOP = 25
const N = 5
const width = Math.sqrt(3) * HEX
const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]
const key = (q: number, r: number) => (q+N)*(2*N+1) + r+N
const lookup = new Map<number, number>()
const pattern: Tile[] = []
for (let q=-N; q<=N; q++) for (let r=-N; r<=N; r++) {
  if (Math.abs(q+r)>N) continue
  lookup.set(key(q,r), pattern.length)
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
  if (i < 0) return
  const tile = s.tiles[i + layer*perLayer]
  if (!tile.breaks || tile.breaks > s.tick) return tile
}
const course:Course={speed:4.8,button:'hop',bounce:.83,minImpact:.6,edgeTicks:9,levels:[0,-2],outBelow:3.45,
  solid:(s,x,y,layer)=>!!under(s,x,y,layer)
}
export const cookie: MiniGame<Arena> = {
  id: 'cookie', name: 'Cookie Crumble', category: 'survive', seconds: 30,
  howTo: 'Run before the cookie cracks. Hop over gaps to stay on top!',
  init(fighters, seed) {
    const s = arena(fighters, seed, 8.4)
    s.tiles = [0,1].flatMap(layer => pattern.map(t => ({...t,layer})))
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
        if (!fresh.length) { loseLife(s,p); continue }
        const t = pick(s,fresh)
        p.x = t.x; p.y = t.y; p.layer = t.layer;p.height=-2*p.layer+.5;p.safe=12
      }
    }
    physics(s,inputs,course)
    for(const p of s.ants) {
      if(!alive(p)||p.falling||p.hop||p.drop||p.height> -2*p.layer+.08)continue
      const tile=under(s,p.x,p.y,p.layer)
      if(tile&&!tile.breaks)tile.breaks=s.tick+36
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
    // Behind on lives, conserve the remaining hexes and seek connected landing sites.
    const deficit=Math.max(...s.ants.map(other=>other.lives))-p.lives
    const behind=deficit>0
    const pursuit=rival&&noise(s,p,130,13)<(behind?.35:.81)?rival:null
    const turn = Math.floor(noise(s,p,35)*6)
    for (let j=0; j<6; j++) {
      const [u,v] = offsets[(turn+j)%6]
      for (let k=1; k<=2; k++) {
        const i = index(q+u*k,r+v*k)
        if (i < 0 || (k === 2 && p.cooldown)) continue
        const t = s.tiles[i + p.layer*perLayer]
        if (t.breaks) continue
        const dx = t.x-p.x, dy = t.y-p.y
        const chase=pursuit?Math.hypot(pursuit.x-t.x,pursuit.y-t.y):0
        let exits=0
        if(behind)for(const [a,b] of offsets){
          const n=index(q+u*k+a,r+v*k+b)
          if(n>=0&&!s.tiles[n+p.layer*perLayer].breaks)exits++
        }
        const score = exits*.48 + (dx*p.vx+dy*p.vy)*0.075 - j*0.25 - k*2.4 - chase*1.32
        if (score > best) { best = score; x=dx; y=dy; jump=k===2 }
      }
    }
    if (noise(s,p,65,123) < (behind?.055:.21)) return stick(p.vx,p.vy)
    const conserve=deficit>=2 && !p.cooldown && !p.hop && !!under(s,p.x,p.y,p.layer)
    return stick(x,y,conserve || jump || (!p.cooldown && (best === -Infinity || behind && p.edge>0)))
  }
}
