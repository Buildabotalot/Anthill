import { clinched } from './clinch.ts'
import { rhythmStart,arena,speed,noise,beatPoints,timingPoint,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'

export interface Sprint extends Arena { taps:Record<string,number>; pulse:number; cue:number }
export const beats=15,period=46
// Only the pulse already visible on screen has a time.
export const offset=(tick:number,cue=0)=>tick-cue-16
export const steps=(s:Arena)=>s.short?9:beats
const length=beats*76+45
const track=(n:number)=>-10+n*.39
export const sprint:MiniGame<Sprint>={
  id:'sprint',name:'Leaf Sprint',category:'race',seconds:length/60,
  howTo:'Step once when the rings meet. Watch for the beat to change.',
  init(fs,seed){
    const s=arena(fs,seed,11,f=>rhythmStart(fs,f))
    s.ants.forEach((p,i)=>{
      p.x=track(s.scores![p.id]);p.y=(i-(fs.length-1)/2)*2.5;p.facing=Math.PI/2;p.start=[p.x,p.y]
    })
    return {...s,taps:{},pulse:0,cue:0}
  },
  step(s,inputs){
    startTick(s)
    const age=s.tick-s.cue
    if(s.pulse<steps(s)&&age>=44&&(random(s)<.065||age>=76)){
      s.cue=s.tick;s.pulse++
    }
    for(const p of s.ants){
      const at=s.tick-(s.delay?.[p.id]??0),k=s.pulse
      const a=!!inputs[p.id]?.a
      if(a&&!p.pressed&&k&&at>=s.cue&&s.taps[p.id]!==k){
        const error=offset(at,s.cue)
        // Alternate push and recovery steps. Defenders get the same
        // leeway on both feet through the opening four beats.
        const grace=k%2===1||!!p.defender&&k<=4
        const allowance=k%4===0?Math.round((speed(s,p)-1)*7):0
        const stride=beatPoints(p,error,grace,allowance)
        const extra=p.shield&&(stride<2||stride===2&&k%5===0)?1:0
        p.shield-=extra
        s.taps[p.id]=k
        p.buffer=stride+extra
        s.scores![p.id]+=p.buffer
        if(p.buffer)p.hop=15
        else p.stun=12
      }
      p.pressed=a
      const dx=track(s.scores![p.id])-p.x
      p.vx+=(dx*12-p.vx)*.4;p.x+=p.vx/60
      p.height=.003*p.hop*(15-p.hop)
    }
    if(sprint.over(s))timingPoint(s)
  },
  over:s=>s.tick>=length||s.pulse===steps(s)&&s.tick>=s.cue+44||
    clinched(s,(p,_i,n)=>{
      const remaining=n+3*(steps(s)-s.pulse)
      if(!s.pulse||s.taps[p.id]===s.pulse)return remaining
      const allowance=s.pulse%4===0?Math.round((speed(s,p)-1)*7):0
      const next=offset(s.tick+1-(s.delay?.[p.id]??0),s.cue)
      // A shield can still rescue a late step until the next signal.
      return remaining+(next<=12+allowance?3:Number(p.shield>0))
    }),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const jitter=Math.round(noise(s,p,1e6,s.pulse+709)*14)-5
    return {x:0,y:0,a:!!s.pulse&&offset(s.tick+1,s.cue)===jitter}
  }
}
