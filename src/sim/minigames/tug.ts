import { clinched } from './clinch.ts'
import { rhythmStart,arena,idle,noise,beatPoints,timingPoint,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { atan2,cos,sin } from '../trig.ts'
import { boostTicks } from '../content.ts'
import { random } from '../random.ts'
import { impact } from './contest.ts'

export interface Tug extends Arena {
  strong:Record<string,boolean>; boosted:Record<string,boolean>
  winner:string; pulls:Record<string,number>
  exchange:number; began:number; call:number; answer:number; finished:number
}
export const exchanges=12,end=exchanges*123
const pulls=(s:Arena)=>s.short?9:exchanges
export const leader=(s:Tug)=>s.ants[s.exchange%s.ants.length].id
export const cueFor=(s:Tug,id:string)=>id===leader(s)?s.call:s.answer
export const tension=(tick:number,cue=0)=>({offset:tick-cue-16})
export const tug:MiniGame<Tug>={
  id:'tug',name:'Tug of Worm',category:'grab',seconds:(end+42)/60,
  howTo:'Take turns leading. Pull on your signal or answer when your rival pulls.',
  init(fs,seed){
    const s=arena(fs,seed,9,p=>rhythmStart(fs,p))
    s.ants.forEach((p,i)=>{
      const angle=i*Math.PI*2/fs.length
      p.x=5*cos(angle);p.y=5*sin(angle);p.start=[p.x,p.y]
      p.facing=atan2(-p.x,-p.y)
    })
    return {...s,strong:{},boosted:{},winner:'',pulls:{},exchange:0,began:0,call:0,answer:0,finished:0}
  },
  step(s,inputs){
    startTick(s)
    if(!s.winner){
      const age=s.tick-s.began
      if(!s.call&&age>=17&&(random(s)<.095||age>=40))s.call=s.tick
      // Only a real pull starts the counter window. If the leader misses,
      // the worm springs back by itself and everyone else gets a chance.
      const lead=leader(s)
      let pulled=false
      for(const p of s.ants){
        const a=!!inputs[p.id]?.a,at=s.tick-(s.delay?.[p.id]??0)
        const cue=cueFor(s,p.id)
        if(a&&!p.pressed&&cue&&at>=cue&&at-cue<=32&&s.pulls[p.id]!==s.exchange){
          s.pulls[p.id]=s.exchange
          const error=tension(at,cue).offset
          const miss=Math.abs(error)
          const pull=beatPoints(p,error,p.id!==lead||!!p.defender)
          // A shield saves a miss or a counter pulled at least eight ticks off the beat.
          const rescue=p.shield&&(pull===0||p.id!==lead&&miss>=8)?1:0
          p.shield-=rescue
          // Every seat gets both roles. A Soldier earns one strong lead,
          // and Growth spurt gives one strong reply while it lasts.
          let bonus=0
          if(p.power>1&&p.id===lead&&miss===0&&!s.strong[p.id]){
            s.strong[p.id]=true;bonus=1
          }
          if(p.boostPower&&s.tick<=boostTicks&&p.id!==lead&&miss<=1&&!s.boosted[p.id]){
            s.boosted[p.id]=true;bonus=1
          }
          p.buffer=pull+rescue+bonus
          s.scores![p.id]+=p.buffer
          p.hop=12
          if(p.id===lead)pulled=true
        }
        p.pressed=a
      }
      if(!s.answer&&s.call&&(pulled||s.tick-s.call>=41))s.answer=s.tick
      if(s.answer&&s.tick-s.answer>=42){
        s.began=s.tick;s.call=s.answer=0
        if(++s.exchange===pulls(s)){
          timingPoint(s)
          s.winner=result(s).ranking[0];s.finished=s.tick
        }
      }
    }
    if(!s.winner&&tug.over(s)){
      s.winner=result(s).ranking[0];s.finished=s.tick
    }
    const high=Math.max(...Object.values(s.scores!))
    for(const p of s.ants){
      const gap=high-s.scores![p.id]
      const radius=s.winner?(s.winner===p.id?6.5:1.76):
        5.3-Math.min(2.58,gap*.24)+p.hop*.056*p.buffer
      const [x,y]=p.start
      p.vx+=((x*radius/5-p.x)*9-p.vx)*.31
      p.vy+=((y*radius/5-p.y)*9-p.vy)*.31
      p.x+=p.vx/60;p.y+=p.vy/60
      if(s.winner&&p.id!==s.winner){
        if(s.tick===s.finished+10)impact(s,p,-x,-y,.75)
        p.height=-.3*Math.min(1,(s.tick-s.finished)/22)
      }
    }
  },
  over:s=>!!s.winner||s.tick>=end+42||clinched(s,(p,_i,n)=>{
    const left=pulls(s)-s.exchange-Number(s.pulls[p.id]===s.exchange)
    const strong=Number(p.power>1&&!s.strong[p.id])
    const boost=Number(!!p.boostPower&&s.tick<boostTicks&&!s.boosted[p.id])
    return n+left*3+Math.min(left,strong+boost)
  }),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!,cue=cueFor(s,id)
    if(!cue||s.winner)return idle
    const error=Math.round(noise(s,p,1e6,s.exchange+173)*13.4)-5
    return {x:0,y:0,a:tension(s.tick+1,cue).offset===error}
  }
}
