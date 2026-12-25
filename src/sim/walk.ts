// Shared ground height, walking, jumping and the trail followed by troops.
import { hills, ids, spots } from './board.ts'
import { DT, random } from './random.ts'
import { stick, type Input } from './mini.ts'

export const scale=6
export const climbs=[
  {kind:'can',x:23,z:-3,r:1.65,h:6.4},
  {kind:'bucket',x:23,z:3,r:2.2,h:4.7},
  {kind:'stump',x:-23,z:1,r:2.55,h:4.2}
]
// Big things ants walk around, measured from what src/client/hills draws at an ant's height. Long ones are rows of circles.
const row=(kind:string,r:number,h:number,[x0,z0]:number[],[x1,z1]:number[])=>
  Array.from({length:9},(_,i)=>({kind,x:x0+(x1-x0)*i/8,z:z0+(z1-z0)*i/8,r,h}))
export const solids=[
  {kind:'pot',x:-26.1,z:-11,r:2.15,h:3.4},
  {kind:'sandwich',x:24.8,z:-17.8,r:1.15,h:2.5},
  ...row('croissant',.58,1.2,[10.05,-16.85],[11.3,-17.4]),
  ...row('croissant',.58,1.2,[11.3,-17.4],[12.2,-18.75]),
  {kind:'apple core',x:7.1,z:-16.35,r:1.1,h:1.6},
  {kind:'log round',x:-12.3,z:18.3,r:1.12,h:.9},
  {kind:'log round',x:-13.3,z:20.2,r:.8,h:1.3},
  {kind:'log round',x:-22.4,z:19.3,r:.95,h:.8},
  {kind:'castle',x:25.2,z:18.4,r:1.5,h:3.3},
  {kind:'castle',x:26.75,z:15.65,r:.88,h:2.1},
  {kind:'castle',x:22.5,z:19.8,r:.88,h:2.1},
  ...row('log pile',.78,2.7,[-26.89,13.46],[-24.83,16.9]),
  ...row('log pile',.72,2.7,[-27.95,14.16],[-26.59,17.28])
]
export const props=[...climbs,...solids]
const inSolid=(x:number,z:number)=>solids.some(s=>Math.hypot(x/scale-s.x,z/scale-s.z)<s.r+.2)
const level=(name:string)=>spots[ids.find(i=>spots[i].level===name)!].y
const crown=level('crown'),slope=level('slope'),foot=level('foot')
export const profile=[[0,crown],[1.32,crown],[2.45,slope],[4.1,slope],[5.3,foot],[6.8,foot],[7.9,0]]
const steepest=Math.max(...profile.slice(1).map(([r,y],i)=>(profile[i][1]-y)/(r-profile[i][0])))
export function ground(x:number,z:number){
  x/=scale;z/=scale
  for(const v of climbs){
    const r=Math.hypot(x-v.x,z-v.z)
    if(r<=v.r)return scale*v.h*Math.min(1,(v.r-r)/.28)
  }
  for(const h of Object.values(hills)){
    const r=Math.hypot(x-h.x,z-h.z)
    for(let i=1;i<profile.length;i++){
      const [r1,y1]=profile[i],[r0,y0]=profile[i-1]
      if(r<=r1)return scale*(y0+(y1-y0)*(r-r0)/(r1-r0))
    }
  }
  return 0
}
export interface WalkInput extends Input { jump?:boolean; dash?:boolean; yaw?:number }
export function champion(home:string) {
  const start=spots[home+'1']
  return {x:start.x*scale,z:start.z*scale,y:start.y*scale,vx:0,vz:0,vy:0,facing:Math.PI,walk:0,
    dash:0,cool:0,jumping:false,press:0,air:0,from:'',count:0,trail:[] as [number,number][],route:[] as string[],crumbs:0,trades:0}
}
export type Champion=ReturnType<typeof champion>
export function crumb(seed:number){
  const rng={seed}
  let x,z
  do{x=(random(rng)-.5)*288;z=(random(rng)-.5)*198}while(inSolid(x,z))
  return {x,z,wait:0}
}
export function standing(p:Champion) {
  return ids.find(i=>Math.hypot(p.x-spots[i].x*scale,p.z-spots[i].z*scale)<5.6)??''
}
// A distance-sampled route keeps followers moving around corners even when
// their leader stops or turns. Only a short stretch is needed in snapshots.
const spacing=2.52
export function record(p:Champion){
  if(!p.count){p.trail.length=0;return}
  const tip=p.trail[0]
  if(!tip||Math.hypot(tip[0]-p.x,tip[1]-p.z)>.64)p.trail.unshift([p.x,p.z])
  if(p.trail.length>p.count*4+2)p.trail.length=p.count*4+2
}
export function followers(p:Champion){
  const result:{x:number;z:number;facing:number}[]=[]
  let x=p.x,z=p.z,angle=p.facing,remaining=spacing
  for(const [tx,tz] of p.trail){
    const dx=x-tx,dz=z-tz,d=Math.hypot(dx,dz)
    if(d<.001)continue
    angle=Math.atan2(dx,dz)
    while(remaining<=d){
      result.push({x:x-dx*remaining/d,z:z-dz*remaining/d,facing:angle})
      if(result.length===p.count)return result
      remaining+=spacing
    }
    remaining-=d;x=tx;z=tz
  }
  while(result.length<p.count){
    result.push({x:x-remaining*Math.sin(angle),z:z-remaining*Math.cos(angle),facing:angle})
    remaining+=spacing
  }
  return result
}
export function walk(p:Champion,input:WalkInput) {
  record(p)
  if(input.x||input.y)p.route=[]
  const target=spots[p.route[0]]
  let {x,y:z}=stick(input.x,input.y)
  if(target){
    x=target.x*scale-p.x;z=target.z*scale-p.z
    const d=Math.hypot(x,z)
    if(d<.5){p.route.shift();x=z=0}
    else {x/=d;z/=d}
  }
  if(p.cool)p.cool--
  if(p.dash)p.dash--
  if(input.dash&&!p.cool){if(x||z)p.facing=Math.atan2(x,z);p.dash=11;p.cool=54}
  if(p.dash){x=Math.sin(p.facing);z=Math.cos(p.facing)}
  else if(x||z){
    // Turn in a curve, slower the sharper it is, instead of snapping round.
    const off=Math.atan2(x,z)-p.facing,turn=Math.atan2(Math.sin(off),Math.cos(off)),step=Math.max(-9*DT,Math.min(9*DT,turn))
    p.facing+=step
    if(!target){
      const push=Math.hypot(x,z)*Math.max(.15,Math.cos(turn-step))
      x=Math.sin(p.facing)*push;z=Math.cos(p.facing)*push
    }
  }
  const top=p.dash?35:14
  const ax=x*top-p.vx,az=z*top-p.vz
  const acceleration=DT*(p.dash?260:70)
  const blend=Math.min(1,acceleration/Math.max(.001,Math.hypot(ax,az)))
  p.vx+=ax*blend;p.vz+=az*blend
  if(target&&Math.hypot(target.x*scale-p.x,target.z*scale-p.z)<1.25){p.vx=x*6;p.vz=z*6}
  const speed=DT*Math.hypot(p.vx,p.vz)
  const y=ground(p.x,p.z),x0=p.x,z0=p.z
  let landed=p.vy<=0&&p.y<=y+.02
  p.air=landed?0:p.air+1
  // A press waits up to 8 steps for a landing, and still works 6 steps after running off an edge.
  p.press=input.jump&&!p.jumping?8:Math.max(0,p.press-1)
  p.jumping=!!input.jump
  if(p.press&&p.air<=6){p.vy=12;p.press=0;p.air=7;landed=false}
  const nx=Math.min(167,Math.max(-167,p.x+DT*p.vx)),nz=Math.min(125,Math.max(-125,p.z+DT*p.vz))
  const change=ground(nx,nz)-y
  const fraction=change>0?speed/Math.hypot(speed,change*1.1):1
  p.x+=(nx-p.x)*fraction;p.z+=(nz-p.z)*fraction
  // Ease out of anything solid, straight away from its middle, so an ant slides around it.
  // An ant walking itself to a spot goes through, so nothing can block a turn.
  if(!target)for(const b of blocks){
    const dx=p.x-b.x,dz=p.z-b.z,d=Math.hypot(dx,dz)
    if(d<b.r&&p.y<b.h){
      const push=Math.min(b.r-d,.8)
      p.x+=(d?dx/d:1)*push;p.z+=(d?dz/d:0)*push
    }
  }
  p.walk+=speed*fraction*2.1
  const floor=ground(p.x,p.z)
  // Stay on the ground down any hillside, but fall off the props. Idea from SnapToGround (MIT-0):
  // https://catlikecoding.com/unity/tutorials/movement/surface-contact/
  if(landed&&y-floor<=1.01*steepest*Math.hypot(p.x-x0,p.z-z0))p.y=floor
  else {
    p.vy-=32*DT
    p.y=Math.max(floor,p.y+p.vy*DT)
  }
  if(p.y===floor)p.vy=0
}

// The stems are shared geometry for the walker and renderer.
export const stems=Array.from({length:54},(_,i)=>{
  const rng={seed:955+i}
  return {x:(random(rng)-.5)*308,z:(random(rng)-.5)*216,h:5+random(rng)*10}
}).filter(p=>ground(p.x,p.z)===0&&Math.hypot(p.x+54,p.z+30)>14)
const blocks=[...stems.map(s=>({...s,r:1.2})),...solids.map(s=>({x:s.x*scale,z:s.z*scale,h:s.h*scale,r:s.r*scale+1.2}))]
