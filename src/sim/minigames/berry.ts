import { clock } from '../wild.ts'
import { lifeClock } from './clinch.ts'
import { deficit, alive, arena, speed, idle, noise, result, startTick, stick, type Ant, type Arena, type MiniGame } from '../mini.ts'
import { atan2, cos, sin } from '../trig.ts'
import { firstRound, paused, resetRound } from './rounds.ts'
import { decided, impact, out, reactions, resolve } from './contest.ts'
import { bump, distance, run, wall, type Point } from './field.ts'

interface Shot extends Point {from:Point;age:number;id:string}
export interface Berry extends Arena { laps?:Record<string,number>;passing?:Record<string,number>;shots:Shot[];cubes:(Point&{hp:number})[]}
const sugar=()=>[-3.9,3.9].flatMap(x=>[-3.9,3.9].map(y=>({x,y,hp:3})))
function keepIn(s:Berry,p:Ant){
  wall(p,7.35)
  for(const c of s.cubes)if(c.hp&&distance(p,c)<1.57){
    const d=distance(p,c)||1
    p.x=c.x+(p.x-c.x)*1.57/d;p.y=c.y+(p.y-c.y)*1.57/d
  }
}
export const flight=32,splash=1.75
const duration=22*60
export function aim(p:Point&{facing:number;buffer:number}){
  const r=1.7+Math.min(48,p.buffer)*.245
  const end={x:p.x+r*sin(p.facing),y:p.y+r*cos(p.facing)}
  const scale=Math.max(1,Math.hypot(end.x,end.y)/7.6)
  return {x:end.x/scale,y:end.y/scale}
}
export function arc(b:Shot){
  const u=b.age/flight
  return {x:b.from.x*(1-u)+b.x*u,y:b.from.y*(1-u)+b.y*u,h:(1-u)*(.85+11*u)+.24}
}
export const berry:MiniGame<Berry>={
  id:'berry',name:'Berry Fight',category:'shoot',seconds:duration/60,overtime:3,
  delayedControls:true,
  howTo:'Aim locks on. Hold for distance and release. All safe for 3 seconds.',
  init(fs,seed){
    const s=arena(fs,seed,8)
    s.ants.forEach((p,i)=>{
      const a=i*2*Math.PI/fs.length
      p.safe=180;p.x=sin(a)*5;p.y=cos(a)*5;p.start=[p.x,p.y];p.facing=a+Math.PI
    })
    return {...s,shots:[],cubes:sugar(),round:firstRound()}
  },
  step(s,inputs){
    startTick(s);reactions(s)
    if(paused(s,()=>{resetRound(s,20);delete s.laps;delete s.passing;s.cubes=sugar();s.shots=[]}))return
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      if(v.a&&!p.cooldown)p.buffer=Math.min(48,p.buffer+1)
      run(s,p,p.buffer&&!v.a?idle:v,(p.buffer?3.6+.85*deficit(s,p):8.5)/Math.sqrt(speed(s,p)))
    }
    bump(s,p=>keepIn(s,p))
    // A sustained run around the center is predictable. Forget the
    // pattern when the runner reverses, brakes or starts a throw.
    const laps=s.laps??={}
    for(const p of s.ants){
      const across=(p.x*p.vy-p.y*p.vx)/Math.max(1,Math.hypot(p.x,p.y))
      const last=laps[p.id]??0
      laps[p.id]=p.buffer||Math.abs(across)<5?0:Math.sign(across)+(across*last>0?last:0)
      const passing=s.passing??={}
      if(Math.abs(laps[p.id])>=36&&s.tick-s.round!.began>(s.round!.n===1?165:36))passing[p.id]=s.tick+65
      if(p.buffer)delete passing[p.id]
    }
    for(const p of s.ants)if(alive(p)){
      const v=inputs[p.id]??idle
      // Strafing shouldn't turn the throw away from the other ant. With
      // several targets, aim at the one nearest the direction held.
      if(p.buffer&&v.a){
        let best=-Infinity
        const facing=p.facing
        let priority=-1
        for(const q of s.ants)if(q!==p&&alive(q)){
          const dx=q.x-p.x,dy=q.y-p.y
          const dot=(dx*sin(facing)+dy*cos(facing))/(distance(p,q)||1)
          const tie=noise(s,p,1e6,q.brain)
          if(dot>best+1e-5||Math.abs(dot-best)<=1e-5&&tie>priority){
            p.facing=atan2(dx,dy);best=dot;priority=tie
          }
        }
      }
      if(!v.a&&p.buffer){
        s.shots.push({...aim(p),from:{x:p.x,y:p.y},age:0,id:p.id})
        p.buffer=0;p.cooldown=22-3*deficit(s,p)
      }
    }
    s.shots=s.shots.filter(b=>{
      b.age++
      const pos=arc(b)
      if(pos.h<1.85)for(const c of s.cubes)if(c.hp&&distance(c,pos)<1.18){
        c.hp--;s.effects.push({kind:'crumb',tick:s.tick,x:c.x,y:c.y,layer:0});return false
      }
      if(b.age<flight)return true
      s.effects.push({kind:'crumb',tick:s.tick,x:b.x,y:b.y,layer:0})
      for(const p of s.ants)if(alive(p)&&b.id!==p.id){
        const d=distance(p,b)
        if(d>=splash)continue
        if(p.safe||p.shield&&d>splash-.25){if(!p.safe)p.shield--;impact(s,p,b.x-b.from.x,b.y-b.from.y);continue}
        out(s,p,b.x-b.from.x,b.y-b.from.y)
      }
      return false
    })
    resolve(s)
  },
  over(s){
    if(decided(s))return true
    const end=clock(s,'berry',duration)
    if(s.tick<end)return lifeClock(s,end,40)
    // A tie at the bell gets a final throw. Keep the defender's
    // tiebreak if neither side can land it.
    const best=Math.max(...s.ants.map(p=>p.lives))
    return s.tick>=end+180||s.ants.filter(p=>p.lives===best).length===1
  },result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const q=s.ants.filter(a=>alive(a)&&a!==p).sort((a,b)=>{
      const gap=distance(a,p)-distance(b,p)
      return Math.abs(gap)>.01?gap:noise(s,p,60,a.brain)-noise(s,p,60,b.brain)
    })[0]
    if(!q||s.round!.rest||s.round!.ready)return idle
    // Save the rapid volleys for a large deficit. One life less
    // should not let the bot throw four ticks earlier every cycle.
    const gap=deficit(s,p),cadence=48-gap*gap
    const age=s.tick-s.round!.began-(s.round!.n===1?130:0)-Math.floor(24*noise(s,p,1e6,s.round!.began+73))
    // The shared input queue adds 12–15 ticks after the lob is visible.
    // Decide once per throw, then sidestep without tracking a hidden target.
    const lob=s.shots.find(b=>b.id!==id&&distance(b,p)<splash+.65)
    if(lob){
      const roll=noise(s,p,1e6,s.tick-lob.age+891)
      if(roll<.68+.05*gap){
        const x=lob.x-lob.from.x,y=lob.y-lob.from.y
        const side=(p.y-lob.y)*x-(p.x-lob.x)*y
        const sign=Math.abs(side)>.15?Math.sign(side):roll<.34?1:-1
        return stick(-y*sign-p.x*.36,x*sign-p.y*.36,age>=0&&age%cadence<Math.round((distance(p,q)-1.7)/.245))
      }
    }
    if(age<0)return stick(-p.y,p.x)
    const lap=s.laps?.[q.id]??0
    if(s.tick<(s.passing?.[q.id]??0)){
      // Wait on the open stretch between two sugar cubes. Allow for
      // reaction and flight, then lob just short of the incoming runner.
      const [x,y]=p.start,wide=Math.abs(x)>Math.abs(y)
      const rim=Math.min(7.15,Math.max(5.65,Math.hypot(q.x,q.y)))
      const dx=(wide?Math.sign(x)*rim:0)-p.x,dy=(wide?0:Math.sign(y)*rim)-p.y
      if(Math.hypot(dx,dy)>.75)return stick((dx-p.vx*.24)*.42,(dy-p.vy*.24)*.42)
      if(Math.abs(lap)<24)return idle
      const gap=atan2((q.x*p.y-q.y*p.x)*Math.sign(lap),p.x*q.x+p.y*q.y)
      const arc=gap*Math.max(4.3,Math.hypot(q.x,q.y))
      return stick(0,0,arc>7.6&&arc<8.05)
    }
    const cycle=Math.floor(age/cadence),u=age%cadence
    const side=noise(s,p,1e6,s.round!.began+cycle*79)
    const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)
    const drift=(noise(s,p,1e6,s.round!.began+cycle*73+1)-.5)*.48
    const time=Math.max(2,Math.round((d-1.7)/.28+(side-.5)*10))
    if(u<time)return stick(dx+dy*drift,dy-dx*drift,true)
    if(u<time+2)return idle
    const sign=side<.5?1:-1
    return stick(-dy*sign-p.x*.55,dx*sign-p.y*.55)
  }
}
