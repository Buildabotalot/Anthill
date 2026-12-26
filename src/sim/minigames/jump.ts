import { arena,power,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'

interface Attempt {left:number;edge:number;takeoff:number;mark:number}
export interface Jump extends Arena {runs:Attempt[]}
const cycle=132,air=43
export function reset(s:Jump){
  const edge=50+Math.floor(random(s)*28)
  for(const [i,p] of s.ants.entries()){
    const r=s.runs[i]
    if(!r.left)continue
    r.edge=edge;r.takeoff=0;p.x=-10;p.height=p.vx=0
  }
}
export const jump:MiniGame<Jump>={
  id:'jump',name:'Long Jump',category:'race',seconds:19.8,
  howTo:'Jump just before the white line. Your longest jump counts.',
  init(fs,seed){
    const s=arena(fs,seed,12,()=>0)
    const warmups=Math.max(0,4-Math.max(...fs.map(f=>f.lives)))
    const runs=s.ants.map((p,i)=>{
      p.x=-10;p.y=(i-(fs.length-1)/2)*2.6;p.facing=Math.PI/2;p.start=[p.x,p.y]
      return {left:p.initial+warmups,edge:0,takeoff:0,mark:-2}
    })
    const state={...s,runs}
    reset(state);return state
  },
  step(s,inputs){
    startTick(s)
    const t=1+(s.tick-1)%cycle
    if(t===1&&s.tick>1)reset(s)
    s.ants.forEach((p,i)=>{
      const r=s.runs[i],a=(inputs[p.id]??idle).a
      const tap=a&&!p.pressed;p.pressed=a
      if(!r.left)return
      if(!r.takeoff){
        p.x=-10+8*Math.min(t/r.edge,1)
        p.vx=480/r.edge
        const at=t-(s.delay?.[p.id]??0)
        if(tap&&at>0&&at<=r.edge)r.takeoff=at
        if(at>r.edge){p.vx=0;p.stun=10;r.takeoff=-1;r.left--}
      }else if(r.takeoff>0){
        const u=(t-r.takeoff)/air
        const speed=r.takeoff/r.edge
        p.x=-10+8*speed+u*(6+6*speed+(power(s,p)-1)*.27)
        p.height=10*u*(1-u);p.vx=0
        if(u===1){
          r.mark=Math.max(r.mark,p.x)
          s.scores![p.id]=Math.round((r.mark+2)*10)
          r.takeoff=-1;r.left--
          s.effects.push({kind:'crumb',layer:0,tick:s.tick,x:p.x,y:p.y})
        }
      }
    })
  },
  over:s=>s.tick>=cycle*9||s.tick>=cycle*4&&s.tick%cycle===0&&s.runs.every(r=>!r.left),result,
  bot(s,id){
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],r=s.runs[i]
    if(!r.left)return idle
    const early=Math.round(5+(noise(s,p,cycle,71)-.5)*25)
    return {x:0,y:0,a:s.tick%cycle===r.edge-early-1}
  }
}
