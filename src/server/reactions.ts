// One measured round trip covers delivery of the cue and the return input.
// Use the low end of recent samples so queue spikes don't buy extra time.
import type { WebSocket } from 'ws'
import { randomBytes, randomInt } from 'node:crypto'
import { idle, type Arena, type Input } from '../sim/mini.ts'
import { timingGames, type GameId } from '../sim/games.ts'
import { fuse,type Seed } from '../sim/minigames/hot.ts'
import type { Hose } from '../sim/minigames/hose.ts'
import { wake, type Derby } from '../sim/minigames/snail.ts'
import { signal, type Draw } from '../sim/minigames/draw.ts'
import { reset as startRun, type Jump } from '../sim/minigames/jump.ts'
import { reversing, type Twig } from '../sim/minigames/twig.ts'

const cap=9
export class Delay {
  private samples:number[]=[]
  measure(ms:number){
    if(Number.isFinite(ms)&&ms>=0)this.samples=[...this.samples.slice(-4),ms]
  }
  get unstable(){
    const high=Math.max(...this.samples),low=Math.min(...this.samples)
    return high>cap*1000/60||high-low>=3*1000/60
  }
  get ticks(){return this.samples.length?Math.min(cap,Math.round(Math.min(...this.samples)*.06)):0}
}
export function probe(socket:WebSocket,delay:Delay){
  let nonce='',sent=0
  function ping(){
    if(socket.readyState!==socket.OPEN)return
    nonce=randomBytes(12).toString('hex')
    sent=performance.now()
    socket.ping(nonce)
  }
  socket.on('pong',data=>{
    if(nonce&&data.toString()===nonce){
      delay.measure(performance.now()-sent)
      nonce=''
    }
  })
  ping()
  const timer=setInterval(ping,2000)
  socket.once('close',()=>clearInterval(timer))
}

const initialized=new WeakSet<Arena>()
const served=new WeakSet<NonNullable<Arena['round']>>()
const history=new WeakMap<Arena,Record<string,Input>[]>()

// Arena creation also sets public positions and bot identities. Never use
// that stream for a secret cue. Refresh it again before subsequent rolls.
export function secureCues(game:GameId,s:Arena){
  // Public spawn positions and the first carrier must never reveal the fuse.
  if(game==='hot'&&s.round){
    if(!served.has(s.round)){
      served.add(s.round)
      const [low,high]=fuse(s.short)
      ;(s as Seed).popAt=s.round.began+randomInt(low,high+1)
    }
    return
  }
  if(!timingGames.has(game)||game==='tunnels')return
  s.seed=randomInt(0x100000000)
  // A fresh round also rolls public starting positions. Keep its first
  // hidden reversal or speed change independent of that stream.
  if(s.round&&!served.has(s.round)){
    served.add(s.round)
    if(game==='twig')(s as Twig).reverse=randomInt(66,90)
    if(game==='hose')(s as Hose).surge=randomInt(43,77)/1000
  }
  if(initialized.has(s))return
  initialized.add(s)
  if(s.tick)return
  if(game==='snail')wake(s as Derby)
  if(game==='jump')startRun(s as Jump)
  if(game==='draw')signal(s as Draw)
}

export function timedInputs(game:GameId,s:Arena,inputs:Record<string,Input>,delay:Record<string,number>){
  const continuous=game==='scent'||game==='pincer'||game==='hot'||game==='hose'||game==='twig'||game==='sap'
  if(!continuous&&!timingGames.has(game))return inputs
  // Freeze measurements for the contest. Changing offsets during a held
  // input can turn a single tap into two or skip the tap entirely.
  s.delay??=delay
  if(!continuous)return inputs
  // Continuous jumps and steering interact with moving geometry. Align
  // controls to the same bounded age instead of rewinding collisions.
  const frames=history.get(s)??[]
  frames.unshift(inputs)
  if(frames.length>10)frames.pop()
  history.set(s,frames)
  const lag=Math.max(0,...Object.values(s.delay))
  return Object.fromEntries(Object.keys(inputs).map(id=>[id,frames[lag-(s.delay![id]??0)]?.[id]??idle]))
}

export function visibleArena(game:GameId,s:Arena){
  const {pending,hands,delay,...arena}=s
  const view:Record<string,unknown>=arena
  for(const key of ['privatePicks','sightings','strikes'])delete view[key]
  if(game==='hot'){delete view.popAt;delete view.seed}
  if(timingGames.has(game)){
    delete view.seed
    delete view.surge
    if(game==='draw'&&s.tick<(s as Draw).dropAt)delete view.dropAt
    if(game==='twig'&&!reversing(s as Twig))delete view.reverse
    if(game==='snail'){
      delete view.next
      delete view.waits
      arena.ants=s.ants.map(p=>({...p,cooldown:Number(!!p.cooldown)}))
    }
    if(game==='jump'&&Array.isArray(view.runs))view.runs=view.runs.map(({edge,start,...run})=>run)
  }
  return arena
}
