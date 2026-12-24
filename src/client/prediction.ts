// Replay only unacknowledged controls in a private Rapier world. Life losses,
// tiles, collision effects and results still come exclusively from the host.
import { games, type GameId } from '../sim/games.ts'
import type { Arena, Input } from '../sim/mini.ts'
import { release } from '../sim/physics.ts'
import { DT } from '../sim/random.ts'

type Sample={sequence:number, values:Record<string,Input>}

export class Prediction {
  private samples:Sample[]=[]
  private state:Arena|null=null
  private game:GameId|null=null
  private last=0
  private ticks=0
  private buttons=new Set<string>()
  sequence=0
  reset(){
    if(this.state)release(this.state)
    this.samples=[]
    this.buttons.clear()
    this.state=this.game=null
    this.last=this.ticks=0
  }
  reconcile(game:GameId,snapshot:Arena,ack:number){
    if(this.game!==game)this.reset()
    if(this.state)release(this.state)
    this.game=game
    this.state=structuredClone(snapshot)
    this.samples=this.samples.filter(s=>s.sequence>ack)
    for(const sample of this.samples)this.step(sample)
  }
  private step({values}:Sample){
    const game=games[this.game!]
    if(!game.over(this.state!))game.step(this.state!,values,DT)
  }
  advance(now:number,values:Record<string,Input>){
    if(!this.state)return
    this.ticks+=this.last?Math.min(5,(now-this.last)*.06):1
    this.last=now
    for(const id in values)if(values[id].a)this.buttons.add(id)
    while(this.ticks>=1-1e-8){
      this.ticks--
      const sample={sequence:++this.sequence,values:{...values}}
      for(const id of this.buttons)if(values[id])sample.values[id]={...values[id],a:true}
      this.buttons.clear()
      this.samples.push(sample)
      if(this.samples.length>15)this.samples.shift()
      this.step(sample)
    }
    return this.state
  }
}
