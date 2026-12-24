// The third person camera. It stays behind your ant, pulls back until the hilltop ahead fits on screen, and lets you look around.
import type { PerspectiveCamera } from 'three'
import { ground, scale, type Champion } from '../sim/walk.ts'

const height=(x:number,z:number)=>ground(x*scale,z*scale)/scale
const clamp=(v:number,low:number,high:number)=>Math.min(high,Math.max(low,v))
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
export const view3={yaw:0,tilt:0}
// Wider than the map's lens, so a close camera still takes in a whole hill.
export const lens=54
let touched=-9,now=0,distance=0,eyeY=0,foot=0,going=0
const aim={at:0,speed:0},lift={at:0,speed:0},swing={at:0,speed:0}
// What the keys or the stick ask for, from -1 to 1, and how fast the view is turning so far.
const ask={turn:0,tilt:0},pace={turn:0,tilt:0}
let ahead=0
export function resetView(yaw:number){view3.yaw=yaw;view3.tilt=0;touched=-9;distance=ahead=0}
// Turn and tilt by hand. The camera leaves you alone for a second afterwards.
export function lookAround(turn:number,tilt:number){
  if(!turn&&!tilt)return
  view3.yaw+=turn;view3.tilt=clamp(view3.tilt+tilt,-.4,.32);touched=now;ahead=0
}
// Turn and tilt at a steady speed while a key or stick is held.
export function steer(turn:number,tilt:number){ask.turn=turn;ask.tilt=tilt}
// Swing round behind the ant, quickly but not at once.
export function lookAhead(){ahead=.4;swing.speed=0;touched=-9}
function turnByHand(dt:number){
  const top={turn:2.16,tilt:.84},near=(ask.tilt>0?.32-view3.tilt:view3.tilt+.4)/.1
  const goal={turn:ask.turn*top.turn,tilt:ask.tilt*top.tilt*clamp(near,0,1)}
  // Up to speed in .12 s, and slower over the last bit of tilt, so neither end is a jolt.
  for(const k of ['turn','tilt'] as const)pace[k]+=clamp(goal[k]-pace[k],-top[k]*dt/.12,top[k]*dt/.12)
  lookAround(pace.turn*dt,pace.tilt*dt)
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
// Tilt gently before a slope and stay tilted across a ledge, by asking one and two units ahead of the ant too.
// No hillside needs more than .92. A steeper answer is the side of a prop, which can wait until the ant is there.
function steadyAngle(x:number,y:number,z:number,yaw:number,distance:number,angle:number){
  const here=clearAngle(x,y,z,yaw,distance,angle)
  const [near,far]=[1,2].map(k=>{
    const px=x-k*Math.sin(yaw),pz=z-k*Math.cos(yaw),need=clearAngle(px,height(px,pz),pz,yaw,distance,angle)
    return need>.92?here:need
  })
  return clearAngle(x,y,z,yaw,distance,(Math.max(here,near,far)+Math.max(here,near)+here)/3)
}
// How far back, how high and which way to look so the ant and the ground rising ahead of it are both in frame.
export function frameAnt(x:number,y:number,z:number,yaw:number,party:boolean,tilt=0,room=.78){
  const dx=Math.sin(yaw),dz=Math.cos(yaw)
  for(let d=party?3.1:2.6;;d+=.3){
    const angle=steadyAngle(x,y,z,yaw,d,clamp((party?.4:.32)-tilt*.55,.03,1.2)),back=d*Math.cos(angle),eye=y+.22+d*Math.sin(angle)
    let top=-1
    for(let t=.6;t<13;t+=.4)top=Math.max(top,Math.atan2(height(x-dx*t,z-dz*t)+.35-eye,back+t))
    const low=Math.atan2(y+.1-eye,back)
    if(top-low<(party?.65:room)||d>5.6)return {distance:d,angle,aim:(party?clamp(top-.41,low+.09,low+.21):clamp(top-.38,low+.24,low+.4))+tilt}
  }
}
// How far in front of the lens the ant is, along the ground. The grass in between lies down.
export const antAhead=()=>(distance||2.6)*Math.cos(lift.at)+.4
// A spring that never overshoots. It starts gently, where plain easing starts with a jerk.
function spring(s:{at:number;speed:number},to:number,rate:number,dt:number,cut:boolean){
  if(cut){s.at=to;s.speed=0;return}
  const off=s.at-to,push=(s.speed+rate*off)*dt,fade=Math.exp(-rate*dt)
  s.at=to+(off+push)*fade;s.speed=(s.speed-rate*push)*fade
}
export function followAnt(camera:PerspectiveCamera,a:Champion,time:number){
  const dt=time-now,x=a.x/scale,z=a.z/scale,party=a.count>0
  now=time
  const cut=dt>.4||dt<0||!distance,ease=(rate:number)=>cut?1:1-Math.exp(-rate*dt)
  // Jumps move the ant and not the view: stay at the height it left, unless the ground rises or it falls past that.
  const land=height(x,z)
  foot=cut||a.y/scale<land+.01?a.y/scale:Math.min(foot,a.y/scale)
  const y=Math.max(land,foot)
  const speed=Math.min(1,Math.hypot(a.vx,a.vz)/14)
  // Keep swinging in behind for a moment after the ant stops.
  going=Math.max(speed,going-1.2*Math.max(0,dt))
  if(!cut)turnByHand(dt)
  const off=wrap(a.facing+Math.PI-view3.yaw),free=clamp((time-touched-1)/.5,0,1)
  if(ahead>0&&!cut){
    ahead-=dt
    swing.at=view3.yaw;spring(swing,view3.yaw+off,15,dt,false);view3.yaw=swing.at
    view3.tilt*=Math.exp(-10*dt)
  }else if(!cut&&going>.1){
    // Running at the lens doesn't spin it round, unless the ant is walking itself somewhere.
    view3.yaw+=(a.route.length?clamp(off,-1,1)*2.4:Math.sin(off)*1.2)*going*free*dt
    view3.tilt*=Math.exp(-2*free*dt)
  }
  // Looking up or down by hand skips the springs, so it answers at once.
  const tilt=view3.tilt,want=frameAnt(x,y,z,view3.yaw,party,tilt)
  spring(aim,want.aim-tilt,5,dt,cut);spring(lift,want.angle+tilt*.55,5,dt,cut)
  distance+=(want.distance-distance)*ease(2.5);eyeY+=(y-eyeY)*ease(12)
  const angle=clearAngle(x,eyeY,z,view3.yaw,distance,lift.at-tilt*.55),back=distance*Math.cos(angle),look=aim.at+tilt
  const sx=Math.sin(view3.yaw),sz=Math.cos(view3.yaw)
  camera.position.set(x+sx*back,eyeY+.22+distance*Math.sin(angle),z+sz*back)
  camera.lookAt(camera.position.x-sx*Math.cos(look),camera.position.y+Math.sin(look),camera.position.z-sz*Math.cos(look))
}
