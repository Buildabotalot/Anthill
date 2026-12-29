import { alive,arena,deficit,idle,noise,power,result,speed,startTick,type Ant,type Arena,type Input,type MiniGame } from '../mini.ts'
import { atan2,cos,sin } from '../trig.ts'
import { clock } from '../wild.ts'
import { firstRound,paused,resetRound } from './rounds.ts'
import { decided,impact,out,reactions,resolve } from './contest.ts'

export const recharge=240
const sapWidth=.21,duration=35
// Trail coordinates are hundredths of a unit. Keep one point every two
// ticks, so even a long round fits in an ordinary room snapshot.
export interface Trails extends Arena { paths:Record<string,number[]> }
const pace=(s:Trails)=>s.short?9.5:5.4
const reach=.63,hopTicks=20
const turn=(s:Trails,p:Ant)=>.02*pace(s)*(p.speed+(speed(s,p)-p.speed)*.5)
export const widthOf=(s:Trails,p:Ant)=>sapWidth+.18*(p.power-1)+.18*(power(s,p)-p.power)

function marks(s:Trails){
  s.paths={}
  for(const p of s.ants){
    s.paths[p.id]=[Math.round(p.x*100),Math.round(p.y*100)]
    p.facing=atan2(-p.x,-p.y)+1.35
  }
}
function steer(facing:number,v:Input,rate:number){
  if(v.x*v.x+v.y*v.y<.04)return facing
  const delta=atan2(v.x,v.y)-facing
  return facing+Math.max(-rate,Math.min(rate,atan2(sin(delta),cos(delta))))
}
// Distance from the ant to a continuous strand, including its end caps.
// Ignore only the fresh length still under this ant's own abdomen.
function touches(s:Trails,p:Ant,x:number,y:number,limit:number,own=limit){
  for(const q of s.ants){
    const width=q===p?own:limit+widthOf(s,q)-sapWidth
    const path=s.paths[q.id],end=path.length-(q===p?2*Math.ceil(24/pace(s)):0)
    for(let k=2;k<end;k+=2){
      const dx=x-path[k]*.01,dy=y-path[k+1]*.01
      if(Math.abs(dx)>width+.35||Math.abs(dy)>width+.35)continue
      const u=(path[k-2]-path[k])*.01,v=(path[k-1]-path[k+1])*.01
      const t=Math.max(0,Math.min(1,(dx*u+dy*v)/(u*u+v*v||1)))
      if((dx-t*u)**2+(dy-t*v)**2<=width*width)return true
    }
  }
  return false
}
export const sap:MiniGame<Trails>={
  id:'sap',name:'Sap Trails',category:'outsmart',seconds:duration,delayedControls:true,
  howTo:"Don't touch the sap. Cut your rival off.",
  init(fs,seed){
    const s:Trails={...arena(fs,seed,8),round:firstRound(),paths:{}}
    for(const p of s.ants){
      p.x*=1.49;p.y*=1.49;p.start=[p.x,p.y]
    }
    marks(s)
    return s
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,s.short?10:24);marks(s)}))return
    const age=s.tick-s.round!.began
    // Lay every strand before checking any hit. Two crossing ants can
    // knock each other out on the same tick, regardless of seat order.
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      p.facing=steer(p.facing,v,turn(s,p))
      p.vx=pace(s)*sin(p.facing);p.vy=pace(s)*cos(p.facing)
      p.x+=p.vx/60;p.y+=p.vy/60
      if(v.a&&!p.pressed&&!p.cooldown){
        p.hop=hopTicks;p.cooldown=recharge
      }
      p.pressed=v.a
      const u=p.hop/hopTicks
      p.height=4.6*u*(1-u)
      if(age%2===0)s.paths[p.id].push(Math.round(p.x*100),Math.round(p.y*100))
    }
    for(const p of s.ants)if(alive(p)){
      // A smaller army can graze a little closer. On the short clock
      // even a single fall can decide a fight between two large armies.
      const grace=.018*(s.short?p.initial:1)*deficit(s,p)+(p.defender?.009:0)+.2*(speed(s,p)-p.speed)
      const edge=p.x*p.x+p.y*p.y>=s.radius*s.radius
      if(!edge&&(p.hop||p.safe||!touches(s,p,p.x,p.y,reach-grace)))continue
      if(!edge&&p.shield){
        p.shield--;p.safe=12;impact(s,p,p.vx,p.vy,.5)
      }else out(s,p,-p.vx*.3,-p.vy*.3)
    }
    resolve(s,s.short?12:22)
    // Only a completed round counts. A replay never changes the tiebreak.
    if(s.round!.winner)s.lastRoundWinner=s.round!.winner
    if(s.round!.rest)for(const p of s.ants)if(alive(p))p.vx=p.vy=0
  },
  over:s=>s.tick>=clock(s,'sap',duration*60)||decided(s),
  result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const queued=s.pending?.[id],last=queued?.at(-1)
    if(last&&s.tick%5)return last
    // Plan from where our already-committed steering will take us.
    // Only the rival's present heading is known.
    let x=p.x,y=p.y,angle=p.facing
    const d=pace(s)/60,rate=turn(s,p)
    if(queued)for(const v of queued){
      angle=steer(angle,v,rate)
      x+=sin(angle)*d;y+=cos(angle)*d
    }
    let target=Infinity,tx=0,ty=0,threat=false
    for(const q of s.ants)if(q!==p&&alive(q)){
      const distance=(x-q.x)**2+(y-q.y)**2
      if(distance<target){
        target=distance
        const r=Math.hypot(q.x,q.y)
        const across=q.vx*q.y-q.vy*q.x
        if(r>2&&Math.abs(across)>r*pace(s)*.84){
          // Cut across the chord instead of chasing a runner round the rim.
          const intercept=atan2(q.x,q.y)+Math.sign(across)*(.84+Math.sqrt(distance)*.42/r)
          tx=sin(intercept)*(r+.65);ty=cos(intercept)*(r+.65)
        }else{
          tx=q.x+q.vx*.6;ty=q.y+q.vy*.6
        }
        threat=(x-q.x-q.vx*.26)**2+(y-q.y-q.vy*.26)**2<3.4
      }
    }
    const bestAim=atan2(tx-x,ty-y)
    let score=-Infinity,choice=idle
    const error=noise(s,p,30,410)
    const rivals=s.ants.filter(q=>q!==p&&alive(q))
    const horizon=Math.round(3.4/d)
    for(let i=-3;i<=3;i++){
      const goal=angle+.55*i
      let a=angle,u=x,v=y,hop=false,clear=0
      for(let k=1;k<=horizon;k++){
        a+=Math.max(-rate,Math.min(rate,goal-a))
        u+=d*sin(a);v+=d*cos(a)
        if(k%3!==1)continue
        if(u*u+v*v>(s.radius-.32)**2)break
        // Leave room for both bodies at the crossing, even if the
        // rival turns during our reaction time.
        if(k>p.hop-13&&rivals.some(q=>(u-q.x-q.vx*k/60)**2+(v-q.y-q.vy*k/60)**2<2.2))break
        if(k>p.hop-13&&touches(s,p,u,v,.75,1.24)){
          if(k>15||p.cooldown>13||error<.13)break
          hop=true
        }
        clear=k
      }
      // Prefer an exit with room to turn either way after the cut.
      const open=clear>=horizon-2?[-1,1].filter(side=>{
        const ox=u+side*cos(a)*1.4,oy=v-side*sin(a)*1.4
        return ox*ox+oy*oy<54&&!touches(s,p,ox,oy,1.05)
      }).length:0
      const value=open*3+clear+cos(goal-bestAim)*8-(u*u+v*v)*.035-(hop?6:0)+noise(s,p,15,70+i)*4
      if(value>score){score=value;choice={x:sin(goal),y:cos(goal),a:hop||threat&&error>.5&&p.cooldown<=13}}
    }
    return choice
  }
}
