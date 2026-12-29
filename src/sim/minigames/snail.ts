import { clock } from '../wild.ts'
import { clinched } from './clinch.ts'
import { ahead,arena,speed,idle,noise,recordTiming,timingPoint,result,startTick,type Arena,type MiniGame } from '../mini.ts'

import { random } from '../random.ts'
const length=(s:Arena)=>clock(s,'snail',14*60)
export interface Derby extends Arena {next:Record<string,number>;successes:Record<string,number>;waits:number[]}
export function wake(s:Derby){
  const first=31+Math.floor(random(s)*26)
  // Every rider gets the same course, even when they are a poke apart.
  s.waits=Array.from({length:Math.ceil(length(s)/14)},()=>14+Math.floor(random(s)*52))
  for(const p of s.ants){
    p.cooldown=s.next[p.id]=first
    s.successes[p.id]=0
  }
}
export const snail:MiniGame<Derby>={
  slip:24,
  id:'snail',name:'Snail Derby',category:'race',seconds:14,
  howTo:'Poke when the feelers glow. Too soon makes the snail hide.',
  init(fs,seed){
    // Four extra lives buy a full five-point glide.
    const s=arena(fs,seed,12,f=>{
      const gap=ahead(fs,f)
      return gap+Number(gap>=4)
    })
    s.ants.forEach((p,i)=>{
      p.x=-10+s.scores![p.id]*.175;p.y=(i-(fs.length-1)/2)*2.65
      p.facing=Math.PI/2;p.start=[p.x,p.y]
    })
    const race:Derby={...s,next:{},successes:{},waits:[]}
    wake(race)
    return race
  },
  step(s,inputs){
    startTick(s)
    for(const p of s.ants){
      const tap=(inputs[p.id]??idle).a
      const at=s.tick-(s.delay?.[p.id]??0)
      if(tap&&!p.pressed&&!p.stun&&at<length(s)-20){
        p.buffer++
        if(at<s.next[p.id]){
          p.stun=58;p.cooldown=78
        }else{
          // A well-timed poke as the feelers first light gives a longer glide.
          recordTiming(p,at-s.next[p.id])
          const extra=p.buffer%5===1?3*(Number(p.speed>1)+Number(speed(s,p)>p.speed)):0
          s.scores![p.id]+=at-s.next[p.id]<=15+extra?5:4
          p.cooldown=s.waits[s.successes[p.id]++]-(s.tick-at);p.hop=12
        }
      }
      if(p.cooldown)s.next[p.id]=s.tick+p.cooldown
      p.pressed=tap
      p.vx+=((-10+s.scores![p.id]*.175-p.x)*7-p.vx)*.3
      p.x+=p.vx/60
    }
    if(s.tick===length(s))timingPoint(s)
  },
  over:s=>s.tick>=length(s)||clinched(s,(p,_i,n)=>{
    // The measured delay stays fixed for the race. Each successful
    // poke needs at least 14 ticks before another can earn points.
    const lag=s.delay?.[p.id]??0
    const first=Math.max(s.tick+1-lag,s.next?.[p.id]??0)
    return n+5*Math.ceil(Math.max(0,length(s)-20-first)/(14-lag))
  }),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    // Vary each poke more than the rider. A fixed reaction tends to
    // earn four every time, so a single starting point decides the race.
    const caution=noise(s,p,1e6,9)
    const wait=Math.round(12+caution*2+noise(s,p,1e6,p.buffer+22)*8)
    if(p.stun)return idle
    return {x:0,y:0,a:s.tick>=s.next[id]+wait}
  }
}
