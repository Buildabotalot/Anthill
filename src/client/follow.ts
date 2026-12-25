// The walking camera. One angle, one direction and one distance: it slides along with your ant and never turns, tilts or
// zooms by itself, because that makes people feel sick. Y unlocks it, and then the arrow keys slide it around the yard.
import type { PerspectiveCamera } from 'three'
import { ground, scale, type Champion } from '../sim/walk.ts'

const clamp=(v:number,low:number,high:number)=>Math.min(high,Math.max(low,v))
export const lens=50
// Where the lens sits, seen from the ant, and how far down it looks. At 50 degrees up, hills almost never hide the ant.
// Looking down a little less than that puts the ant below the middle, with more of the way ahead in view.
const reach=6,rise=.87,down=.72
// The view points the same way as the bird's-eye map, so up is always up. x and z are how far it has slid off the ant.
export const view3={locked:true,x:0,z:0}
// Where the ant is, so what stands between it and the lens can get out of the way.
export const ant3={x:0,y:0,z:0}
let now=0,fresh=true,foot=0
const eye={at:0,speed:0},slide={x:{at:0,speed:0},z:{at:0,speed:0}},ask={x:0,z:0},pace={x:0,z:0}
export function resetView(){view3.locked=fresh=true}
export function toggleLock(){view3.locked=!view3.locked}
// Slide an unlocked view by hand, in yard units.
export function slideView(x:number,z:number){
  if(view3.locked)return
  view3.x+=x;view3.z+=z
}
// Keep sliding while a key or stick is held, from -1 to 1 each way.
export function steer(x:number,z:number){ask.x=x;ask.z=z}
// A spring that never overshoots. It starts gently, where plain easing starts with a jerk.
function spring(s:{at:number;speed:number},to:number,rate:number,dt:number){
  const off=s.at-to,push=(s.speed+rate*off)*dt,fade=Math.exp(-rate*dt)
  s.at=to+(off+push)*fade;s.speed=(s.speed-rate*push)*fade
}
export function followAnt(camera:PerspectiveCamera,a:Champion,time:number){
  const dt=time-now,x=a.x/scale,z=a.z/scale,land=ground(a.x,a.z)/scale
  const cut=fresh||dt>.4||dt<0
  now=time;fresh=false
  // Jumps move the ant and not the view: stay at the height it left, unless the ground rises or it falls past that.
  foot=cut||a.y/scale<land+.01?a.y/scale:Math.min(foot,a.y/scale)
  const y=Math.max(land,foot)
  if(cut){eye.at=y;eye.speed=view3.x=view3.z=pace.x=pace.z=0}
  else{
    spring(eye,y,4,dt)
    for(const k of ['x','z'] as const){
      pace[k]+=clamp((view3.locked?0:ask[k]*14)-pace[k],-70*dt,70*dt)
      if(view3.locked){slide[k].at=view3[k];spring(slide[k],0,9,dt);view3[k]=slide[k].at}
      else{view3[k]+=pace[k]*dt;slide[k].speed=0}
    }
    view3.x=clamp(view3.x,-32-x,32-x);view3.z=clamp(view3.z,-24-z,24-z)
  }
  Object.assign(ant3,{x,y:a.y/scale,z})
  camera.position.set(x+view3.x,eye.at+.2+reach*Math.sin(rise),z+view3.z+reach*Math.cos(rise))
  camera.rotation.set(-down,0,0)
}
