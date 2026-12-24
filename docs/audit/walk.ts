// Walks an ant up to and over every hill from 8 sides, runs circles and U-turns, and checks what the camera shows.
// Run: node docs/audit/walk.ts   (a few seconds, no browser)
import * as T from 'three'
import { hills } from '../../src/sim/board.ts'
import { champion, ground, scale, walk, type Champion } from '../../src/sim/walk.ts'
import type { World } from '../../src/sim/world.ts'
import { blend, remember } from '../../src/client/blend.ts'
import { followAnt, lens, lookAhead, resetView, view3 } from '../../src/client/follow.ts'

const camera=new T.PerspectiveCamera(lens,1.6,.1,180), v=new T.Vector3(), forward=new T.Vector3(), old=new T.Vector3()
let time=100
const height=(x:number,z:number)=>ground(x*scale,z*scale)/scale
const seen=(x:number,y:number,z:number)=>{ v.set(x,y,z).project(camera); return Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1 }
const clear=(x:number,y:number,z:number)=>{ for(let i=1;i<20;i++){ const p=camera.position,t=i/20; if(p.y+(y-p.y)*t<height(p.x+(x-p.x)*t,p.z+(z-p.z)*t)-.02)return false } return true }
// One step of real input: x and y are what the player pushes, as seen on screen.
function step(a:Champion,x:number,y:number,more={}) {
  const c=Math.cos(view3.yaw),s=Math.sin(view3.yaw)
  walk(a,{x:x*c+y*s,y:y*c-x*s,a:false,...more}); followAnt(camera,a,time+=1/60); camera.updateMatrixWorld()
}
function put(x:number,z:number,yaw:number) { const a=champion('g'); Object.assign(a,{x:x*scale,z:z*scale,y:ground(x*scale,z*scale),facing:yaw+Math.PI}); resetView(yaw); time+=5; followAnt(camera,a,time); camera.updateMatrixWorld(); return a }
const sum={frames:0,ant:0,hidden:0,top:0,near:0,swing:0,size:0,far:0,slope:0,air:0,tilt:0}
for(const h of Object.values(hills))for(let k=0;k<8;k++){
  const yaw=k*Math.PI/4, a=put(h.x+Math.sin(yaw)*11,h.z+Math.cos(yaw)*11,yaw)
  for(let i=0;i<540;i++){
    step(a,0,-1); const x=a.x/scale,y=a.y/scale,z=a.z/scale,d=Math.hypot(x-h.x,z-h.z)
    sum.frames++; sum.ant+=+seen(x,y+.15,z); sum.hidden+=+!clear(x,y+.2,z)
    if(i>30&&d>3&&d<11&&(h.x-x)*Math.sin(yaw)+(h.z-z)*Math.cos(yaw)<0){ sum.near++; sum.top+=+seen(h.x,3.9,h.z) }
    camera.getWorldDirection(forward); const past=(h.x-x)*Math.sin(yaw)+(h.z-z)*Math.cos(yaw)>0
    if(past&&d<7.9){ sum.slope++; sum.air+=+(y>height(x,z)+.003); sum.tilt+=Math.abs(Math.asin(forward.y)-Math.asin(old.y))*57.3 }
    if(i)sum.swing=Math.max(sum.swing,forward.angleTo(old)*60*57.3); old.copy(forward)
    sum.far=Math.max(sum.far,camera.position.distanceTo(v.set(x,y,z)))
  }
}
const pc=(a:number,b:number)=>(100*a/b).toFixed(1)+'%'
console.log(`Over 6 hills from 8 sides, ${sum.frames} frames`)
console.log(`  ant on screen ${pc(sum.ant,sum.frames)}, hidden behind ground ${pc(sum.hidden,sum.frames)}, farthest camera ${sum.far.toFixed(1)} units`)
console.log(`  hilltop on screen while walking up to it ${pc(sum.top,sum.near)}`)
console.log(`  fastest camera swing ${sum.swing.toFixed(0)} degrees a second`)
console.log(`On the way down from the top: ${pc(sum.air,sum.slope)} of the time in the air, the view tilts ${(sum.tilt/48).toFixed(0)} degrees in total`)
{ let works=0,rise=0; const h=hills.c
  for(let at=20;at<200;at++){ const a=put(h.x,h.z,0); let up=false; for(let i=0;i<at+9;i++){walk(a,{x:0,y:-1,a:false,jump:i>=at&&i<at+3}); up||=i>=at&&a.vy>9} works+=+up }
  const a=put(0,16.5,Math.PI/2), from=camera.position.y; for(let i=0;i<60;i++){step(a,0,0,{jump:i<3}); rise=Math.max(rise,camera.position.y-from)}
  console.log(`Jump presses on the way down that work: ${pc(works,180)}. A jump on flat ground lifts the camera ${rise.toFixed(2)} units`) }
const flat=()=>put(0,16.5,Math.PI/2)
{ const a=flat(); let t=0; while(Math.hypot(a.vx,a.vz)<12.6&&t<200){step(a,0,-1);t++} console.log(`Start: 90% of top speed in ${(t/60).toFixed(2)} s`); let d=0,x=a.x,z=a.z; for(t=0;Math.hypot(a.vx,a.vz)>.2&&t<200;t++)step(a,0,0); d=Math.hypot(a.x-x,a.z-z)/scale; console.log(`Stop: ${(t/60).toFixed(2)} s, sliding ${d.toFixed(2)} units`) }
{ const a=flat(); for(let i=0;i<60;i++)step(a,0,-1); const f=a.facing; let worst=0,t=0; for(;t<200&&Math.cos(a.facing-f)>-.98;t++){const b=a.facing;step(a,0,1);worst=Math.max(worst,Math.abs(Math.atan2(Math.sin(a.facing-b),Math.cos(a.facing-b))))} console.log(`U-turn: ${(t/60).toFixed(2)} s, biggest turn in one frame ${(worst*57.3).toFixed(0)} degrees`) }
// The camera starts 90 degrees off an ant that keeps running straight, and has to swing in behind it.
for(const [name,press] of [['On its own',false],['With C',true]] as const){
  const a=flat(), run=()=>{walk(a,{x:-1,y:0,a:false}); followAnt(camera,a,time+=1/60)}, off=()=>Math.acos(Math.cos(a.facing+Math.PI-view3.yaw))*57.3
  for(let i=0;i<60;i++)run(); resetView(0); run(); if(press)lookAhead(); let t=0; while(off()>15&&t<300){run();t++}
  console.log(`${name}, the camera gets from 90 degrees off to behind a running ant in ${(t/60).toFixed(2)} s`)
}
{ const a=flat(); let turned=0; const xs:number[]=[]; for(let i=0;i<900;i++){const b=a.facing; step(a,-1,0); if(i>300){xs.push(a.x/scale); turned+=Math.acos(Math.cos(a.facing-b))*57.3}} console.log(`Holding left turns the ant ${(turned/599*60).toFixed(0)} degrees a second, in a circle ${(Math.max(...xs)-Math.min(...xs)).toFixed(1)} units across`) }
// How much each frame's movement differs from the average on a steady run, with browser times rounded to 0.1 ms like the real loop gets.
function uneven(hz:number,blended:boolean) {
  const a=champion('g'), s={players:[{ant:a}]} as World, moves:number[]=[]; Object.assign(a,{x:-70,z:0,y:0,facing:Math.PI/2})
  let last=0,bank=0,x=a.x
  for(let n=1;n<=340;n++){ const now=Math.round(n*1e4/hz)/10; bank+=(now-last)/1000*60; last=now; while(bank>=1){bank--;remember(s);walk(a,{x:1,y:0,a:false})} const settle=blend(blended?bank:1,s); if(n>100)moves.push(a.x-x); x=a.x; settle() }
  const mean=moves.reduce((p,m)=>p+m)/moves.length; return (100*Math.sqrt(moves.reduce((p,m)=>p+(m-mean)**2,0)/moves.length)/mean).toFixed(0)+'%'
}
console.log(`Unevenness from frame to frame: ${uneven(60,true)} at 60 Hz, ${uneven(120,true)} at 120 Hz (${uneven(60,false)} and ${uneven(120,false)} without blending)`)
