// Holds the walking view and the map to limits taken from research on motion sickness and from well-known games.
// Plays the real controls and the real camera at four frame rates and prints a pass or a fail for each check.
// Run: node docs/audit/camera.ts   (a few seconds, no browser)
import * as T from 'three'
import { hills, spots } from '../../src/sim/board.ts'
import { champion, ground, scale, walk, type Champion } from '../../src/sim/walk.ts'
import type { World } from '../../src/sim/world.ts'
import { blend, remember } from '../../src/client/blend.ts'
import { birdsEye, flyHome, flyToHill, flyToSpot, resetZoom } from '../../src/client/zoom.ts'
import { followAnt, heading, lens, lookToward, resetView, turnView, view3 } from '../../src/client/follow.ts'

let clock=1000
performance.now=()=>clock*1000
const deg=180/Math.PI,wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
type Frame={t:number;yaw:number;pitch:number;x:number;y:number;z:number;ax:number;ay:number;az:number;seen:boolean;low:number}
type Part=[x:number,y:number,seconds:number,each?:()=>void]
// One run: which keys are held and for how long, drawn at hz frames a second.
function run(x:number,z:number,look:[number,number],parts:Part[],hz=60){
  const a=champion('g') as Champion,s={players:[{ant:a}]} as World,camera=new T.PerspectiveCamera(lens,1.6,.05,180)
  const d=new T.Vector3(),v=new T.Vector3(),frames:Frame[]=[]
  Object.assign(a,{x:x*scale,z:z*scale,y:ground(x*scale,z*scale),facing:Math.atan2(look[0],look[1])})
  clock+=10;resetView();lookToward(...look);followAnt(camera,a,clock)
  let bank=0,sum=view3.yaw,was=view3.yaw
  for(const [kx,ky,seconds,each] of parts)for(let i=0;i<seconds*hz;i++){
    clock+=1/hz;bank+=60/hz;each?.()
    while(bank>=1-1e-6){bank--;remember(s);const go=heading(kx,ky);walk(a,{x:go.x,y:go.y,a:false})}
    const settle=blend(Math.max(0,bank),s)
    followAnt(camera,a,clock);camera.updateMatrixWorld();camera.getWorldDirection(d)
    sum+=wrap(view3.yaw-was);was=view3.yaw
    v.set(a.x/scale,a.y/scale+.1,a.z/scale).project(camera)
    frames.push({t:clock,yaw:sum*deg,pitch:Math.asin(d.y)*deg,x:camera.position.x,y:camera.position.y,z:camera.position.z,
      ax:a.x/scale,ay:a.y/scale,az:a.z/scale,seen:Math.abs(v.x)<1&&Math.abs(v.y)<1&&v.z<1,low:v.y})
    settle()
  }
  return frames
}
// Speeds are taken over a twentieth of a second, about what an eye can follow.
function rates(f:Frame[],key:'yaw'|'pitch'){
  const gap=Math.max(1,Math.round(.05/(f[1].t-f[0].t))),speed=f.slice(gap).map((b,i)=>(b[key]-f[i][key])/(b.t-f[i].t))
  const change=speed.slice(gap).map((b,i)=>(b-speed[i])/(f[i+gap].t-f[i].t))
  const top=(a:number[])=>a.reduce((m,v)=>Math.max(m,Math.abs(v)),0)
  const two=Math.round(2/(f[1].t-f[0].t)),mean=top(f.slice(two).map((b,i)=>(b[key]-f[i][key])/2))
  let flips=0,side=0
  for(const v of speed)if(Math.abs(v)>3){if(side&&Math.sign(v)!==side)flips++;side=Math.sign(v)}
  return {speed:top(speed),change:top(change),mean,flips}
}
let failed=0
function check(what:string,value:number,limit:number,unit:string,why='',least=false){
  const ok=least?value>=limit:value<=limit
  if(!ok)failed++
  console.log(`${ok?'pass':'FAIL'}  ${what.padEnd(58)} ${value.toFixed(value<10?2:0).padStart(6)} ${unit.padEnd(6)} ${least?'at least':'at most'} ${limit}${why?'   '+why:''}`)
}
const open:[number,number]=[0,-10],up:[number,number]=[0,-1]
const settled=(f:Frame[],by:number)=>{const end=f[0].yaw+by*deg,i=f.findLastIndex(p=>Math.abs(p.yaw-end)>7);return f[Math.min(f.length-1,i+1)].t-f[0].t}
console.log('Turning by itself')
{ const f=run(...open,up,[[1,0,5]]),r=rates(f,'yaw')
  check('hold a side: fastest turn',r.speed,48,'°/s','Mario 64 turns itself at 32 to 42')
  check('hold a side: how sharply the turn starts and stops',r.change,200,'°/s²')
  check('hold a side: changes of direction',r.flips,0,'')
  check('hold a side: time until the view is behind you',settled(f,-Math.PI/2),2.6,'s') }
{ const f=run(...open,up,[[0,1,6]]),r=rates(f,'yaw')
  check('turn right round: fastest turn',r.speed,62,'°/s','sickness peaked at 60 in a drum study')
  check('turn right round: how sharply the turn starts and stops',r.change,200,'°/s²')
  check('turn right round: changes of direction',r.flips,0,'')
  check('turn right round: time until the view is behind you',settled(f,Math.sign(f.at(-1)!.yaw-f[0].yaw)*Math.PI),4,'s') }
{ const f=run(...open,up,[[1,-1,3]]),r=rates(f,'yaw')
  check('forward and to one side: average over 2 seconds',r.mean,27,'°/s','where unease began in a headset study') }
{ const tap:Part[]=[];for(let i=0;i<6;i++)tap.push([-1,0,.18],[0,0,.06],[1,0,.18],[0,0,.06])
  const r=rates(run(...open,up,[...tap,[0,0,1]]),'yaw')
  check('quick taps left and right: fastest turn',r.speed,48,'°/s')
  check('quick taps left and right: how sharply it starts and stops',r.change,200,'°/s²') }
{ const f=run(...open,up,[[1,0,1],[0,0,1.5]]),at=f.findIndex(p=>p.t-f[0].t>=1),end=f.at(-1)!
  check('let go: how far the view carries on',Math.abs(end.yaw-f[at].yaw),7,'°')
  check('let go: how long it carries on',f.findLast(p=>Math.abs(p.yaw-end.yaw)>.1)!.t-f[at].t,.35,'s') }
{ let n=0;const f=run(...open,up,[[0,-1,.5],[0,-1,.25,()=>{n++;turnView(.03,0)}],[1,0,2.5]]),from=f.findIndex(p=>p.t-f[0].t>=.85)
  check('after the mouse: wait before it turns by itself',f.slice(from).find(p=>Math.abs(p.yaw-f[from].yaw)>1)!.t-f[from].t+.1,.8,'s','Cinemachine waits 1',true) }
console.log('Standing still and going straight')
{ const f=run(...open,up,[[0,0,3]]);check('stand still: camera movement',Math.hypot(f.at(-1)!.x-f[0].x,f.at(-1)!.z-f[0].z)+Math.abs(rates(f,'yaw').speed),.001,'') }
{ const f=run(0,-4,up,[[0,-1,3.2]]),s=f.slice(60),gap=s.map(p=>Math.hypot(p.x-p.ax,p.z-p.az))
  check('steady walk: change in distance to your ant',100*(Math.max(...gap)-Math.min(...gap))/gap[0],10,'%')
  check('steady walk: turning',rates(f,'yaw').speed,.5,'°/s') }
console.log('Over the hills, from 8 sides each')
{ let pitch=0,change=0,seen=0,clear=0,all=0,bob=0,yaw=0
  for(const h of Object.values(hills))for(let k=0;k<8;k++){
    const w=k*Math.PI/4,f=run(h.x+Math.sin(w)*9,h.z+Math.cos(w)*9,[-Math.sin(w),-Math.cos(w)],[[0,-1,8]]),r=rates(f,'pitch')
    pitch=Math.max(pitch,r.speed);change=Math.max(change,r.change);yaw=Math.max(yaw,rates(f,'yaw').speed)
    // How often the lens goes up and down again while the ant only climbs, then only descends.
    for(const p of f){all++;seen+=+p.seen;clear+=+(p.low>-.86)}
    const vy=f.slice(3).map((b,i)=>(b.y-f[i].y)/(b.t-f[i].t));let side=0,flips=0
    for(const v of vy)if(Math.abs(v)>.12){if(side&&Math.sign(v)!==side)flips++;side=Math.sign(v)}
    bob=Math.max(bob,flips)
  }
  check('fastest tilt',pitch,15,'°/s','our estimate: 10')
  check('how sharply the tilt starts and stops',change,60,'°/s²')
  check('turning by itself',yaw,.5,'°/s')
  check('times the lens changes between rising and falling',bob,3,'')
  check('your ant is in the picture',100*seen/all,99.5,'%','',true)
  check('your ant is above the keys along the bottom',100*clear/all,99,'%','',true) }
console.log('The same walk at other frame rates')
{ const parts:Part[]=[[0,-1,1],[1,0,1.5],[0,0,.8],[0,1,2]],base=run(...open,up,parts,60)
  for(const hz of [30,120,144]){
    const f=run(...open,up,parts,hz);let worst=0
    for(const p of f){const q=base[Math.min(base.length-1,Math.round((p.t-f[0].t)*60))];worst=Math.max(worst,Math.hypot(p.x-p.ax-q.x+q.ax,p.z-p.az-q.z+q.az))}
    check(`${hz} frames a second: camera off its 60 frame path`,100*worst/1.55,6,'%','of its distance to you')
  } }
console.log('Moves on the map')
{ // The biggest change of speed from one picture to the next, as a share of the fastest speed. Easing alone makes about 7%.
  const fly=(moves:[number,()=>void][],seconds:number)=>{
    const camera=new T.PerspectiveCamera(42,1.6,.1,180),at:T.Vector3[]=[]
    clock+=10;resetZoom();birdsEye(camera,clock)
    for(let i=0;i<seconds*60;i++){for(const [t,go] of moves)if(Math.round(t*60)===i)go();clock+=1/60;birdsEye(camera,clock);at.push(camera.position.clone())}
    const v=at.slice(1).map((p,i)=>p.clone().sub(at[i]).multiplyScalar(60)),top=Math.max(...v.map(p=>p.length()))
    return 100*Math.max(...v.slice(1).map((p,i)=>p.distanceTo(v[i])))/top
  }
  const [first,...others]=Object.keys(hills),last=others.at(-1)!
  check('fly to a hill: biggest step in speed',Math.max(...[first,...others].map(id=>fly([[.1,()=>flyToHill(id)]],3))),20,'%','of its top speed')
  check('change your mind on the way: biggest step in speed',fly([[.1,()=>flyToHill(first)],[.5,()=>flyToHill(last)],[.9,()=>flyHome()]],4),20,'%')
  check('fly to a single ant: biggest step in speed',Math.max(...Object.keys(spots).map(id=>fly([[.1,()=>flyToSpot(id)]],3))),20,'%') }
console.log(failed?`${failed} checks failed`:'Every check passed')
process.exitCode=failed?1:0
