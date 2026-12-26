import { deficit, arena,power,speed,idle,noise,result,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { atan2,cos,sin } from '../trig.ts'
import { random } from '../random.ts'
import { bump,distance,run,wall,type Point } from './field.ts'
import { impact } from './contest.ts'
export const goals=[{x:-10,y:0},{x:10,y:0},{x:0,y:-7},{x:0,y:7}]
// Three or four goals share a circular touchline, each the same kick from center.
const three=[{x:-3.5*Math.sqrt(3),y:3.5},{x:3.5*Math.sqrt(3),y:3.5},goals[2]]
const four=[{x:-7,y:0},{x:7,y:0},goals[2],goals[3]]
const two=goals.slice(0,2)
export const pitch=(n:number)=>n===3?three:n===4?four:two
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
  const many=s.ants.length>2
  const angle=many?random(s)*Math.PI*2:0
  Object.assign(s.pea,{x:many?offset*sin(angle):0,y:many?offset*cos(angle):offset,vx:0,vy:0,last:'',angle:0})
  s.ants.forEach((p,i)=>{
    const g=pitch(s.ants.length)[i]
    // A smaller side starts closer to its own goal.
    const cover=deficit(s,p)?.015:0
    const mark=(many?.74:.54)+cover
    p.x=g.x*mark;p.y=g.y*mark
    p.start=[p.x,p.y]
    p.facing=atan2(-p.x,-p.y)
    p.vx=p.vy=p.cooldown=p.dash=p.stun=0
  })
}
function rival(s:Soccer,p:Ant){
  const i=s.ants.indexOf(p)
  return pitch(s.ants.length).filter((_,j)=>j!==i).sort((a,b)=>distance(a,p)-distance(b,p))[0]
}
function play(s:Soccer,p:Ant,x:number,y:number){
  const b=s.pea,d=distance(p,b)
  const reach=2.25+(p.defender?.1:0)+.1*(power(s,p)-1)
  if(d>reach)return
  const dx=(b.x-p.x)/(d||1),dy=(b.y-p.y)/(d||1)
  const approach=(p.vx-b.vx)*dx+(p.vy-b.vy)*dy
  if(p.dash){
    const goal=rival(s,p)
    // With one rival, steer across the goal mouth. Up and down reach
    // the posts even when the player is approaching from the side.
    const direction=stick(x,y)
    const aim=s.ants.length===2
      ?stick(goal.x-b.x,2*direction.y-b.y)
      :x||y?direction:stick(goal.x-b.x,goal.y-b.y)
    const k=(20+Math.max(0,approach)*.24)*(1+.2*(power(s,p)-1))/(Math.hypot(aim.x,aim.y)||1)
    b.vx=aim.x*k;b.vy=aim.y*k;p.dash=0
    impact(s,p,-aim.x,-aim.y,.84)
  }else if(d<1.17+.65*(speed(s,p)-1)&&approach>0){
    b.vx+=dx*approach*1.22;b.vy+=dy*approach*1.22
    if(approach>5)impact(s,p,-dx,-dy,.42)
  }else return
  b.last=p.id
}
export const regulation=20*60,finalWhistle=regulation+5*60
function finished(s:Soccer){
  if(s.tick<regulation)return false
  if(s.tick>=finalWhistle)return true
  const scores=Object.values(s.scores!),top=Math.max(...scores)
  return scores.filter(n=>n===top).length===1
}
export const soccer:MiniGame<Soccer>={
  id:'soccer',name:'Pea Soccer',category:'grab',seconds:regulation/60,overtime:5,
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
      if(v.a&&!p.pressed&&!p.cooldown){p.dash=16+Math.round(4*(power(s,p)-1));p.cooldown=Math.round(31/speed(s,p))}
      p.pressed=v.a
      run(s,p,stick(v.x*1.6,v.y*1.6),6.5/(1+.65*(speed(s,p)-1)))
    }
    const round=s.ants.length>2
    bump(s,round?p=>wall(p,6.42):sideline)
    const b=s.pea
    // Resolve the closer touch first. Alternate exact ties so a contested
    // kick at midfield doesn't always give the same goal the last touch.
    const gap=distance(b,s.ants[0])-distance(b,s.ants[1])
    const first=round?Math.floor(random(s)*s.ants.length):gap===0?s.tick%2:Number(gap>0)
    for(let i=0;i<s.ants.length;i++){
      const p=s.ants[(i+first)%s.ants.length]
      const v=inputs[p.id]??idle
      play(s,p,v.x,v.y)
    }
    b.x+=b.vx/60;b.y+=b.vy/60;b.vx*=.988;b.vy*=.988
    b.angle+=Math.hypot(b.vx,b.vy)/32
    for(const [i,p] of s.ants.entries()){
      const g=pitch(s.ants.length)[i]
      const crossed=round?Math.hypot(b.x,b.y)>=6.5&&distance(b,g)<2.65:
        g.x?b.x*Math.sign(g.x)>=9.5&&Math.abs(b.y)<2.65:b.y*Math.sign(g.y)>=6.5&&Math.abs(b.x)<2.65
      if(crossed&&b.last){
        const scorer=b.last===p.id?s.ants.filter(q=>q!==p).sort((a,b)=>distance(a,g)-distance(b,g))[0].id:b.last
        s.scores![scorer]++;s.scorer=scorer;s.pause=30
        return
      }
    }
    if(round){
      const r=Math.hypot(b.x,b.y)
      if(r>6.5){
        const x=b.x/r,y=b.y/r,v=Math.max(0,x*b.vx+y*b.vy)
        b.x=6.5*x;b.y=6.5*y;b.vx-=1.78*x*v;b.vy-=1.78*y*v
      }
      return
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
