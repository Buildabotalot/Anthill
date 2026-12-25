// The walking camera, low behind your ant like in Fortnite. Only you turn it, with the mouse, Q and E or the right stick.
// It never swings round, rolls, bobs or zooms by itself, because that makes people feel sick. Y looks from above instead,
// where nothing turns at all.
import type { PerspectiveCamera } from 'three'
import { hills } from '../sim/board.ts'
import { ground, profile, props, scale, type Champion } from '../sim/walk.ts'

const clamp=(v:number,low:number,high:number)=>Math.min(high,Math.max(low,v))
export const lens=55
// yaw is which way you look: 0 is up the map. pitch is how far down.
const level=.2
export const view3={behind:true,yaw:0,pitch:level}
// Where the ant is, so what stands between it and the lens can get out of the way.
export const ant3={x:0,y:0,z:0}
let now=0,fresh=true,aimed=false,foot=0,ask=0,pace=0
const eye={at:0,speed:0},tall={at:0,speed:0},nod={at:0,speed:0},boom={at:0,speed:0}
export function resetView(){view3.behind=fresh=true;aimed=false;view3.pitch=level}
export function toggleView(){view3.behind=!view3.behind}
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
// Turn the view by hand, in radians.
export function turnView(yaw:number,pitch:number){
  if(!view3.behind)return
  view3.yaw=wrap(view3.yaw-yaw)
  view3.pitch=clamp(view3.pitch+pitch,-.45,1.05)
}
// Keep turning while a key or stick is held, from -1 to 1.
export function steer(turn:number,tip=0){ask=turn;view3.pitch=clamp(view3.pitch+tip*.02,-.45,1.05)}
export const lookToward=(x:number,z:number)=>{view3.yaw=Math.atan2(-x,-z);view3.pitch=level;aimed=true}
// Forward on the stick is wherever you're looking.
export function heading(x:number,y:number){
  if(!view3.behind)return {x,y}
  const c=Math.cos(view3.yaw),s=Math.sin(view3.yaw)
  return {x:x*c+y*s,y:y*c-x*s}
}
// A spring that never overshoots. It starts gently, where plain easing starts with a jerk.
function spring(s:{at:number;speed:number},to:number,rate:number,dt:number){
  const off=s.at-to,push=(s.speed+rate*off)*dt,fade=Math.exp(-rate*dt)
  s.at=to+(off+push)*fade;s.speed=(s.speed-rate*push)*fade
}
// Hills are stairs to an ant. The lens rides over a smooth cone laid on top of them, so it doesn't rise and fall at each step.
const cone=profile.filter(([r,y])=>!profile.some(([r1,y1],i)=>profile.slice(i+1).some(([r2,y2])=>
  r1<r&&r<r2&&y<y1+(y2-y1)*(r-r1)/(r2-r1)-1e-6)))
function over(x:number,z:number){
  let best=0
  for(const h of Object.values(hills)){
    const r=Math.hypot(x-h.x,z-h.z)
    for(let i=1;i<cone.length;i++)if(r<=cone[i][0]){
      const [r1,y1]=cone[i],[r0,y0]=cone[i-1]
      best=Math.max(best,y0+(y1-y0)*Math.max(0,r-r0)/(r1-r0));break
    }
  }
  return best
}
const high=(x:number,z:number)=>ground(x*scale,z*scale)/scale
// far is how long the arm is, side puts the ant a little left of the middle, and low is how far below the middle it may sink.
const far=1.55,side=.13,above=.15,low=.26
export function followAnt(camera:PerspectiveCamera,a:Champion,time:number){
  const dt=time-now,x=a.x/scale,z=a.z/scale,land=ground(a.x,a.z)/scale
  const cut=fresh||dt>.4||dt<0
  if(fresh&&!aimed)view3.yaw=wrap(a.facing-Math.PI)
  now=time;fresh=false
  // Jumps move the ant and not the view: stay at the height it left, unless the ground rises or it falls past that.
  foot=cut||a.y/scale<land+.01?a.y/scale:Math.min(foot,a.y/scale)
  const y=Math.max(land,foot)
  Object.assign(ant3,{x,y:a.y/scale,z})
  if(cut){eye.at=y;eye.speed=tall.speed=nod.speed=boom.speed=pace=0}
  else spring(eye,y,view3.behind?15:4,dt)
  if(!view3.behind){
    // From above: one direction, one angle, one distance.
    camera.position.set(x,eye.at+4.79,z+3.87)
    camera.rotation.set(-.72,0,0)
    return
  }
  if(!cut){
    pace+=clamp(ask*2.3-pace,-14*dt,14*dt)
    view3.yaw=wrap(view3.yaw-pace*dt)
  }
  const swing=view3.pitch+.17,bx=Math.sin(view3.yaw),bz=Math.cos(view3.yaw)
  // Shorten the arm when something solid is behind you.
  let arm=far*Math.cos(swing)
  for(const b of props)if(eye.at<b.h+.4){
    const along=(b.x-x)*bx+(b.z-z)*bz,off=Math.abs((b.x-x)*bz-(b.z-z)*bx),r=b.r+.16
    if(along>0&&off<r)arm=Math.min(arm,Math.max(.35,along-Math.sqrt(r*r-off*off)))
  }
  if(cut)boom.at=arm
  else spring(boom,arm,arm<boom.at?16:5,dt)
  const px=x+bx*boom.at+bz*side,pz=z+bz*boom.at-bx*side
  const up=Math.max(eye.at+above+far*Math.sin(swing),over(px,pz)+.34)
  if(cut)tall.at=up
  else spring(tall,up,12,dt)
  const py=Math.max(tall.at,high(px,pz)+.16)
  // Look where you point it. Only going down a hill does it tip further, just enough to keep the ant in the picture.
  // It starts a moment before the edge, so the tip can be slow.
  const drop=(t:number)=>{
    const dx=a.vx/scale*t,dz=a.vz/scale*t,y1=t?high(x+dx,z+dz):y
    return Math.atan2(Math.max(y1+above+far*Math.sin(swing),over(px+dx,pz+dz)+.34)-y1-.1,boom.at)
  }
  const need=Math.max(0,Math.max(drop(0),drop(.2),drop(.4))-low-view3.pitch)
  if(cut)nod.at=need
  else spring(nod,need,4,dt)
  camera.position.set(px,py,pz)
  camera.rotation.set(-view3.pitch-nod.at,view3.yaw,0,'YXZ')
}
