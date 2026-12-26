import { deficit, arena,power,idle,noise,result,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { atan2 } from '../trig.ts'
import { random } from '../random.ts'
import { bump,distance,run,type Point } from './field.ts'
import { impact } from './contest.ts'
export const goals=[{x:-10,y:0},{x:10,y:0},{x:0,y:-7},{x:0,y:7}]
export interface Soccer extends Arena {
  pea:Point&{vx:number;vy:number;last:string;angle:number}
  pause:number;scorer:string
}
function sideline(p:Ant){
  const x=Math.max(-9.42,Math.min(9.42,p.x)),y=Math.max(-6.42,Math.min(6.42,p.y))
  if((p.x-x)*p.vx>0)p.vx=0
  if((p.y-y)*p.vy>0)p.vy=0
  p.x=x;p.y=y
}
function kickoff(s:Soccer){
  const offset=random(s)*4-2
  Object.assign(s.pea,{x:0,y:offset,vx:0,vy:0,last:'',angle:0})
  s.ants.forEach((p,i)=>{
    const g=goals[i]
    // A smaller side starts closer to its own goal.
    const cover=deficit(s,p)?.03:0
    p.x=g.x*(.54+cover);p.y=g.y*(.74+cover);p.start=[p.x,p.y]
    p.facing=atan2(-p.x,-p.y)
    p.vx=p.vy=p.cooldown=p.dash=p.stun=0
  })
}
function rival(s:Soccer,p:Ant){
  const i=s.ants.indexOf(p)
  return goals.slice(0,s.ants.length).filter(g=>g!==goals[i]).sort((a,b)=>distance(a,p)-distance(b,p))[0]
}
function play(s:Soccer,p:Ant,x:number,y:number){
  const b=s.pea,d=distance(p,b)
  if(d>1.95+.38*(power(s,p)-1))return
  const dx=(b.x-p.x)/(d||1),dy=(b.y-p.y)/(d||1)
  const approach=(p.vx-b.vx)*dx+(p.vy-b.vy)*dy
  if(p.dash){
    const goal=rival(s,p)
    const aim=x||y?stick(x,y):stick(goal.x-b.x,goal.y-b.y)
    const k=(21+Math.max(0,approach)*.24)*power(s,p)/(Math.hypot(aim.x,aim.y)||1)
    b.vx=aim.x*k;b.vy=aim.y*k;p.dash=0
    impact(s,p,-aim.x,-aim.y,.84)
  }else if(d<1.17&&approach>0){
    b.vx+=dx*approach*1.22;b.vy+=dy*approach*1.22
    if(approach>5)impact(s,p,-dx,-dy,.42)
  }else return
  b.last=p.id
}
export const regulation=30*60,finalWhistle=regulation+5*60
function finished(s:Soccer){
  if(s.tick<regulation)return false
  if(s.tick>=finalWhistle)return true
  const scores=Object.values(s.scores!),top=Math.max(...scores)
  return scores.filter(n=>n===top).length===1
}
export const soccer:MiniGame<Soccer>={
  id:'soccer',name:'Pea Soccer',category:'grab',seconds:30,overtime:5,
  delayedControls:true,
  howTo:'Kick the pea into a rival’s goal. Guard your own color.',
  init(fs,seed){
    const s={...arena(fs,seed,10,f=>f.lives-1),pea:{x:0,y:0,vx:0,vy:0,last:'',angle:0},pause:0,scorer:''}
    kickoff(s);return s
  },
  step(s,inputs){
    startTick(s)
    if(s.pause){if(!--s.pause)kickoff(s);return}
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown){p.dash=16;p.cooldown=31}
      p.pressed=v.a
      run(s,p,v,7.6)
    }
    bump(s,sideline)
    const b=s.pea
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      play(s,p,v.x,v.y)
    }
    b.x+=b.vx/60;b.y+=b.vy/60;b.vx*=.988;b.vy*=.988
    b.angle+=Math.hypot(b.vx,b.vy)/32
    for(const [i,p] of s.ants.entries()){
      const g=goals[i]
      if((g.x?b.x*Math.sign(g.x)>=9.5&&Math.abs(b.y)<2.65:b.y*Math.sign(g.y)>=6.5&&Math.abs(b.x)<2.65)&&b.last){
        const scorer=b.last===p.id?s.ants.filter(q=>q!==p).sort((a,b)=>distance(a,g)-distance(b,g))[0].id:b.last
        s.scores![scorer]++;s.scorer=scorer;s.pause=30
        return
      }
    }
    if(Math.abs(b.x)>9.5){b.x=Math.sign(b.x)*9.5;b.vx*=-.78}
    if(Math.abs(b.y)>6.5){b.y=Math.sign(b.y)*6.5;b.vy*=-.78}
  },
  result,over:finished,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!,b=s.pea
    if(s.pause)return idle
    const goal=rival(s,p)
    const guarded=s.ants.some(q=>q!==p&&Math.hypot(q.vx,q.vy)<.8&&distance(q,b)<4)
    if((!p.cooldown||guarded&&p.dash)&&distance(p,b)<2.62){
      const miss=(noise(s,p,30)-.5)*5
      return stick(goal.x-b.x+(goal.y?miss:0),goal.y-b.y+(goal.x?miss:0),true)
    }
    const aim=stick(b.x-p.x+b.vx*.13,b.y-p.y+b.vy*.13)
    const pace=.38+.62*noise(s,p,440)
    return {x:aim.x*pace,y:aim.y*pace,a:false}
  }
}
