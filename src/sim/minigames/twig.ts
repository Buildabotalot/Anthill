import { lifeClock } from './clinch.ts'
import { deficit, alive,arena,idle,noise,result,startTick,stick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { sin,cos } from '../trig.ts'
import { firstRound,paused,resetRound } from './rounds.ts'
import { decided,out,resolve } from './contest.ts'
export interface Twig extends Arena {angle:number;spin:number;sign:number;reverse:number;reversals:number}
// Count actual changes of direction, including those before a fall.
// The first two give extra notice without asking anyone to jump earlier.
export const jumpWindow=30
export const reversalWarning=(s:Twig)=>s.reversals<2?48:jumpWindow
export const untilReverse=(s:Twig)=>s.reverse+s.round!.began-s.tick
export const reversing=(s:Twig)=>untilReverse(s)<=reversalWarning(s)
export const surface=(z:number)=>Math.sqrt(Math.max(0,6.25-z*z))-2.5
function serve(s:Twig){
  s.angle=0;s.sign=random(s)<.5?-1:1;s.spin=0
  s.reverse=66+Math.floor(random(s)*24)
  s.ants.forEach((p,i)=>{
    p.x=(i-(s.ants.length-1)/2)*3;p.y=random(s)*.8-.4
    p.start=[p.x,p.y];p.facing=s.sign>0?Math.PI:0;p.height=surface(p.y)
  })
}
export const twig:MiniGame<Twig>={
  id:'twig',name:'Twig Roll',category:'survive',seconds:20,overtime:15,
  howTo:'Run up or down against the roll. Jump on red before it reverses.',
  init(fs,seed){
    const s={...arena(fs,seed,7),round:firstRound(),angle:0,spin:0,sign:1,reverse:0,reversals:0}
    serve(s)
    s.round.began=180
    return s
  },
  step(s,inputs){
    startTick(s)
    for(const p of s.ants)if(p.offAt!==undefined&&p.stun){
      p.y+=p.vy/60;p.height=Math.max(-3.45,p.height+p.vh/60);p.vh-=.88
      const t=(24-p.stun)*.085
      p.tilt={x:Math.sign(p.y)*sin(t),y:0,z:0,w:cos(t)}
    }
    if(paused(s,()=>{resetRound(s,9);serve(s)}))return
    const age=s.tick-s.round!.began
    if(age===s.reverse){
      // Clear the reversal near the top of a jump. Countersteering
      // can still recover a glancing slip.
      for(const p of s.ants)if(alive(p)&&p.hop<9){
        // Landing too early leaves no time to brace for the change.
        const kick=p.cooldown?10:7
        p.vy-=s.sign*kick;p.stun=kick
      }
      s.reversals++
      s.sign*=-1;s.reverse+=51+Math.floor(random(s)*32)
    }
    // Let the first roll gather speed while players find their footing.
    // The bark carries them toward the lip only after the warm-up.
    const speed=age<=0?.55*s.tick/180:Math.max(0,age-12)*.027
    // A held arrow should match the slow opening roll instead of sprinting off the back.
    const stride=.22+(5.6-.22)*Math.min(1,Math.max(0,age-12)/100)
    s.spin+=(s.sign*speed-s.spin)*.16
    s.angle+=s.spin/150
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown){p.hop=24;p.cooldown=48}
      p.pressed=v.a
      if(!p.stun)p.vy+=(v.y*stride-p.vy)*.22
      if(v.y)p.facing=v.y>0?0:Math.PI
      const edge=1.85+deficit(s,p)*.04
      const y=p.y,h=p.height
      if(age<=0){
        const target=(p.start[1]+v.y*.65)*(1-s.tick/180)
        p.y+=(target-p.y)*.16
      }else p.y+=(p.vy+(p.hop?0:s.spin+p.y*1.3))/60
      // Leave the log at the lip instead of snapping down its far side.
      if(Math.abs(p.y)>edge&&p.shield&&p.vy*p.y<0&&Math.abs(p.y)-edge<.012){
        p.shield--;p.vy=-Math.sign(p.y)*5;p.y=Math.sign(p.y)*edge;p.hop=8
      }
      const slipped=Math.abs(p.y)>edge
      if(slipped)p.y=Math.sign(p.y)*edge
      p.height=surface(p.y)+p.hop*(24-p.hop)*.009
      if(slipped){
        const vy=Math.max(4,Math.min(9,Math.abs(p.y-y)*60))
        out(s,p,0,Math.sign(p.y)*vy)
        p.vh=Math.max(-9,Math.min(-3,(p.height-h)*60))
        p.stun=24
      }
    }
    resolve(s,24)
  },
  over:s=>lifeClock(s,s.short?32*60:35*60,33)||decided(s),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(s.round!.rest||s.tick<s.round!.began)return idle
    const effort=.82+.18*noise(s,p,42,9)
    // Change direction only after the visible warning, with time to react.
    const reaction=21+Math.floor(14*noise(s,p,1e6,s.reverse+s.round!.began))
    const soon=untilReverse(s)<jumpWindow-reaction
    return stick(0,(-p.y*3.5+(soon?1:-1)*s.sign*Math.abs(s.spin))*effort/5.6,soon)
  }
}
