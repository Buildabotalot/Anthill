import { clock } from '../wild.ts'
import { clinched } from './clinch.ts'
import { arena,lead, power, size, speed, idle, noise, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { bump,distance,run,type Point } from './field.ts'
import { impact } from './contest.ts'

interface Crumb extends Point {value:number;ready:number}
type Carrier=Point&{vx:number;vy:number;id:string;safe:number;loaded:boolean}
export interface Rush extends Arena {food:Crumb[];bags:Record<string,number[]>;runTicks:Record<string,number>;sightings?:Carrier[][]}
const edge=(n:number)=>Math.max(-9.4,Math.min(9.4,n))
function fence(p:Ant){
  const x=edge(p.x),y=edge(p.y)
  if((p.x-x)*p.vx>0)p.vx=0
  if((p.y-y)*p.vy>0)p.vy=0
  p.x=x;p.y=y
}
export const end=(s:Arena)=>clock(s,'crumb',1800)
function spawn(s:Rush){
  const gold=s.tick===end(s)/2
  s.food.push({x:gold?0:4.6*random(s)-2.3,y:gold?0:4.6*random(s)-2.3,value:gold?3:1,ready:s.tick})
}
// Sweep the two runs before separation changes their velocities. A
// carrier running into a motionless or retreating ant keeps the bag.
function tackle(s:Rush,a:Ant,b:Ant){
  const dx=(b.vx-a.vx)/60,dy=(b.vy-a.vy)/60
  const x=b.x-a.x-dx,y=b.y-a.y-dy
  if(a.stun||x*a.vx+y*a.vy<=0||x*dx+y*dy>=0)return false
  const t=Math.min(1,-(x*dx+y*dy)/(dx*dx+dy*dy))
  return Math.hypot(x+t*dx,y+t*dy)<=1.44+.6*Math.min(.3,power(s,a)-1)
}
function spill(s:Rush,a:Ant,b:Ant){
  if(!a.dash||b.safe)return
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1
  const force=12*(1+.65*(power(s,a)-1))/(b.mass??1)
  b.vx=force*dx/d;b.vy=force*dy/d;b.stun=8;b.safe=25
  impact(s,b,dx,dy)
  if(b.shield&&s.bags[b.id].length){b.shield--;b.stun=2;return}
  for(const value of s.bags[b.id]){
    const t=6.28*random(s)
    s.food.push({value,x:edge(b.x+cos(t)*1.45),y:edge(b.y+sin(t)*1.45),ready:s.tick+9})
  }
  s.bags[b.id]=[]
}
export const crumb:MiniGame<Rush>={
  id:'crumb',name:'Crumb Rush',category:'grab',seconds:30,
  howTo:'Carry up to three crumbs back to your base. Bump rivals to steal theirs.',
  init(fs,seed){
    const wild=fs.some(f=>f.id==='wild')
    const s:Rush={...arena(fs,seed,10,f=>f.lives-1+Number(!wild&&lead(fs,f)>=2)),food:[],bags:{},runTicks:{}}
    s.ants.forEach((p,i)=>{
      p.x=i%2?8:-8;p.y=i===1||i===2?-8:8
      if(fs.length===3){
        const a=i*2*Math.PI/3
        p.x=9*sin(a);p.y=9*cos(a)
      }
      p.start=[p.x,p.y]
      s.bags[p.id]=[]
      s.runTicks[p.id]=0
    })
    for(let i=0;i<12;i++)spawn(s)
    return s
  },
  step(s,inputs){
    startTick(s)
    // See other carriers a fifth of a second late, but feel a full load immediately.
    const frames=s.sightings??=[]
    if(s.tick%3===1){
      frames.push(s.ants.map(({id,x,y,vx,vy,safe})=>({id,x,y,vx,vy,safe,loaded:!!s.bags[id].length})))
      if(frames.length>5)frames.shift()
    }
    if(s.tick%60===0)spawn(s)
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown&&!p.stun){p.cooldown=60;p.dash=11}
      p.pressed=v.a
      // Build speed over a fifth of a second on a straight run. Small
      // corrections keep the run going. A turn, stop or hit resets it.
      const dir=stick(v.x,v.y)
      const tilt=Math.hypot(dir.x,dir.y)
      const forward=dir.x*sin(p.facing)+dir.y*cos(p.facing)
      const running=!p.stun&&tilt>.5&&forward>=.999*tilt
      const ticks=s.runTicks[p.id]=running?Math.min(12,s.runTicks[p.id]+1):0
      const pace=p.dash?16:(6+ticks/2)*(1-.12*s.bags[p.id].length/size(s,p))
      const extra=speed(s,p)-1
      run(s,p,dir,pace/(1+(extra>.2?.69:.78)*extra))
    }
    const hits:[Ant,Ant][]=[]
    for(const a of s.ants)if(a.dash)for(const b of s.ants)if(b!==a&&tackle(s,a,b))hits.push([a,b])
    bump(s,fence)
    for(const [a,b] of hits)spill(s,a,b)
    for(const p of s.ants){
      const bag=s.bags[p.id]
      if(bag.length&&Math.hypot(p.x-p.start[0],p.y-p.start[1])<1.95){
        for(const value of bag)s.scores![p.id]+=value
        bag.length=0
      }
    }
    for(let i=s.food.length-1;i>=0;i--){
      const c=s.food[i]
      if(c.ready>s.tick)continue
      let best=2,winner:Ant|undefined
      for(const p of s.ants){
        if(s.bags[p.id].length===3||p.stun)continue
        const d=((p.x-c.x)**2+(p.y-c.y)**2)/(1+.18*(size(s,p)-1))
        if(d<best){best=d;winner=p}
      }
      if(winner){s.bags[winner.id].push(c.value);s.food.splice(i,1)}
    }
  },
  over(s){
    if(s.tick>=end(s))return true
    // Every bag could spill. A crumb spawned on the last tick cannot
    // be banked, since deposits run before pickups. Gold is worth three.
    let stock=end(s)/60-1-Math.floor(s.tick/60)+(s.tick<end(s)/2?2:0)
    for(const c of s.food)if(c.ready<end(s))stock+=c.value
    for(const p of s.ants)for(const v of s.bags[p.id])stock+=v
    return clinched(s,(_p,_i,n)=>n+Math.min(stock,3*(end(s)-s.tick)+2))
  },result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!,bag=s.bags[id]
    const home={x:p.start[0],y:p.start[1]}
    const banking=bag.length===3||bag.includes(3)||bag.length&&s.tick+distance(p,home)*7+40>=end(s)
    let target:Point=home,best=Infinity
    if(!banking)for(const c of s.food){
      if(c.ready+12>s.tick)continue
      const d=distance(p,c)/c.value+.01*noise(s,p,60,Math.round(c.x*513+c.y*241))
      if(d<best){target=c;best=d}
    }
    let rush=banking&&distance(p,home)>4
    let closest=3.5
    if(!banking&&!p.cooldown&&s.sightings?.length===5)for(const [i,q] of s.sightings[0].entries()){
      if(q.id===id||q.safe>12||!q.loaded)continue
      const next={x:q.x+q.vx*.32,y:q.y+q.vy*.32}
      const d=distance(p,next)+.01*noise(s,p,60,i)
      if(d<closest){target=next;rush=true;closest=d}
    }
    const pace=.62+.2*noise(s,p,900)
    const u=stick(target.x-p.x,target.y-p.y,!!rush)
    return {x:u.x*pace,y:u.y*pace,a:u.a}
  }
}
