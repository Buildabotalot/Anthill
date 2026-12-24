// The third person camera. It stays behind your ant, pulls back until the hilltop ahead fits on screen, and lets you look around.
import type { PerspectiveCamera } from 'three'
import { ground, scale, type Champion } from '../sim/walk.ts'

const height=(x:number,z:number)=>ground(x*scale,z*scale)/scale
const clamp=(v:number,low:number,high:number)=>Math.min(high,Math.max(low,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export const view3={yaw:0,tilt:0}
// Wider than the map's lens, so a close camera still takes in a whole hill.
export const lens=54
let touched=-9,now=0,distance=0,aim=0,lift=0,eyeY=0,going=0
export function resetView(yaw:number){view3.yaw=yaw;view3.tilt=0;touched=-9;distance=0}
// Turn and tilt by hand. The camera leaves you alone for a second afterwards.
export function lookAround(turn:number,tilt:number){
  if(!turn&&!tilt)return
  view3.yaw+=turn;view3.tilt=clamp(view3.tilt+tilt,-.4,.32);touched=now
}
// The lowest angle from the ant to a lens this far back that clears the ground, starting from the one asked for.
export function clearAngle(x:number,y:number,z:number,yaw:number,distance:number,angle:number){
  const dx=Math.sin(yaw),dz=Math.cos(yaw)
  for(let i=1;i<=32;i++){
    const d=distance*i/32
    while(angle<1.5&&y+.22+d*Math.sin(angle)<height(x+dx*d*Math.cos(angle),z+dz*d*Math.cos(angle))+.12+.2*i/32)angle+=.018
  }
  return Math.min(1.5,angle)
}
// How far back, how high and which way to look so the ant and the ground rising ahead of it are both in frame.
export function frameAnt(x:number,y:number,z:number,yaw:number,party:boolean,tilt=0,room=.78){
  const dx=Math.sin(yaw),dz=Math.cos(yaw)
  for(let d=party?3.1:2.6;;d+=.3){
    const angle=clearAngle(x,y,z,yaw,d,clamp((party?.4:.32)-tilt*.55,.03,1.2)),back=d*Math.cos(angle),eye=y+.22+d*Math.sin(angle)
    let top=-1
    for(let t=.6;t<13;t+=.4)top=Math.max(top,Math.atan2(height(x-dx*t,z-dz*t)+.35-eye,back+t))
    const low=Math.atan2(y+.1-eye,back)
    if(top-low<(party?.65:room)||d>5.6)return {distance:d,angle,aim:(party?clamp(top-.41,low+.09,low+.21):clamp(top-.38,low+.24,low+.4))+tilt}
  }
}
// How far in front of the lens the ant is, along the ground. The grass in between lies down.
export const antAhead=()=>(distance||2.6)*Math.cos(lift)+.4
export function followAnt(camera:PerspectiveCamera,a:Champion,time:number){
  const dt=time-now,x=a.x/scale,y=a.y/scale,z=a.z/scale,party=a.count>0
  now=time
  const cut=dt>.4||dt<0||!distance,ease=(rate:number)=>cut?1:1-Math.exp(-rate*dt)
  const pace=Math.min(1,Math.hypot(a.vx,a.vz)/14)
  // Keep swinging in behind for a moment after the ant stops.
  going=Math.max(pace,going-1.2*Math.max(0,dt))
  if(!cut&&going>.1&&time-touched>1){
    const off=wrap(a.facing+Math.PI-view3.yaw)
    // Running at the lens doesn't spin it round, unless the ant is walking itself somewhere.
    view3.yaw+=(a.route.length?clamp(off,-1,1)*2.4:Math.sin(off)*1.7)*going*dt
    view3.tilt*=Math.exp(-2*dt)
  }
  const want=frameAnt(x,y,z,view3.yaw,party,view3.tilt)
  distance+=(want.distance-distance)*ease(2.5);aim+=(want.aim-aim)*ease(4);lift+=(want.angle-lift)*ease(5);eyeY+=(y-eyeY)*ease(12)
  const angle=clearAngle(x,eyeY,z,view3.yaw,distance,lift),back=distance*Math.cos(angle)
  const sx=Math.sin(view3.yaw),sz=Math.cos(view3.yaw)
  camera.position.set(x+sx*back,eyeY+.22+distance*Math.sin(angle),z+sz*back)
  camera.lookAt(camera.position.x-sx*Math.cos(aim),camera.position.y+Math.sin(aim),camera.position.z-sz*Math.cos(aim))
}
