import { hills, ids, spots } from './board.ts'
import { DT, random } from './random.ts'
import { stick, type Input } from './mini.ts'

export const scale=6
export const props=[
  {kind:'can',x:23,z:-3,r:1.65,h:6.4},
  {kind:'bucket',x:23,z:3,r:2.2,h:4.7},
  {kind:'stump',x:-23,z:1,r:2.55,h:4.2}
]
export const profile=[[0,3.8],[1.32,3.8],[2.45,2.4],[4.1,2.4],[5.3,1],[6.8,1],[7.9,0]]
export function ground(x:number,z:number){
  x/=scale;z/=scale
  for(const v of props){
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
  return {x:start.x*scale,z:start.z*scale,y:start.y*scale,vy:0,facing:Math.PI,walk:0,
    dash:0,cool:0,jumping:false,gather:0,from:'',count:0,route:[] as string[],crumbs:0,trades:0}
}
export type Champion=ReturnType<typeof champion>
export function crumb(seed:number){
  const rng={seed}
  return {x:(random(rng)-.5)*288,z:(random(rng)-.5)*198,wait:0}
}
export function standing(p:Champion) {
  return ids.find(i=>Math.hypot(p.x-spots[i].x*scale,p.z-spots[i].z*scale)<5.6)??''
}
export function walk(p:Champion,input:WalkInput) {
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
  if(input.dash&&!p.cool){p.dash=11;p.cool=54}
  if(p.dash){x=Math.sin(p.facing);z=Math.cos(p.facing)}
  if(x||z)p.facing=Math.atan2(x,z)
  const speed=DT*(p.dash?35:14)
  const y=ground(p.x,p.z)
  if(input.jump&&!p.jumping&&p.y<=y+.02)p.vy=12
  p.jumping=!!input.jump
  const nx=Math.min(167,Math.max(-167,p.x+speed*x)),nz=Math.min(125,Math.max(-125,p.z+speed*z))
  const change=ground(nx,nz)-y
  const fraction=Math.min(1,speed*1.6/Math.max(.001,Math.abs(change)))
  p.x+=(nx-p.x)*fraction;p.z+=(nz-p.z)*fraction
  p.walk+=speed*Math.hypot(x,z)*2.1
  const floor=ground(p.x,p.z)
  p.vy-=32*DT
  p.y=Math.max(floor,p.y+p.vy*DT)
  if(p.y===floor)p.vy=0
}
