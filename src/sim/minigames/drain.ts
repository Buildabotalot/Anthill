import { clock } from '../wild.ts'
import { arena, power, speed, idle, noise, result,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { impact } from './contest.ts'
import { run } from './field.ts'
export interface Drain extends Arena { ledges:number[];best:Record<string,number>;water:number;drops:{x:number,h:number}[] }
export const rim=8
export const width=3.45,leafWidth=1.02
// A narrow leaf on the far side of every other landing springs the ant
// to the level above. Both routes meet again at the next even ledge.
export function leaf(s:Drain,k:number){
  if(k<1||k>=rim||k%2===0)return
  return s.ledges[k-1]-Math.sign(s.ledges[k])*6.3
}
// A jump clears one ledge. Even with washout protection a submerged ant
// can't use flooded steps to jump all the way up from the pipe floor.
export function stranded(s:Drain,p:Ant){
  return s.water>=2*Math.min(rim,p.layer+1)
}
export function flooded(s:Drain){
  return s.ants.every(p=>stranded(s,p))
}
const floodTime=2+(-.32+Math.sqrt(.32**2+4*.019*(2*rim+1)))/(2*.019)
// How long a smaller army waits at the bottom, in ticks.
const stagger=(gap:number)=>gap?gap*6+2:0
export const drain:MiniGame<Drain>={
  id:'drain',name:'Drain Climb',category:'race',seconds:Math.ceil(floodTime*60)/60,
  howTo:'Jump to wide ledges or land on a small leaf to bounce up two.',
  init(fs,seed){
    const s=arena(fs,seed,9,()=>0),best=Math.max(...fs.map(f=>f.lives))
    const ledges=[0]
    for(let i=1;i<=rim;i++)ledges.push((i%4===0?0:i%4<2?1:-1)*(3+random(s)*1.05))
    s.ants.forEach((p,i)=>{
      p.x=(i-(fs.length-1)/2)*1.8;p.y=i*.32
      p.cooldown=stagger(best-p.initial)
    })
    return {...s,ledges,best:{...s.scores},drops:[],water:-1}
  },
  step(s,inputs){
    startTick(s)
    const t=Math.max(0,s.tick/60-2)
    s.water=Math.min(2*rim,-1+.32*t+.019*t*t)
    if(s.tick%83===0)s.drops.push({x:random(s)*12-6,h:rim*2+2})
    for(const d of s.drops)d.h-=.23
    s.drops=s.drops.filter(d=>d.h>0)
    for(const p of s.ants){
      if(p.cooldown)continue
      if(p.drop){
        // Slide back two ledges over the half-second washout.
        p.height+=(2*p.layer-p.height)/p.drop
        p.x+=(s.ledges[p.layer]-p.x)/p.drop
        s.scores![p.id]=p.height
        continue
      }
      if(stranded(s,p))continue
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed){
        if(p.vh){p.hop=40;p.buffer=0}
        else if(!p.hop)p.buffer=14
      }
      p.pressed=v.a
      if(p.buffer&&p.vh===0&&!p.stun){p.vh=(p.layer===rim-1?10.55:11.8);p.buffer=0}
      if(p.buffer)p.buffer--
      const pace=speed(s,p)
      run(s,p,stick(v.x,0),10/Math.sqrt(pace))
      p.x=Math.max(-8,Math.min(8,p.x))
      const h=p.height
      if(p.vh||Math.abs(p.x-s.ledges[p.layer])>width){
        // Extra speed or grip gives a quicker launch from each central ledge.
        const step=p.layer%4===0&&(pace>1||power(s,p)>1)?1.02:1
        p.vh-=.34*step;p.height+=p.vh*step/60
        const k=Math.min(rim,Math.floor(h/2))
        const miss=Math.abs(p.x-s.ledges[k])-width-(p.defender?.41:0)-8*(pace-1)-2.4*(power(s,p)-1)
        const catchLip=p.vh<0&&p.height<=2*k
        const spring=catchLip&&k===p.layer+1?leaf(s,k):undefined
        if(spring!==undefined&&Math.abs(p.x-spring)<=leafWidth+(p.shield?.7:0)){
          if(Math.abs(p.x-spring)>leafWidth){p.shield--;p.x=spring+Math.sign(p.x-spring)*leafWidth}
          p.height=2*k;p.layer=k;p.vh=10.95;p.vx*=.35
          s.best[p.id]=Math.max(s.best[p.id],p.height)
          s.effects.push({kind:'crumb',tick:s.tick,x:p.x,y:p.y,layer:k})
        }else if(catchLip&&miss>0&&miss<1.35&&p.shield){
          p.shield--;p.x=s.ledges[k]+Math.sign(p.x-s.ledges[k])*width*.9;p.vx=0
          p.layer=k;p.height=k*2;p.vh=0
        }else if(p.height<=0||catchLip&&miss<=0){
          p.layer=p.height<=0?0:k;p.height=p.layer*2;p.vh=0
        }
      }
      if(p.vh)p.edge=0
      else p.edge++
      if(p.vh===0)s.best[p.id]=Math.max(s.best[p.id],2*p.layer)
      if(!p.safe){
        if(p.height<=s.water&&s.water>=0){
          p.layer=Math.max(0,p.layer-2)
          p.vx=p.vh=0;p.stun=30;p.safe=240;p.drop=31
          impact(s,p,0,1)
        }else for(const d of s.drops)if(Math.abs(p.x-d.x)<.66&&Math.abs(p.height+.6-d.h)<.38){
          if(p.shield){p.shield--;p.safe=35;break}
          p.stun=p.defender?8:12;p.safe=35;p.vx=(p.x<d.x?-1:1)*(p.defender?6:8)
          impact(s,p,p.vx,0);break
        }
      }
      s.scores![p.id]=p.layer*2
    }
    if(flooded(s)||s.tick>=clock(s,'drain',Infinity))s.scores={...s.best}
    for(const [i,p] of s.ants.entries())for(const q of s.ants.slice(i+1)){
      if(stranded(s,p)||stranded(s,q)||p.safe||q.safe||p.cooldown||q.cooldown||Math.abs(p.height-q.height)>1||Math.abs(p.x-q.x)>1.32)continue
      for(const a of [p,q]){
        const x=(p.x<q.x?-1:1)*(a===p?1:-1)
        if(a.shield){a.shield--;a.safe=24;continue}
        a.vx=x*(a.defender?6.5:7)/((a.mass??1)*power(s,a));a.stun=5;a.safe=24
        impact(s,a,x,0,.58)
      }
    }
  },
  over(s){
    if(s.tick>=clock(s,'drain',Infinity)||flooded(s)||s.ants.some(p=>p.layer===rim))return true
    // Only the last climber can improve. Flooding restores everyone's
    // best landing, so the climber must beat those marks as well.
    const free=s.ants.filter(p=>!stranded(s,p))
    return free.length===1&&s.ants.every(p=>p===free[0]||
      Math.max(s.best[p.id],s.scores![p.id])<s.scores![free[0].id]&&s.best[p.id]<s.best[free[0].id])
  },result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    if(p.cooldown)return idle
    const k=p.layer+1
    // Plan two shortcuts before takeoff.
    const spring=leaf(s,k)
    const route=Math.floor(noise(s,p,1e6,31)*4)
    const quick=spring!==undefined&&((k-1)/2+route)%4<2
    const target=quick?spring:s.ledges[k]??0
    // The ledges are visible in advance. Aim for the next landing, with
    // a small error in both the landing point and the next takeoff.
    const aim=(noise(s,p,1e6,k)-.5)*1.6
    const wait=2+Math.floor(noise(s,p,1e6,k+10)*8.95)
    return stick((target+aim-p.x)/.5,0,!p.vh&&!p.hop&&p.edge>=wait&&!p.pressed)
  }
}
