import { alive,arena,idle,noise,power,result,speed,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { cos,sin,atan2 } from '../trig.ts'
import { random } from '../random.ts'
import { clock } from '../wild.ts'
import { firstRound,paused,resetRound } from './rounds.ts'
import { decided,impact,out,reactions } from './contest.ts'
import { bump,distance,run,wall,type Point } from './field.ts'

export interface Seed extends Arena {
  holder:string; blocked:string; unlock:number; popAt:number; rocks:Point[]
  deficit:Record<string,number>
}
// With four starters, leave room for three bursts, two 40-tick
// resets and the final fall, even if every fuse runs its full length.
export const fuse=(s:Arena)=>s.short?[121,154]:[300,s.ants.length===4?465:540]
function serve(s:Seed){
  const [low,high]=fuse(s)
  s.popAt=s.round!.began+low+Math.floor(random(s)*(high-low+1))
  const playing=s.ants.filter(alive)
  s.holder=playing[Math.floor(random(s)*playing.length)].id
  s.blocked='';s.unlock=0
}
function confine(s:Seed,p:Ant){
  if(p.x*p.x+p.y*p.y>(s.radius-.65)**2){wall(p,s.radius-.65);p.vx*=.55;p.vy*=.55}
  for(const c of s.rocks){
    const d=distance(c,p)
    if(d>=1.52)continue
    const x=d?(p.x-c.x)/d:1,y=d?(p.y-c.y)/d:0
    p.x=c.x+x*1.52;p.y=c.y+y*1.52
    const v=Math.min(0,p.vx*x+p.vy*y)
    p.vx-=v*x;p.vy-=v*y
  }
}
function transfer(s:Seed){
  const owner=s.ants.find(p=>p.id===s.holder)!
  let next:Ant|undefined,best=1.34+.65*(power(s,owner)-1)
  for(const q of s.ants)if(q!==owner&&alive(q)&&!(q.id===s.blocked&&s.tick<s.unlock)){
    const d=distance(owner,q)
    if(d<best||d===best&&(!next||q.brain<next.brain)){best=d;next=q}
  }
  if(!next)return
  // Save bark until the seed is hot. This threshold depends only on
  // public age, never the private fuse.
  const block=next.shield&&s.tick-s.round!.began>=(s.short?88:262)
  s.blocked=block?next.id:owner.id
  s.unlock=s.tick+(block?(s.short?36:76):30)
  if(block)next.shield--
  else s.holder=next.id
  owner.dash=next.dash=0
  impact(s,next,next.x-owner.x,next.y-owner.y,.45)
}
export const hot:MiniGame<Seed>={
  id:'hot',name:'Hot Seed',category:'survive',seconds:25,delayedControls:true,
  howTo:'Pass the seed before it pops.',
  init(fs,seed){
    // Three bursts can settle a pair or knock out three of four ants.
    // In a crowd, army size still affects pace and dash recovery.
    const high=Math.max(...fs.map(p=>p.lives))
    const s:Seed={...arena(fs.map(p=>({...p,lives:fs.length>2||p.lives*2<high?1:2})),seed,8),
      round:firstRound(),holder:'',blocked:'',popAt:0,unlock:0,rocks:[],deficit:{}}
    for(const [i,p] of s.ants.entries()){
      p.x*=1.6;p.y*=1.6;p.start=[p.x,p.y]
      p.headStart=fs[i].lives
      s.deficit[p.id]=high-p.headStart
    }
    const start=random(s)*Math.PI*2
    for(let i=0;i<3;i++){
      const a=start+i*Math.PI*2/3
      s.rocks.push({x:3.4*cos(a),y:3.4*sin(a)})
    }
    serve(s)
    return s
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,s.short?6:18);serve(s)}))return
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown){
        p.dash=12;p.cooldown=(s.short?46:65)+(s.short?18:14)*s.deficit[p.id]
        if(v.x||v.y)p.facing=atan2(v.x,v.y)
      }
      p.pressed=v.a
    }
    // Choose the intercept before anyone moves.
    for(const p of s.ants)if(alive(p)&&p.dash&&s.holder===p.id){
      // Round off a near miss when dashing at a moving target.
      const u=sin(p.facing),w=cos(p.facing)
      let best=4,target=p.facing
      for(const q of s.ants)if(q!==p&&alive(q)){
        const x=q.x-p.x,y=q.y-p.y,d=Math.hypot(x,y)
        if(d<best&&x*u+y*w>d*.55){target=atan2(x,y);best=d}
      }
      p.facing+=.32*sin(target-p.facing)
    }
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      const pace=7.5-(s.short?1.14:.49)*Math.min(4,s.deficit[p.id])+(p.defender?(s.short?.35:.06):0)
      run(s,p,p.dash?stick(sin(p.facing),cos(p.facing)):v,
        (s.short?1.4:1)*(p.dash?16:pace)*(p.id===s.holder?1.08+.28*(power(s,p)-1):1)/Math.sqrt(speed(s,p)))
      confine(s,p)
    }
    transfer(s)
    bump(s,p=>confine(s,p))
    if(s.tick>=s.popAt){
      const p=s.ants.find(q=>q.id===s.holder)!
      out(s,p,p.vx*.4,p.vy*.4)
      if(!--p.lives)p.deadAt=s.tick
      s.effects.push({kind:'crumb',tick:s.tick,x:p.x,y:p.y,layer:0})
      s.round!.rest=s.short?16:22
      s.round!.winner=s.ants.filter(alive).length===1?s.ants.find(alive)!.id:''
      if(!s.round!.winner)s.round!.n++
      for(const q of s.ants)if(alive(q))q.vx=q.vy=0
    }
  },
  over:s=>decided(s)||s.tick>=clock(s,'hot',1500),result,
  bot(s,id){
    const p=s.ants.find(q=>q.id===id)!,last=s.pending?.[id]?.at(-1)
    if(s.tick%4&&last)return last
    const chase=s.holder===id
    let q:Ant|undefined,best=Infinity
    for(const other of s.ants)if(other!==p&&alive(other)&&(chase||other.id===s.holder)){
      const d=distance(p,other)+(s.blocked===other.id&&s.unlock>s.tick+14?5:0)
      if(d<best){q=other;best=d}
    }
    if(!q)return idle
    // Lead a moving runner. When escaping, prefer a clear tangent to
    // backing into a stone or reaching the rim without an exit.
    const t=chase?Math.min(.68,.18+best*.065):.32
    const x=p.x+p.vx*.17,y=p.y+p.vy*.17
    let tx=q.x+q.vx*t,ty=q.y+q.vy*t
    const r=Math.hypot(q.x,q.y),cross=q.vx*q.y-q.vy*q.x
    if(chase&&r>3&&Math.abs(cross)>r*5){
      const next=atan2(q.x,q.y)+Math.sign(cross)*Math.min(2.1,Math.abs(cross)*t/(r*r))
      tx=sin(next)*r;ty=cos(next)*r
    }
    const dx=tx-x,dy=ty-y
    const evade=atan2(-dy,-dx)
    const tangent=atan2(x,y)+(noise(s,p,110,16)>.5?1:-1)*Math.PI/2
    const away=best>1.4?atan2(sin(evade)*.45+sin(tangent),cos(evade)*.45+cos(tangent)):evade
    const aim=(chase?atan2(dx,dy):away)+(noise(s,p,24)-.5)*.25
    // When a pursuer has committed to an intercept, step across its line.
    const dodge=!chase&&best<4&&q.vx*dx+q.vy*dy<0
    let value=-Infinity,angle=aim
    for(let i=-4;i<=4;i++){
      const a=aim+i*.48,u=sin(a),v=cos(a)
      let score=cos(a-aim)*4
      if(dodge)score-=Math.abs(u*q.vx+v*q.vy)*.48
      for(const k of [1.3,2.7]){
        const X=x+u*k,Y=y+v*k
        if(X*X+Y*Y>52)score-=chase?.4:1.8
        if(!chase)score+=Math.min(5,Math.hypot(X-tx,Y-ty))*.45
        for(const c of s.rocks)if((X-c.x)**2+(Y-c.y)**2<2.65)score-=6
      }
      if(score>value){value=score;angle=a}
    }
    return stick(sin(angle),cos(angle),!p.cooldown&&best<(chase?5:4)&&noise(s,p,21,89)<.96)
  }
}
