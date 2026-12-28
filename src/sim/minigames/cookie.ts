import { lifeClock } from './clinch.ts'
// Rounds on a fresh cookie: the last ant standing keeps its lives, everyone else loses one. Plus tile collapses and bots.
import { atan2 } from '../trig.ts'
import { physics, type Course } from '../physics.ts'
import { HZ } from '../random.ts'
import { alive, arena, idle, noise, result, startTick, stick,
  type Arena, type MiniGame, type Tile } from '../mini.ts'

import { HEX } from './fracture.ts'
export { HEX }
const N = 5
const crackTicks = 20
// The first cookie holds for 3.5 seconds, then sheds its outer rings. Later ones go sooner and faster.
const opening = (n:number) => Math.max(48,190-70*(n-1))
const pace = (n:number) => Math.max(60,300-80*(n-1))
// How long the last ant standing gets to enjoy it before the next cookie.
const restTicks = (n:number) => n===1 ? 75 : 42
// No match lasts past this. Then the most lives wins.
const limit = 60*HZ
const rings: number[][] = Array.from({length:N+1},()=>[])
const width = Math.sqrt(3) * HEX
const offsets = [[1,0],[-1,0],[0,1],[0,-1],[1,-1],[-1,1]]
const key = (q: number, r: number) => (q+N)*(2*N+1) + r+N
const lookup = new Map<number, number>()
export const pattern: Tile[] = []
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
// A new cookie. Everyone with lives left goes back to where they started, facing the middle.
function serve(s:Arena){
  s.round={n:s.round!.n+1,began:s.tick,rest:0,winner:''}
  s.chunks=[]
  for(const t of s.tiles){t.breaks=0;t.restored=s.tick}
  for(const p of s.ants){
    delete p.landed
    if(!p.lives)continue
    const [x,y]=p.start
    Object.assign(p,{x,y,facing:atan2(-x,-y),vx:0,vy:0,vh:0,height:.5,respawn:0,safe:12,layer:0,
      falling:false,edge:0,buffer:0,cooldown:0,dash:0,hop:0,drop:0,stun:0,roll:0,twist:0,compression:0,tilt:null,spin:null})
  }
}
export const cookie: MiniGame<Arena> = {
  id: 'cookie', name: 'Cookie Crumble', category: 'survive', seconds: 30, overtime: limit/HZ-30,
  delayedControls:true,
  howTo: 'The floor cracks underfoot. Lunge to solid cookie and be last standing.',
  init(fighters, seed) {
    const s = arena(fighters, seed, 8.4)
    // Extra inertia on the cookie keeps the defender planted during a lunge.
    for(const p of s.ants)if(p.defender)p.mass=(p.mass??1)*1.09
    s.tiles = pattern.map(t => ({...t}))
    s.round = {n:1,began:0,rest:0,winner:''}
    return s
  },
  step(s, inputs) {
    startTick(s)
    for (const t of s.tiles) if (t.breaks === s.tick)
      s.effects.push({ kind:'crumb', x:t.x, y:t.y, tick:s.tick, layer:t.layer })
    const round=s.round!
    if(round.rest){
      if(!--round.rest)serve(s)
      else{
        // The winner takes a breath. If it slips now, it only waits for the next cookie.
        physics(s,{},course)
        return
      }
    }
    const last=s.ants.filter(alive)
    physics(s,inputs,course)
    let standing=s.ants.filter(alive)
    if(standing.length<2){
      if(!standing.length){
        // The last ants fell together. The tie goes to the defender, or costs nobody a life.
        const kept=last.filter(p=>p.defender)
        standing=kept.length?kept:last
        for(const p of standing){p.lives++;p.deadAt=0}
      }
      Object.assign(round,{rest:restTicks(round.n),winner:standing.length===1?standing[0].id:''})
      for(const t of s.tiles)if(t.breaks>s.tick)t.breaks=0
      return
    }
    const time=s.tick-round.began-opening(round.n)
    if(time<0)return
    const ring=N-(time-50)/pace(round.n)
    if(ring>0&&rings[ring]){
      for(const i of rings[ring])s.tiles[i].breaks ||= s.tick+crackTicks
    }
    for(const p of s.ants) {
      if(!alive(p)||p.falling||p.hop||p.drop||p.height>.08)continue
      const tile=under(s,p.x,p.y,p.layer)
      if(tile&&!tile.breaks)tile.breaks=s.tick+crackTicks
    }
  },
  over: s => s.ants.filter(p=>p.lives>0).length<=1||lifeClock(s,s.short?45*60:limit,42),
  result,
  bot(s,id) {
    const p = s.ants.find(a => a.id === id)!
    if (!alive(p)||s.round!.rest) return idle
    const time=s.tick-s.round!.began,safe=opening(s.round!.n)
    // Commit to a line for a few strides. Sometimes notice a turn too late
    // and carry on over a gap instead of instantly picking a new exit.
    const fast=safe<90
    const late=noise(s,p,32,41)<(p.id==='wild' ? .6 : fast ? .24 : .18)
    if(late&&Math.hypot(p.vx,p.vy)>1)return stick(p.vx,p.vy)
    // Look a stride ahead, so steering starts before the next tile cracks.
    const {q,r} = cell(p.x+p.vx*.21,p.y+p.vy*.21)
    let best = -Infinity, x = -p.x, y = -p.y, jump = false
    const rival=s.ants.find(a=>a!==p&&alive(a)&&a.layer===p.layer)
    const distance=rival?Math.hypot(p.x-rival.x,p.y-rival.y):Infinity
    const closing=rival&&((p.x-rival.x)*rival.vx+(p.y-rival.y)*rival.vy)>distance*2
    const patient=rival&&Math.hypot(rival.vx,rival.vy)<2.4
    // Hold the center while a distant rival camps near the rim.
    if(time>30&&time<safe&&(patient||distance>4.5)&&distance>2.6)return stick(-p.x,-p.y)
    // On the faster cookies take more chances on a shove. Outnumbered
    // ants favor escaping to an open tile over trading hits.
    const caution=(fast ? .56 : .78)+.1*Math.max(0,(rival?.initial??0)-p.initial)
    const conserve=rival&&(distance>3.3||!closing&&noise(s,p,65,19)<caution)
    if(time>=safe&&(conserve||!rival||patient)){
      // Save fresh hexes and keep an escape route.
      for(const [u,v] of offsets){
        const t=s.tiles[index(q+u,r+v)]
        if(!t||t.breaks)continue
        let exits=0
        for(const [a,b] of offsets){
          const next=s.tiles[index(q+u+a,r+v+b)]
          if(next&&!next.breaks)exits++
        }
        const room=rival?Math.min(3,Math.hypot(t.x-rival.x,t.y-rival.y)):0
        // Favor an open run ahead over doubling back to the safest tile.
        const score=exits+room*.56+((u+v*.5)*p.vx+v*.866*p.vy)*.45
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
      if(time<safe||d<3.1 && noise(s,p,57,18)<.97){
        // Aiming ahead is an estimate, particularly on a crossing lunge.
        const sweep=(noise(s,p,38,67)-.5)*.85
        const aim=noise(s,p,38,17)*.2
        return stick(dx+rival.vx*aim+dy*sweep,dy+rival.vy*aim-dx*sweep,!p.cooldown&&d<3&&d>1.4&&time>safe-30)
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
