import { alive,deficit,arena,idle,noise,power,result,speed,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { cos,sin } from '../trig.ts'
import { clock } from '../wild.ts'
import { firstRound,paused,resetRound } from './rounds.ts'
import { decided,impact,out,reactions,resolve } from './contest.ts'
import { bump,distance,run,wall } from './field.ts'

export interface Duel extends Arena {
  strike:Record<string,number>
  spent:Record<string,boolean>
}
export const halfArc=.94
export const guarding=(s:Duel,p:Ant)=>p.buffer>=8&&!s.spent[p.id]
export const reach=(s:Duel,p:Ant)=>2.72+.46*(power(s,p)-1)+1.7*(speed(s,p)-1)+(p.defender?.04:0)
  +(s.short?.10*deficit(s,p)*(p.initial-1):0)
function inFront(p:Ant,q:Ant){
  return sin(p.facing)*(q.x-p.x)+cos(p.facing)*(q.y-p.y)>=distance(p,q)*cos(halfArc)
}
const confine=(p:Ant)=>wall(p,6.8)
function bites(s:Duel){
  // Decide all simultaneous hits before knocking anyone out. The closest
  // target in the cone takes the bite. A blocked snap is a miss.
  const hits=new Map<Ant,Ant[]>()
  for(const p of s.ants)if(alive(p)&&s.strike[p.id]===s.tick){
    delete s.strike[p.id]
    const q=s.ants.filter(q=>q!==p&&alive(q)&&distance(p,q)<=reach(s,p)&&inFront(p,q))
      .sort((a,b)=>distance(p,a)-distance(p,b)||a.brain-b.brain)[0]
    p.stun=34
    if(q)hits.set(q,[...hits.get(q)??[],p])
  }
  for(const [q,attackers] of hits){
    attackers.sort((a,b)=>a.brain-b.brain)
    if(guarding(s,q)){
      const i=attackers.findIndex(p=>inFront(q,p))
      if(i>=0){
        s.spent[q.id]=true
        const [p]=attackers.splice(i,1)
        impact(s,p,p.x-q.x,p.y-q.y,.48)
      }
    }
    while(q.shield&&attackers.length){
      q.shield--
      const attacker=attackers.shift()!
      if(alive(attacker))attacker.stun=10
      q.stun=15;q.vx=q.vy=0;delete s.strike[q.id]
      impact(s,q,0,1,.5)
    }
    if(!attackers.length)continue
    for(const p of attackers)if(alive(p))p.stun=10
    const p=attackers[0]
    out(s,q,(q.x-p.x)*2,(q.y-p.y)*2)
  }
}
export const pincer:MiniGame<Duel>={
  id:'pincer',name:'Pincer Duel',category:'outsmart',seconds:25,delayedControls:true,
  howTo:'Bait a miss, then bite.',
  init(fs,seed){
    const s:Duel={...arena(fs,seed,7.5),round:firstRound(),spent:{},strike:{}}
    for(const p of s.ants){
      const scale=s.short?1.3:1.7
      p.x*=scale;p.y*=scale;p.start=[p.x,p.y]
    }
    return s
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,s.short?6:18);s.spent={};s.strike={}}))return
    for(const p of s.ants)if(alive(p)){
      if(p.stun||s.strike[p.id])continue
      const v=inputs[p.id]??idle
      if(!v.a&&p.buffer&&p.buffer<8){
        s.strike[p.id]=s.tick+10
        p.vx=p.vy=p.buffer=0
        continue
      }
      p.buffer=v.a?p.buffer+1:0
      run(s,p,v,(s.short?5.4:4.5)*(guarding(s,p)?.5:1)/Math.sqrt(speed(s,p)))
    }
    bump(s,confine)
    bites(s)
    resolve(s,s.short?18:22)
    if(s.round!.winner)s.lastRoundWinner=s.round!.winner
    if(s.round!.rest)for(const p of s.ants)if(alive(p))p.vx=p.vy=0
  },
  over:s=>s.tick>=clock(s,'pincer',1500)||decided(s),result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(p.stun>14||s.strike[id])return idle
    const q=s.ants.filter(a=>a!==p&&alive(a)).sort((a,b)=>distance(a,p)-distance(b,p))[0]
    if(!q)return idle
    const d=distance(p,q),u=(q.x-p.x)/d,v=(q.y-p.y)/d
    const tactic=noise(s,p,56),side=noise(s,p,92,123)<.5?-1:1
    const punish=q.stun>10||!inFront(q,p)
    if(!inFront(q,p)&&Math.hypot(q.vx,q.vy)>3){
      // Cut across a circling rival's path instead of following its tail.
      const t=Math.min(1,.32+d*.086)
      const dx=(q.x+q.vx*t)*.87-p.x,dy=(q.y+q.vy*t)*.87-p.y
      return stick(dx,dy,Math.hypot(dx-p.vx*.2,dy-p.vy*.2)<2.6&&(s.tick+p.brain)%9<2)
    }
    const block=!s.spent[id]&&!punish&&tactic<.36&&d<6
    if(block)return stick(u,v,true)
    if(guarding(s,q)&&inFront(q,p)&&!punish)return stick(u*.34+v*side,v*.34-u*side)
    const predicted=d+((q.vx-p.vx)*u+(q.vy-p.vy)*v)*.23
    const feint=!punish&&tactic>.60&&d<5.7
    if(feint)return stick(-u+v*side,-v-u*side)
    const snap=predicted<reach(s,p)+.25&&(s.tick+p.brain)%9<2
    if(d>5&&!punish&&tactic>.29)return stick(u+v*side,v-u*side)
    return stick(u,v,snap)
  }
}
