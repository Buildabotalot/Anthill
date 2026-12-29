// Mini game contract, serializable arena state and common duel rules.
import { sin, cos } from './trig.ts'
import type {Rock} from './minigames/rock.ts'
import type {Chunk} from './minigames/fracture.ts'
import { boostTicks } from './content.ts'
import { release } from './physics.ts'
import { DT, HZ, random, type Stream } from './random.ts'

export type Category = 'survive' | 'shoot' | 'race' | 'grab' | 'outsmart'
export interface Fighter {
  id: string
  honey?: number
  lives: number
  speed: number
  power: number
  shield: number
  item?: string
  perk?: string
  defender?: boolean
  easy?: boolean
  troops?: number
  gear?: string
  mass?: number
  boostSpeed?: number
  boostPower?: number
  boostSize?: number
}
export interface Input { x: number; y: number; a: boolean }
export interface Result { ranking: string[]; health: Record<string, number> }
export interface MiniGame<S> {
  id: string; name: string; category: Category; seconds: number; howTo: string
  overtime?: number // Maximum extra seconds after the displayed clock expires.
  turnBased?: boolean
  delayedControls?: boolean
  slip?: number // how late an Easy bot can be, in ticks
  init(fighters: Fighter[], seed: number): S
  step(state: S, inputs: Record<string, Input>, dt: number): void
  over(state: S): boolean
  result(state: S): Result
  bot(state: S, id: string): Input
}

function defenderFirst(a:Fighter,b:Fighter){
  return Number(!!b.defender)-Number(!!a.defender)
}
// The map lists the attacker first. Rotate simultaneous games independently
// of the spawn angle so a seat advantage cannot stack with the defender bonus.
export function initDuel<S>(game:MiniGame<S>,fighters:Fighter[],seed:number):S{
  if(game.turnBased)return game.init([...fighters].sort(defenderFirst),seed)
  const first=Math.floor(random({seed:~seed})*fighters.length)
  return game.init(fighters.slice(first).concat(fighters.slice(0,first)),seed)
}

export type Vector={x:number;y:number;z:number}
export type Rotation=Vector & {w:number}
export interface Ant extends Fighter {
  x: number; y: number; vx: number; vy: number; facing: number
  precision?: number; exactBeats?: number
  headStart?: number // Before a game converts the army advantage into fewer lives.
  initial: number; deadAt: number; respawn: number; safe: number
  pressed: boolean; cooldown: number; dash: number; layer: number; hop: number
  height:number; vh:number; falling:boolean; edge:number; buffer:number
  drop: number; stun: number; brain: number
  start: [number,number]
  // World-space tilt is independent of the walking direction. Angular velocity is in rad/s.
  twist?:number; compression?:number
  offAt?:number; landed?: Rotation; tilt: Rotation|null; spin: Vector|null; roll:number
}
export interface Tile { x: number; y: number; layer: number; breaks: number; restored?: number }
interface Effect { x:number; y:number; tick:number; layer:number }
export interface Hit extends Effect {
  kind:'hit'; id:string; height:number; dx:number; dz:number; strength:number
}
export interface Arena extends Stream {
  tick: number
  short?: boolean
  delay?: Record<string,number> // Measured by the room, in ticks.
  hands?: Record<string,{want:boolean;down:boolean;due:number[]}>
  pending?: Record<string,Input[]>
  ants: Ant[]
  // Score games use lives for their starting advantage, then rank by score.
  scores?: Record<string, number>
  timingWinner?: string
  lastRoundWinner?: string // Sap Trails uses the last won round when lives tie.
  clinched?: boolean // nobody could catch up, so the fight stopped with tries left
  radius: number
  // Games played in rounds: which one, the tick it began, and the ticks left before the next one.
  round?: { n: number; began: number; rest: number; winner: string; ready?: number }
  tiles: Tile[]
  chunks?: Chunk[]
  rock?: Rock
  effects: (Hit | Effect & {kind:'pop';height:number} | Effect & {kind:'fall'|'crumb'})[]
}
export const idle = { x: 0, y: 0, a: false }
export function stick(x: number, y: number, a = false): Input {
  const len = Math.max(1, Math.sqrt(x*x + y*y))
  return { x: x / len, y: y / len, a }
}
// Limit the catch-up allowance to the original four-life spread.
export function deficit(s:Arena,p:Ant){
  let gap=0
  for(const other of s.ants)gap=Math.max(gap,other.initial-p.initial)
  return Math.min(4,gap)
}
// Give the clear leader a little more ammunition or a longer head start.
// An extra life on an otherwise even field still buys the usual single step.
export function lead(fighters:Fighter[],f:Fighter){
  return Math.max(0,f.lives-Math.max(...fighters.filter(other=>other!==f).map(other=>other.lives)))
}
// How many more lives an ant has than the smallest army in the fight. Timing games turn it into a head start that grows
// faster than the gap, so a much bigger army still wins when its player is the weaker one.
export const ahead=(fighters:{lives:number}[],f:{lives:number})=>f.lives-Math.min(...fighters.map(q=>q.lives))
// Price the army lead before adding items. Each Honeydew then puts a
// point on its own scoreboard, even for the smallest of four armies.
export function rhythmStart(fs:Fighter[],p:Fighter){
  const count=(f:Fighter)=>f.lives-(f.honey??0)
  // One point per extra ant, with one more for a threefold lead.
  const smallest=Math.min(...fs.map(count)),mine=count(p)
  return mine-smallest+Number(mine>=3*smallest)+(p.honey??0)
}
export function arena(fighters: Fighter[], seed: number, radius: number, startScore?: (fighter:Fighter)=>number): Arena {
  if (fighters.length < 2 || fighters.length > 4 || new Set(fighters.map(f => f.id)).size !== fighters.length)
    throw new Error('Need 2–4 distinct fighters')
  const stream = { seed }
  const angle = random(stream) * 2 * Math.PI
  const ants = fighters.map((f, i) => {
    const theta = angle + 2 * Math.PI * i / fighters.length
    const x = 3.6 * sin(theta), y = 3.6 * cos(theta)
    return { ...f, initial: f.lives, x, y, start: [x, y] as [number,number],
      facing: theta + Math.PI, vx: 0, vy: 0, deadAt: 0, respawn: 0, safe: 0,
      height:0,vh:0,falling:false,edge:0,buffer:0, cooldown: 0, dash: 0, layer: 0, hop: 0, drop: 0, stun: 0, tilt:null, spin:null, roll:0, pressed: false,
      brain: Math.floor(random(stream) * 0x7fffffff) }
  })
  const state:Arena={ seed: stream.seed, tick: 0, radius, ants, tiles: [], effects: [] }
  if(fighters.some(f=>f.id==='wild'))state.short=true
  if(startScore)state.scores=Object.fromEntries(fighters.map(f=>[f.id,startScore(f)]))
  return state
}
export function startTick(s: Arena) {
  ++s.tick
  while (s.effects.length && s.effects[0].tick < s.tick - 24) s.effects.shift()
  for (const p of s.ants) {
    if (p.cooldown) p.cooldown--
    if (p.safe) p.safe--
    if (p.stun) p.stun--
    if (p.roll) p.roll--
    if (p.dash) p.dash--
    if (p.hop) p.hop--
    if (p.drop) p.drop--
  }
}
export function loseLife(s: Arena, p: Ant) {
  s.effects.push({ kind: 'fall', x: p.x, y: p.y, tick: s.tick, layer: p.layer })
  if (--p.lives === 0) p.deadAt = s.tick
  p.respawn = HZ
  p.tilt=p.spin=null;p.roll=p.twist=p.compression=0
  p.falling=false;p.edge=p.buffer=p.vh=0;p.height=-2*p.layer
  p.vx = p.vy = p.dash = p.stun = p.hop = p.drop = 0
}
export function speed(s: Arena, p: Ant) {
  return p.speed * (s.tick <= boostTicks ? p.boostSpeed ?? 1 : 1)
}
export function power(s: Arena, p: Ant) {
  return p.power * (s.tick <= boostTicks ? p.boostPower ?? 1 : 1)
}
// Only the part of a caste's load carried into contact changes a shove.
// Drive strength acts through the dash, so don't multiply the mass by it.
export function contactMass(s:Arena,p:Ant){
  const mass=p.mass??1
  if(!s.rock){
    const footing=p.defender?1.09:1
    return footing+(mass-footing)*.25+(power(s,p)-1)*.15
  }
  return (1+Math.max(0,mass-1)*.1)*size(s,p)
}
export function size(s: Arena, p: Ant) {
  return s.tick <= boostTicks ? p.boostSize ?? 1 : 1
}
export const alive = (p: Ant) => p.lives > 0 && !p.respawn
export function over(s: Arena) {
  return s.tick >= 30 * HZ || s.ants.filter(p => p.lives > 0).length <= 1
}
// Each missed signal costs the whole window. Keep the unassisted timing
// for tiebreaks even if a perk or shield changes the points awarded.
export function recordTiming(p:Ant,error:number){
  p.precision=(p.precision??0)+Math.max(0,32-Math.abs(error))
}
// Sprint and Tug both show a beat 16 ticks ahead. A clean hit has
// six ticks of leeway, with one more on a recovery step or counter.
export function beatPoints(p:Ant,error:number,grace:boolean,allowance=0){
  recordTiming(p,error)
  if(error===0)p.exactBeats=(p.exactBeats??0)+1
  if(error< -8)return 0
  const miss=Math.abs(error)-allowance
  if(miss<=6)return 3
  if(miss===7)return grace?3:2
  return miss<=12?1:0
}
export function timingPoint(s:Arena){
  const scores=s.scores!
  const high=Math.max(...Object.values(scores))
  const tied=s.ants.filter(p=>scores[p.id]===high)
  if(tied.length<2)return
  // Most exact beats wins, then least total error. Snail only uses error.
  const exact=Math.max(...tied.map(p=>p.exactBeats??0))
  const precise=tied.filter(p=>(p.exactBeats??0)===exact)
  const best=Math.max(...precise.map(p=>p.precision??0))
  const leaders=precise.filter(p=>(p.precision??0)===best)
  if(leaders.length===tied.length)return
  for(const p of leaders)scores[p.id]++
  if(leaders.length===1)s.timingWinner=leaders[0].id
}
export function result(s: Arena): Result {
  const scores=s.scores
  const sorted=[...s.ants].sort((a,b)=>{
    const lead=scores ? scores[b.id]-scores[a.id] : b.lives-a.lives || b.deadAt-a.deadAt
    const last=Number(b.id===s.lastRoundWinner)-Number(a.id===s.lastRoundWinner)
    return lead || last || defenderFirst(a,b) || (a.troops??a.initial)-(b.troops??b.initial) || a.brain-b.brain
  })
  const ranking=sorted.map(p=>p.id)
  const [winner,runnerUp]=ranking
  const margin=scores
    ? scores[winner]>0 ? (scores[winner]-scores[runnerUp])/scores[winner] : 0
    : sorted[0].lives/sorted[0].initial
  // A narrow win returns four of ten troops, a clean sweep returns seven.
  // The board rounds up once, after multiplying by the actual army size.
  const health=Object.fromEntries(sorted.map(p=>[p.id,scores?0:p.lives/p.initial]))
  health[winner]=.35*(1+Math.min(1,margin))
  return {ranking,health}
}
// Bots sample the same snapshot as humans. Decisions stay constant for a few ticks.
export function noise(s: Arena, p: Ant, period: number, salt = 0) {
  const stream = { seed: p.brain ^ Math.imul(Math.floor(s.tick / period), 2654435761) ^ salt }
  return random(stream)
}
// Half the time, an Easy bot presses or lets go up to `most` ticks late, like someone new to the game.
function fumble(s:Arena,p:Ant,v:Input,most:number):Input{
  const hand=(s.hands??={})[p.id]??={want:false,down:false,due:[]}
  if(v.a!==hand.want){
    hand.want=v.a
    const late=Math.max(0,Math.round((noise(s,p,1e6,s.tick*2+5)*2-1)*most))
    hand.due.push(Math.max((hand.due.at(-1)??0)+1,s.tick+late))
  }
  if(hand.due[0]<=s.tick){hand.due.shift();hand.down=!hand.down}
  return {...v,a:hand.down}
}
export function stepDuel<S extends Arena>(game: MiniGame<S>, s: S, human: Record<string, Input>) {
  if (game.over(s)) return
  const inputs: Record<string, Input> = {}
  for (const p of s.ants) {
    const direct=human[p.id]
    if(direct||!alive(p)||s.round?.rest||s.round?.ready){
      // Held buttons and delayed presses belong to the previous round or controller.
      if(s.hands)delete s.hands[p.id]
      if(s.pending)delete s.pending[p.id]
      inputs[p.id]=direct??idle
      continue
    }
    const decision=game.bot(s,p.id)
    // Continuous steering and aiming take 12–15 ticks to reach the controls.
    // Keep each bot's delay stable so a short button press isn't skipped.
    if(game.delayedControls){
      s.pending??={}
      const queue=s.pending[p.id]??=[]
      queue.push(decision)
      inputs[p.id]=queue.length>12+p.brain%4?queue.shift()!:idle
    }else inputs[p.id]=decision
    if(p.easy)inputs[p.id]=fumble(s,p,inputs[p.id],game.slip??8)
  }
  game.step(s, inputs, DT)
  if(game.over(s))release(s)
}
