import { clinched } from './clinch.ts'
import { arena,lead,power,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'

interface Attempt {left:number;start:number;edge:number;takeoff:number;mark:number}
export interface Jump extends Arena {runs:Attempt[]; flash:number;gold:boolean}
function approach(t:number,{start,edge}:Attempt){
  return t<start?-10+.04*t:-2-(8-.04*start)*Math.max(0,edge-t)/(edge-start)
}
const cycle=132,air=43
export function reset(s:Jump){
  s.flash=0;s.gold=false
  // One pace for all lanes. The gold line marks acceleration, not takeoff.
  const start=30+Math.floor(random(s)*12),edge=start+16+Math.floor(random(s)*21)
  for(const [i,p] of s.ants.entries()){
    const r=s.runs[i]
    r.start=start;r.edge=edge
    if(!r.left)continue
    r.takeoff=0;p.x=-10;p.height=p.vx=0
  }
}
export const jump:MiniGame<Jump>={
  slip:0,
  id:'jump',name:'Long Jump',category:'race',seconds:19.8,
  howTo:'Watch your speed. Jump just before your feet reach the gold line.',
  init(fs,seed){
    const s=arena(fs,seed,12,()=>0)
    const warmups=Math.max(0,(s.short&&fs.every(f=>f.lives===fs[0].lives)?2:4)-Math.max(...fs.map(f=>f.lives)))
    const runs=s.ants.map((p,i)=>{
      p.x=-10;p.y=(i-(fs.length-1)/2)*2.6;p.facing=Math.PI/2;p.start=[p.x,p.y]
      return {left:p.initial+warmups+Number(lead(fs,fs[i])>=2),start:0,edge:0,takeoff:0,mark:-2}
    })
    const state={...s,runs,flash:0,gold:false}
    reset(state);return state
  },
  step(s,inputs){
    startTick(s)
    const t=1+(s.tick-1)%cycle
    if(t===1&&s.tick>1)reset(s)
    if(t===s.runs[0].start)s.flash=s.tick
    s.gold=!!s.flash&&t<=s.runs[0].edge
    s.ants.forEach((p,i)=>{
      const r=s.runs[i],a=(inputs[p.id]??idle).a
      const tap=a&&!p.pressed;p.pressed=a
      if(!r.left)return
      if(!r.takeoff){
        const before=p.x
        p.x=approach(t,r)
        p.vx=(p.x-before)*60
        const at=t-(s.delay?.[p.id]??0)
        if(tap&&at>0&&at<=r.edge)r.takeoff=at
        if(at>r.edge){p.vx=0;p.stun=10;r.takeoff=-1;r.left--}
      }else if(r.takeoff>0){
        const u=(t-r.takeoff)/air
        const from=approach(r.takeoff,r)
        // An early jump must not reveal the upcoming flash through its speed.
        const run=1-Math.min(16,r.edge-r.takeoff)/66
        const lift=(power(s,p)-1)*.3*Number(r.takeoff<r.edge)
        p.x=from+u*(6+6*run+lift+.1*Number(lead(s.ants,p)>=2))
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
  over:s=>s.tick>=cycle*9||s.runs.every(r=>!r.left)||s.ants.every(p=>!p.height)&&clinched(s,(p,i,bank)=>{
    if(!s.runs[i].left)return bank
    // The maximum run is twelve lengths from the line, plus any lead.
    // Include the full possible lift even for jumps that miss the line.
    const lift=.3*Math.max(0,p.power*(p.boostPower??1)-1)
    return Math.max(bank,Math.round(10*(12+lift+.1*Number(lead(s.ants,p)>=2))))
  }),result,
  bot(s,id){
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],r=s.runs[i]
    if(!r.left||!s.flash)return idle
    const early=Math.round(1+noise(s,p,cycle,71)*8)
    return {x:0,y:0,a:s.tick%cycle===r.edge-early-1}
  }
}
