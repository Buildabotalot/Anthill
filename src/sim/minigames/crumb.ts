import { arena,lead, power, size, speed, idle, noise, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { bump,distance,run,type Point } from './field.ts'
import { impact } from './contest.ts'

interface Crumb extends Point {value:number;ready:number}
export interface Rush extends Arena {food:Crumb[];bags:Record<string,number[]>}
const edge=(n:number)=>Math.max(-9.4,Math.min(9.4,n))
function spawn(s:Rush){
  const gold=s.tick===900
  s.food.push({x:gold?0:4.6*random(s)-2.3,y:gold?0:4.6*random(s)-2.3,value:gold?3:1,ready:s.tick})
}
function spill(s:Rush,a:Ant,b:Ant){
  if(!a.dash||b.safe)return
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
  if(b.shield&&s.bags[b.id].length){b.shield--;b.safe=25;return}
  const force=12*power(s,a)/(b.mass??1)
  b.vx=force*dx/d;b.vy=force*dy/d;b.stun=8;b.safe=25
  impact(s,b,dx,dy)
  for(const value of s.bags[b.id]){
    const t=6.28*random(s)
    s.food.push({value,x:edge(b.x+cos(t)*1.45),y:edge(b.y+sin(t)*1.45),ready:s.tick+9})
  }
  s.bags[b.id]=[]
}
export const crumb:MiniGame<Rush>={
  id:'crumb',name:'Crumb Rush',category:'grab',seconds:30,
  delayedControls:true,
  howTo:'Carry up to three crumbs back to your corner. Bump rivals to steal theirs.',
  init(fs,seed){
    const s:Rush={...arena(fs,seed,10,f=>f.lives-1+2*Number(lead(fs,f)>=2)),food:[],bags:{}}
    s.ants.forEach((p,i)=>{
      p.x=i%2?8:-8;p.y=i===1||i===2?-8:8;p.start=[p.x,p.y]
      s.bags[p.id]=[]
    })
    for(let i=0;i<12;i++)spawn(s)
    return s
  },
  step(s,inputs){
    startTick(s)
    if(s.tick%60===0)spawn(s)
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown&&!p.stun){p.cooldown=60;p.dash=11}
      p.pressed=v.a
      run(s,p,v,p.dash?16:9*(1-.12*s.bags[p.id].length/size(s,p))/(1+.28*(speed(s,p)-1)))
    }
    bump(s)
    for(const a of s.ants)if(a.dash)for(const b of s.ants)if(b!==a&&distance(a,b)<2.6+1.65*(power(s,a)-1))spill(s,a,b)
    for(const p of s.ants){
      p.x=edge(p.x);p.y=edge(p.y)
      const bag=s.bags[p.id]
      if(bag.length&&Math.hypot(p.x-p.start[0],p.y-p.start[1])<1.65){
        for(const value of bag)s.scores![p.id]+=value
        bag.length=0
      }
    }
    for(let i=s.food.length-1;i>=0;i--){
      const c=s.food[i]
      if(c.ready>s.tick)continue
      let best=.94,winner:Ant|undefined
      for(const p of s.ants){
        if(s.bags[p.id].length===3||p.stun)continue
        const d=((p.x-c.x)**2+(p.y-c.y)**2)/size(s,p)**2
        if(d<best){best=d;winner=p}
      }
      if(winner){s.bags[winner.id].push(c.value);s.food.splice(i,1)}
    }
  },
  over:s=>s.tick>=1800,result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!,bag=s.bags[id]
    let target:Point={x:p.start[0],y:p.start[1]},best=Infinity
    // Its controls lag, so it steers from where it will be by then.
    const me={x:p.x+p.vx*.21,y:p.y+p.vy*.21},home=distance(me,target)
    if(bag.length<3&&(!bag.length||home>2.8)&&!bag.includes(3)){
      const bias=noise(s,p,90)
      for(const c of s.food){
        const d=distance(me,c)/c.value+(c.x*c.y>0?bias:0)
        if(d<best&&(!bag.length||d<home+2)){best=d;target=c}
      }
    }
    // Knock over a loaded rival nearby, unless its own bag is full.
    let rush=false
    if(!p.cooldown&&bag.length<3)for(const q of s.ants){
      const d=distance(me,q)
      if(q!==p&&s.bags[q.id].length&&!q.safe&&d<5){target={x:q.x+q.vx*.15,y:q.y+q.vy*.15};rush=d<3.4}
    }
    const u=stick((target.x-me.x)/.8,(target.y-me.y)/.8,rush)
    const pace=.92+.08*noise(s,p,900)
    return {x:u.x*pace,y:u.y*pace,a:rush}
  }
}
