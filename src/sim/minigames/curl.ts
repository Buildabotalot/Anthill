import { arena,speed,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { charge } from './throw.ts'
import type { Point } from './field.ts'

interface Stone extends Point {vx:number;vy:number;id:string}
export interface Curl extends Arena {
  sliders:{angle:number;held:number;left:number;mark:number}[]
  stones:Stone[];wind:number
}
const limit=20*60
const drift=(s:Curl,p:Curl['ants'][number])=>1.44*sin(s.wind+s.tick/14)/(1+10*(speed(s,p)-1))
export function landing(s:Curl,i:number){
  const p=s.ants[i],n=s.sliders[i],r=2+10*(1-Math.abs(n.held/64%2-1))
  return {x:p.x+sin(n.angle)*r+drift(s,p),y:p.y-cos(n.angle)*r}
}
// Solve |relative position + t * relative velocity| = diameter for
// the first approaching contact, including glancing hits between samples.
function contact(a:Stone,b:Stone){
  const x=a.x-b.x,y=a.y-b.y,u=a.vx-b.vx,v=a.vy-b.vy
  const gap=x*x+y*y-.81,approach=-(x*u+y*v)
  if(gap< -1e-8)return 0
  if(approach<=1e-9)return Infinity
  const disc=approach*approach-(u*u+v*v)*gap
  return disc<=0?Infinity:Math.max(0,gap/(approach+Math.sqrt(disc)))
}
function collide(s:Curl,a:Stone,b:Stone){
  const dx=a.x-b.x,dy=a.y-b.y,d=Math.hypot(dx,dy)
  // Stable pair order supplies a normal even for coincident resting stones.
  const x=d?dx/d:1,y=d?dy/d:0,gap=Math.max(0,.9-d)/2
  a.x+=x*gap;a.y+=y*gap;b.x-=x*gap;b.y-=y*gap
  const v=((b.vx-a.vx)*x+(b.vy-a.vy)*y)*.93
  if(v<=0)return
  a.vx+=x*v;a.vy+=y*v;b.vx-=x*v;b.vy-=y*v
  if(v>.046)s.effects.push({kind:'hit',id:'',x:a.x,y:a.y,layer:0,height:.35,dx:x,dz:y,tick:s.tick,strength:Math.min(.9,v*3)})
}
function slide(s:Curl){
  const stones=s.stones
  let left=1
  // Recompute after each impulse. In a jam, stop at the last safe contact.
  for(let pass=0;left>0&&pass<4*stones.length+8;pass++){
    let dt=left,a:Stone|undefined,b:Stone|undefined
    for(let i=1;i<stones.length;i++)for(let j=0;j<i;j++){
      const t=contact(stones[i],stones[j])
      if(t<=dt){dt=t;a=stones[i];b=stones[j]}
    }
    for(const c of stones){c.x+=c.vx*dt;c.y+=c.vy*dt}
    left-=dt
    if(a&&b)collide(s,a,b)
  }
  // Apply drag once per tick so the unobstructed aim preview stays exact.
  for(const a of stones){
    a.vx*=.92;a.vy*=.92
    if(a.vx*a.vx+a.vy*a.vy<.000004)a.vx=a.vy=0
  }
  for(const p of s.ants)s.scores![p.id]=0
  s.stones=s.stones.filter(c=>Math.abs(c.x)<9&&Math.abs(c.y)<7.6)
  for(const c of s.stones){
    const r=Math.hypot(c.x,c.y+1.8)
    s.scores![c.id]+=r<.7?3:r<1.45?2:r<2.25?1:0
  }
}
export const curl:MiniGame<Curl>={
  slip:24,
  id:'curl',name:'Crumb Curling',category:'shoot',seconds:limit/60,
  delayedControls:true,
  howTo:'Hold to charge, release to slide. Aim for the center or knock rivals out.',
  init(fs,seed){
    const s=arena(fs,seed,9,()=>0)
    const free=s.short&&!fs.some(f=>f.defender&&fs.some(q=>q.lives<f.lives))?2:3
    const sliders=s.ants.map((p,i)=>{
      p.x=(i-(fs.length-1)/2)*2.6;p.y=fs.length===2?5:Math.sqrt(6.8**2-p.x*p.x)-1.8;p.start=[p.x,p.y];p.facing=Math.PI
      return {angle:0,held:0,left:free+p.initial,mark:i}
    })
    return {...s,sliders,stones:[],wind:random(s)*6.28}
  },
  step(s,inputs){
    startTick(s)
    s.sliders.forEach((n,i)=>{
      const p=s.ants[i],v=inputs[p.id]??idle
      if(p.cooldown&&s.ants.length>2){
        const [x,y]=s.ants[n.mark].start
        const [fromX,fromY]=s.ants[(n.mark+s.ants.length-1)%s.ants.length].start
        const t=(48-p.cooldown)/47
        p.x=fromX+(x-fromX)*t
        p.y=fromY+(y-fromY)*t+(n.mark===0?2.6*sin(t*Math.PI):0)
      }
      if(!n.left||p.cooldown||s.tick>limit-72)return
      charge(n,v,64,-.8,.8);p.facing=Math.PI-n.angle
      if(n.held&&(!v.a||s.tick===limit-72)){
        const end=landing(s,i),x=p.x+sin(n.angle),y=p.y-cos(n.angle)
        s.stones.push({id:p.id,x,y,vx:.08*(end.x-x),vy:.08*(end.y-y)})
        n.left--;n.held=0;p.cooldown=48
        if(s.ants.length>2)n.mark=(n.mark+1)%s.ants.length
      }
    })
    slide(s)
  },
  over:s=>s.tick>=limit||s.sliders.every((n,i)=>!n.left||s.tick+Math.max(1,s.ants[i].cooldown)>limit-72)&&s.stones.every(c=>!c.vx&&!c.vy),
  result,
  bot(s,id){
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],n=s.sliders[i]
    if(!n.left||p.cooldown)return idle
    const x=-p.x-drift(s,p)+(noise(s,p,limit,n.left*71)-.5)*3.65
    const y=p.y+1.8,r=Math.hypot(x,y)
    const delay=(noise(s,p,limit,n.left*91)-.5)*23
    const aim=(r-2)*6.4+delay
    return {x:x/r,y:-y/r,a:s.tick%119<aim}
  }
}
