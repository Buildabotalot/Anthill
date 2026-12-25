// Rooms send one snapshot every three ticks. Interpolate the scene between
// packets, keeping scores and local input prediction on the latest frame.
import type { Arena } from '../sim/mini.ts'
import type { Berry } from '../sim/minigames/berry.ts'
import type { Foam } from '../sim/minigames/bubble.ts'
import type { Curl } from '../sim/minigames/curl.ts'
import type { Drain } from '../sim/minigames/drain.ts'
import type { Hoops } from '../sim/minigames/hoops.ts'
import type { Soccer } from '../sim/minigames/soccer.ts'
import type { Toss } from '../sim/minigames/toss.ts'
import { blendTilt } from './blend.ts'

type SceneState=Arena & Partial<Berry & Foam & Curl & Drain & Hoops & Soccer & Toss & {angle:number}>
const near=(a:{x:number,y:number},b:{x:number,y:number})=>Math.hypot(b.x-a.x,b.y-a.y)<2.5

export class RoomDuel {
  private from?:SceneState
  private to?:SceneState
  private shown?:SceneState
  private last=0

  // over: the fight has ended and nothing more is coming.
  frame(packet:SceneState,seats:number[],now:number,over=false):Arena{
    const elapsed=(now-this.last)*.06
    this.last=now
    const fresh=packet.tick!==this.to?.tick||packet.ants[0].brain!==this.to.ants[0].brain
    if(fresh){
      this.from=this.shown??this.to
      // Online prediction continues to move the ants on each frame.
      this.to={...packet,ants:packet.ants.map(p=>({...p}))}
    }
    const a=this.from,b=this.to!
    if(!a||b.tick<=a.tick||b.tick-a.tick>6||a.ants[0].brain!==b.ants[0].brain||
        a.round?.began!==b.round?.began||a.round?.n!==b.round?.n||a.pea&&b.pea&&!near(a.pea,b.pea)){
      this.shown=undefined
      return packet
    }
    // Follow the display clock through an early or late arrival. Ease back
    // to two ticks behind the newest packet, leading it by at most one tick.
    let next=this.shown?this.shown.tick+Math.max(0,elapsed):a.tick+1
    if(fresh)next+=(b.tick-2-next)*.15
    const u=Math.max(0,(Math.min(b.tick+(over?0:1),next)-a.tick)/(b.tick-a.tick))
    const lerp=(x:number,y:number)=>x+(y-x)*u
    function point<T extends {x:number,y:number}>(x:T|undefined,y:T){
      if(!x||!near(x,y))return y
      return {...y,x:lerp(x.x,y.x),y:lerp(x.y,y.y)}
    }
    const out:SceneState={...b,tick:lerp(a.tick,b.tick),radius:lerp(a.radius,b.radius)}
    out.ants=b.ants.map((p,i)=>{
      const old=a.ants[i]
      if(seats[+p.id])return packet.ants[i]
      // A knock-out starts a visible fall. Only cut when the ant actually respawns.
      const tumbling=p.offAt!==undefined&&p.stun>0
      if(!old||old.id!==p.id||!tumbling&&(old.respawn||p.respawn)||!near(old,p))return p
      const turn=p.facing-old.facing
      return {...point(old,p),height:lerp(old.height,p.height),
        facing:old.facing+u*Math.atan2(Math.sin(turn),Math.cos(turn)),tilt:blendTilt(old.tilt,p.tilt,u)}
    })
    if(a.angle!==undefined&&b.angle!==undefined)out.angle=lerp(a.angle,b.angle)
    if(a.rock&&b.rock)out.rock={...b.rock,x:lerp(a.rock.x,b.rock.x),z:lerp(a.rock.z,b.rock.z)}
    if(a.water!==undefined&&b.water!==undefined)out.water=lerp(a.water,b.water)
    if(b.drops)out.drops=b.drops.map(d=>{
      const old=a.drops?.find(v=>v.x===d.x)
      return old?{...d,h:lerp(old.h,d.h)}:d
    })
    if(b.pea&&a.pea&&near(a.pea,b.pea))out.pea={...point(a.pea,b.pea),angle:lerp(a.pea.angle,b.pea.angle)}
    if(b.stones)out.stones=b.stones.map((v,i)=>a.stones?.[i]?.id===v.id?point(a.stones[i],v):v)
    if(b.bubbles)out.bubbles=b.bubbles.map(v=>point(a.bubbles?.find(p=>p.born===v.born&&near(p,v)),v))
    if(b.shots)out.shots=b.shots.map(v=>{
      const old=a.shots?.find(p=>p.id===v.id)
      return old&&old.age<v.age?{...v,age:lerp(old.age,v.age)}:v
    })
    function flight<T extends {age:number,held:number,angle:number}>(x:T|undefined,y:T){
      if(!x)return y
      if(x.age>=0&&y.age>=x.age)return {...y,age:lerp(x.age,y.age)}
      if(x.age<0&&y.age<0&&x.held&&y.held)return {...y,held:lerp(x.held,y.held),angle:lerp(x.angle,y.angle)}
      return y
    }
    if(b.discs)out.discs=b.discs.map((v,i)=>flight(a.discs?.[i],v))
    if(b.nuts)out.nuts=b.nuts.map((v,i)=>flight(a.nuts?.[i],v))
    if(b.chunks)out.chunks=b.chunks.map((v,i)=>{
      const p=a.chunks?.[i]
      if(!p||v[0]!==p[0])return v
      const q=blendTilt({x:p[4],y:p[5],z:p[6],w:p[7]},{x:v[4],y:v[5],z:v[6],w:v[7]},u)!
      return [v[0],lerp(p[1],v[1]),lerp(p[2],v[2]),lerp(p[3],v[3]),q.x,q.y,q.z,q.w]
    })
    this.shown=out
    return out
  }
}
