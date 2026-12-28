import { clock } from '../wild.ts'
import { lifeClock } from './clinch.ts'
import { alive,arena,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { firstRound,paused,resetRound } from './rounds.ts'
import { decided,out,reactions,resolve } from './contest.ts'
export interface Draw extends Arena {replay?:boolean;dropAt:number;early:string[];strikes:Record<string,number>}
export function signal(s:Draw){
  s.dropAt=s.round!.began+(s.replay?15:25)+Math.floor(random(s)*(s.replay?22:40))
  s.early=[];s.strikes={}
}
export const draw:MiniGame<Draw>={
  id:'draw',name:'Quick Draw',category:'outsmart',seconds:20,
  howTo:'Strike as soon as the leaf drops. Strike early and you’re out.',
  init(fs,seed){
    const field=arena(fs,seed,7)
    const s={...field,round:firstRound(field.short?60:180),dropAt:0,early:[],strikes:{}}
    signal(s);return s
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,14);signal(s)})){
      for(const p of s.ants)p.pressed=!!inputs[p.id]?.a
      return
    }
    const strikes=s.strikes
    for(const p of s.ants)if(alive(p)){
      const a=(inputs[p.id]??idle).a
      if(a&&!p.pressed&&strikes[p.id]===undefined){
        const at=s.tick-(s.delay?.[p.id]??0)
        if(at<s.dropAt){s.early.push(p.id);out(s,p,p.x,p.y)}
        else strikes[p.id]=at
      }
      p.pressed=a
    }
    const active=s.ants.filter(alive)
    if(active.length===1)s.replay=false
    const first=Math.min(s.dropAt+65,...Object.values(strikes))
    // Wait until every connection could have delivered an equally fast strike.
    if(active.every(p=>strikes[p.id]!==undefined||s.tick>=first+(s.delay?.[p.id]??0))){
      const [winner,next]=active.sort((a,b)=>(strikes[a.id]??Infinity)-(strikes[b.id]??Infinity)||
        Number(!!b.defender)-Number(!!a.defender)||a.initial-b.initial)
      if(!s.replay&&next&&strikes[winner.id]!==undefined&&strikes[winner.id]===strikes[next.id]){
        s.replay=true
        for(const p of active)out(s,p,p.x,p.y)
      }else if(winner){
        s.replay=false
        for(const p of active)if(p===winner)p.dash=12
        else out(s,p,p.x*2,p.y*2)
      }
    }
    resolve(s,s.replay?12:20)
  },
  over:s=>lifeClock(s,clock(s,'draw',20*60),26)||decided(s),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(s.round!.rest||s.round!.ready||s.tick<s.dropAt)return idle
    const reaction=7+7*noise(s,p,1e6,16)+11.5*noise(s,p,1e6,s.round!.began+68)
    return {x:0,y:0,a:s.tick>=s.dropAt+Math.max(11,Math.min(60,Math.round(reaction)))}
  }
}
