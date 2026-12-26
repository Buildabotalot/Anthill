import { arena,power,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { atan2,cos,sin } from '../trig.ts'
import { impact } from './contest.ts'

export interface Tug extends Arena {winner:string;pulls:Record<string,number>}
export const end=810
// Each stretch is a little faster than the last. The knot pulses at full tension.
export function tension(t:number){
  let pulse=0
  for(let width=68;width>=38;width-=2){
    if(t<width)return {pulse,offset:t-width*.5}
    pulse++;t-=width
  }
  return {pulse,offset:50}
}
export const tug:MiniGame<Tug>={
  id:'tug',name:'Tug of Worm',category:'grab',seconds:(end+42)/60,
  howTo:'Pull when the worm stretches taut. Drag rivals into the puddle.',
  init(fs,seed){
    const s=arena(fs,seed,9,p=>p.lives-1)
    s.ants.forEach((p,i)=>{
      const angle=i*Math.PI*2/fs.length
      p.x=5*cos(angle);p.y=5*sin(angle);p.start=[p.x,p.y]
      p.facing=atan2(-p.x,-p.y)
    })
    return {...s,winner:'',pulls:{}}
  },
  step(s,inputs){
    startTick(s)
    for(const p of s.ants){
      const {pulse,offset}=tension(s.tick-(s.delay?.[p.id]??0))
      const a=(inputs[p.id]??idle).a
      if(a&&!p.pressed&&s.tick<end&&s.pulls[p.id]!==pulse){
        s.pulls[p.id]=pulse
        const miss=Math.abs(offset)
        const pull=miss<=4?3:miss<=11?2:miss<=17?1:0
        const rescue=pull<2&&p.shield?1:0
        p.shield-=rescue
        const amount=pull+rescue
        s.scores![p.id]+=amount+(pull===3?(power(s,p)-1)*.5:0)
        p.buffer=amount
        if(amount)p.hop=12
        else p.stun=12
      }
      p.pressed=a
    }
    if(s.tick===end)s.winner=result(s).ranking[0]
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
        if(s.tick===end+10)impact(s,p,-x,-y,.75)
        p.height=-.3*Math.min(1,(s.tick-end)/22)
      }
    }
  },
  over:s=>s.tick>=end+42,result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(s.winner)return idle
    const {pulse,offset}=tension(s.tick+1)
    const error=Math.round(noise(s,p,1e6,pulse+173)*22)-5
    return {x:0,y:0,a:offset===error}
  }
}
