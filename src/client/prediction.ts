// Replay only unacknowledged controls in a private Rapier world. Life losses,
// tiles, collision effects and results still come exclusively from the host.
import { games, type GameId } from '../sim/games.ts'
import type { Ant, Arena, Input } from '../sim/mini.ts'
import { release } from '../sim/physics.ts'
import { DT } from '../sim/random.ts'
import { blendTilt } from './blend.ts'

type Sample={sequence:number, values:Record<string,Input>}
type Spot={x:number;y:number;height:number}
const spot=({x,y,height}:Spot):Spot=>({x,y,height})
const apart=(a:Spot,b:Spot)=>Math.hypot(a.x-b.x,a.y-b.y,a.height-b.height)
// Nothing in a mini game moves this far in a frame, so it has been put somewhere else.
const cut=1.2
// A shove the host saw and you didn't can be this far off. Ease over it.
const shove=3

export class Prediction {
  private samples:Sample[]=[]
  private state:Arena|null=null
  private game:GameId|null=null
  private last=0
  private ticks=0
  private buttons=new Set<string>()
  // Where each ant was one step ago, and what's left of the last correction from the host.
  private before=new Map<string,Spot>()
  private off=new Map<string,Spot>()
  sequence=0
  reset(){
    if(this.state)release(this.state)
    this.samples=[]
    this.buttons.clear();this.before.clear();this.off.clear()
    this.state=this.game=null
    this.last=this.ticks=0
  }
  // seen is the last of your steps the host had used.
  reconcile(game:GameId,snapshot:Arena,seen:number){
    if(this.game!==game)this.reset()
    const drawn=(this.state?.ants??[]).map(p=>[p.id,this.at(p)] as const),last=new Map(this.state?.ants.map(p=>[p.id,p]))
    const round=this.state?.round?.began
    if(this.state)release(this.state)
    this.game=game
    this.state=structuredClone(snapshot)
    this.samples=this.samples.filter(s=>s.sequence>seen)
    // With no steps to replay, the last one it took still says which way it was going.
    for(const p of this.state.ants){
      const now=last.get(p.id),old=this.before.get(p.id),step=now&&old&&apart(old,now)<cut?{x:now.x-old.x,y:now.y-old.y,height:now.height-old.height}:{x:0,y:0,height:0}
      this.before.set(p.id,{x:p.x-step.x,y:p.y-step.y,height:p.height-step.height})
    }
    for(const sample of this.samples)this.step(sample)
    // The host is right, but moving there at once would show. Start from where the ant was drawn and ease over.
    this.off.clear()
    for(const [id,was] of drawn){
      const p=this.state.ants.find(p=>p.id===id)!,now=this.at(p)
      if(apart(was,now)<(round===this.state.round?.began&&last.get(id)!.lives===p.lives?shove:cut))this.off.set(id,{x:was.x-now.x,y:was.y-now.y,height:was.height-now.height})
    }
  }
  // Part of the way through the current step, so 60 steps a second look even on any screen.
  private at(p:Ant):Spot{
    const old=this.before.get(p.id),u=old&&apart(old,p)<cut?this.ticks:1,{x,y,height}=old??p
    const off=this.off.get(p.id)??{x:0,y:0,height:0}
    return {x:x+(p.x-x)*u+off.x,y:y+(p.y-y)*u+off.y,height:height+(p.height-height)*u+off.height}
  }
  // Puts your own ant where you should see it. False if the host is the only one who knows.
  place(p:Ant,host:Ant,round?:Arena['round']){
    const mine=this.state?.ants.find(a=>a.id===p.id)
    if(!mine)return false
    const to=this.at(mine)
    // A new start is the host's to call. Stay put until it has.
    if(apart(p,to)>cut&&(mine.lives!==host.lives||!mine.respawn!==!host.respawn||
        this.state!.round?.n!==round?.n||this.state!.round?.began!==round?.began))return true
    const {vx,vy,facing,dash,hop,edge,falling}=mine
    Object.assign(p,to,{vx,vy,facing,dash,hop,edge,falling,tilt:blendTilt(p.tilt,mine.tilt,.8)})
    return true
  }
  private step({values}:Sample){
    const game=games[this.game!]
    for(const p of this.state!.ants)this.before.set(p.id,spot(p))
    // A concealed cue can only advance on the host.
    // Hot Seed movement can be replayed without the fuse. Only the host can pop it.
    if((this.state!.seed!==undefined||this.game==='hot'&&!this.state!.round?.rest)&&!game.over(this.state!))game.step(this.state!,values,DT)
  }
  advance(now:number,values:Record<string,Input>){
    if(!this.state)return
    const passed=this.last?Math.min(5,(now-this.last)*.06):1
    this.ticks+=passed
    for(const v of this.off.values()){
      const left=Math.exp(-passed*.1)
      v.x*=left;v.y*=left;v.height*=left
    }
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
