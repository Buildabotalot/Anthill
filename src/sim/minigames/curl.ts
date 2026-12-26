import { arena,speed,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { charge } from './throw.ts'
import type { Point } from './field.ts'

interface Stone extends Point {vx:number;vy:number;id:string}
export interface Curl extends Arena {
  sliders:{angle:number;held:number;left:number}[]
  stones:Stone[];wind:number
}
const limit=18.5*60
const drift=(s:Curl)=>1.44*sin(s.wind+s.tick/14)
export function landing(s:Curl,i:number){
  const p=s.ants[i],n=s.sliders[i],r=2+10*(1-Math.abs(n.held/64%2-1))
  return {x:p.x+sin(n.angle)*r+drift(s)/(1+2*(speed(s,p)-1)),y:p.y-cos(n.angle)*r}
}
// Constant drag per tick. For the unobstructed shot the displacement is
// a geometric sum, so the aim ring stays accurate at any power.
function slide(s:Curl){
  for(const a of s.stones){
    a.x+=a.vx;a.y+=a.vy;a.vx*=.92;a.vy*=.92
    if(a.vx*a.vx+a.vy*a.vy<.000004)a.vx=a.vy=0
  }
  for(let i=0;i<s.stones.length;i++)for(let j=0;j<i;j++){
    const a=s.stones[i],b=s.stones[j],dx=a.x-b.x,dy=a.y-b.y
    if(dx*dx+dy*dy>=.81)continue
    const d=Math.hypot(dx,dy)||.001,x=dx/d,y=dy/d
    const gap=(.9-d)/2
    a.x+=x*gap;a.y+=y*gap;b.x-=x*gap;b.y-=y*gap
    const v=((b.vx-a.vx)*x+(b.vy-a.vy)*y)*.93
    if(v<=0)continue
    a.vx+=x*v;a.vy+=y*v;b.vx-=x*v;b.vy-=y*v
    if(v>.046)s.effects.push({kind:'hit',id:'',x:a.x,y:a.y,layer:0,height:.35,dx:x,dz:y,tick:s.tick,strength:Math.min(.9,v*3)})
  }
  for(const p of s.ants)s.scores![p.id]=0
  s.stones=s.stones.filter(c=>Math.abs(c.x)<9&&Math.abs(c.y)<7.6)
  for(const c of s.stones){
    const r=Math.hypot(c.x,c.y+1.8)
    s.scores![c.id]+=r<.7?3:r<1.45?2:r<2.25?1:0
  }
}
export const curl:MiniGame<Curl>={
  id:'curl',name:'Crumb Curling',category:'shoot',seconds:limit/60,
  delayedControls:true,
  howTo:'Hold to charge, release to slide. Aim for the center or knock rivals out.',
  init(fs,seed){
    const s=arena(fs,seed,9,()=>0)
    const sliders=s.ants.map((p,i)=>{
      p.x=(i-(fs.length-1)/2)*2.6;p.y=5;p.start=[p.x,p.y];p.facing=Math.PI
      return {angle:0,held:0,left:4+p.initial}
    })
    return {...s,sliders,stones:[],wind:random(s)*6.28}
  },
  step(s,inputs){
    startTick(s)
    s.sliders.forEach((n,i)=>{
      const p=s.ants[i],v=inputs[p.id]??idle
      if(!n.left||p.cooldown||s.tick>limit-72)return
      charge(n,v,64,-.8,.8);p.facing=Math.PI-n.angle
      if(n.held&&(!v.a||s.tick===limit-72)){
        const end=landing(s,i),x=p.x+sin(n.angle),y=p.y-cos(n.angle)
        s.stones.push({id:p.id,x,y,vx:.08*(end.x-x),vy:.08*(end.y-y)})
        n.left--;n.held=0;p.cooldown=48
      }
    })
    slide(s)
  },
  over:s=>s.tick>=limit||s.tick>=480&&s.sliders.every(n=>!n.left)&&s.stones.every(c=>!c.vx&&!c.vy),
  result,
  bot(s,id){
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],n=s.sliders[i]
    if(!n.left||p.cooldown)return idle
    const x=-p.x-drift(s)+(noise(s,p,limit,n.left*71)-.5)*3.65
    const r=Math.hypot(x,6.8)
    const delay=(noise(s,p,limit,n.left*91)-.5)*23
    const aim=(r-2)*6.4+delay
    return {x:x/r,y:-6.8/r,a:s.tick%119<aim}
  }
}
