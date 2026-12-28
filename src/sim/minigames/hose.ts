import { lifeClock } from './clinch.ts'
import { deficit, alive, arena, idle, noise, result, startTick, type Arena, type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { atan2,cos,sin } from '../trig.ts'
import { firstRound, paused, resetRound } from './rounds.ts'
import { decided, out, reactions, resolve } from './contest.ts'

export interface Hose extends Arena { angle:number; rate:number; direction:number; surge:number }
const half=Math.PI
function serve(s:Hose){
  s.direction=random(s)<.5?-1:1
  const opening=s.round!.n===1
  s.angle=opening?-half/2:-s.direction*(s.ants.length===2?1.92:2.87)
  s.rate=opening?.002:.035
  s.surge=.043+random(s)*.034
  s.ants.forEach((p,seat)=>{
    const i=s.ants.length>2?(seat+s.round!.n-1)%s.ants.length:seat
    // Stagger the marks slightly, so one end always reaches an ant first.
    const a=opening&&s.ants.length>2?[-.5,half+.19,.5,half-.19][i]:
      i*2*half/s.ants.length+(i%2?.1:-.1)+(i>=2?.2:0)
    p.x=4.5*cos(a);p.y=4.5*sin(a);p.start=[p.x,p.y]
    p.facing=atan2(p.y*s.direction,-p.x*s.direction)
  })
}
export const hose:MiniGame<Hose>={
  id:'hose',name:'Hose Whip',category:'survive',seconds:20,overtime:15,
  howTo:'Jump just before the hose sweeps under you. Watch its speed.',
  init(fs,seed){
    const s={...arena(fs,seed,7),round:firstRound(),angle:0,rate:0,direction:1,surge:0}
    serve(s);return s
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,12);serve(s)}))return
    const old=s.angle
    s.angle+=s.rate*s.direction
    // At three seconds the arm has travelled only 1.05 radians. Even
    // the nearest starting mark is more than 1.07 radians away.
    if(s.tick<=180)s.rate=.002+s.tick*s.tick*.00000036
    else if(s.tick<217)s.rate+=.0011
    else{
      if((s.tick-s.round!.began)%93===0)s.surge=.038+random(s)*.052
      s.rate+=(s.surge-s.rate)*.046
    }
    for(const p of s.ants)if(alive(p)){
      const a=(inputs[p.id]??idle).a
      if(a&&!p.pressed&&!p.cooldown){p.hop=26;p.cooldown=31}
      p.pressed=a
      p.height=p.hop*(26-p.hop)*.009
      const side=(t:number)=>p.x*sin(t)-p.y*cos(t)
      const before=side(old),after=side(s.angle)
      if(before*after>0)continue
      // Sample the jump at the instant the rotating arm crosses the mark.
      const h=p.hop+after/(after-before)
      // Cap the clearance at 1.40, a little below the 1.52 jump peak.
      const rise=Math.min(.72,Math.max(0,s.tick-s.round!.began-80)*.007)
      const clearance=.68+rise-(p.defender?.006:0)-deficit(s,p)*.012
      if(h*(26-h)*.009<clearance){
        if(p.shield&&h*(26-h)*.009>clearance-.038){p.shield--;p.safe=12}
        else out(s,p,-p.y*s.direction,p.x*s.direction)
      }
    }
    resolve(s)
  },
  result,over:s=>lifeClock(s,s.short?26*60:35*60,32)||decided(s),
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(p.hop>10||s.round!.rest||s.round!.ready)return idle
    const angle=(atan2(p.y,p.x)-s.angle)*s.direction
    const lap=Math.ceil(angle/half)
    const gap=angle-(lap-1)*half
    const lead=13+(noise(s,p,1e6,lap*107+s.round!.began)-.5)*14
    return {x:0,y:0,a:gap<=s.rate*lead&&gap>s.rate*(lead-2.5)}
  }
}
