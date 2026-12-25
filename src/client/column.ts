// Gives the ants you see on foot some weight. For looks only: the game's own positions never change.
import { scale, solids, stems } from '../sim/walk.ts'

// Pushing something heavy holds the drawn ant back a little. It never falls further behind than half its length, so
// what you see and where you are still agree.
const most=.34
// Seeds and crumbs hardly count. A bottle cap is about .06 and a sugar cube .1.
const effort=(load:number)=>1-Math.exp(-Math.max(0,load-.008)/.035)
const held=new Map<string,{x:number;z:number;ox:number;oz:number;strain:number}>()
export function heave(id:string,x:number,z:number,load:number,dt:number){
  let h=held.get(id)
  if(!h||Math.hypot(x-h.x,z-h.z)>.6)held.set(id,h={x,z,ox:0,oz:0,strain:0})
  const dx=x-h.x,dz=z-h.z,moved=Math.hypot(dx,dz)
  h.strain+=(effort(load)-h.strain)*(1-Math.exp(-14*dt))
  const slow=.75*h.strain*(1-Math.hypot(h.ox,h.oz)/most)
  h.ox-=dx*slow;h.oz-=dz*slow
  // It catches up while it walks, so an ant that has stopped stays put.
  const back=Math.hypot(h.ox,h.oz),keep=back?Math.max(0,1-.3*moved*(1-h.strain)/back):0
  h.ox*=keep;h.oz*=keep;h.x=x;h.z=z
  return {x:x+h.ox,z:z+h.oz,strain:h.strain}
}

// ---- The ants you bring ----
// They walk behind you in a loose double line. Each one has its own place on the path you took and gets there on its own
// legs: it speeds up, slows down, turns, and steps around the others.
export interface Marcher { x:number; z:number; vx:number; vz:number; way:number; walk:number; resting:boolean; idle:number; best:number; tx:number; tz:number }
interface Column { x:number; z:number; vx:number; vz:number; path:number[][]; line:Marcher[] }
const columns=new Map<string,Column>()
const first=.6,gap=.42,wide=.19,crumb=.08
const trunks=[...solids,...stems.map(v=>({x:v.x/scale,z:v.z/scale,r:.05}))]
const chance=(n:number)=>{const v=Math.sin(n*78.233)*43758.5453;return v-Math.floor(v)}
const clamp=(v:number,most:number)=>Math.max(-most,Math.min(most,v))
// Where the ant at place j belongs: that far back along the path, a little to its own side.
function place(c:Column,j:number){
  let need=first+j*gap+.1*(chance(j+.5)-.5),x=c.x,z=c.z,dx=0,dz=1
  for(const [px,pz] of c.path){
    const d=Math.hypot(x-px,z-pz)
    if(d<1e-6)continue
    dx=(x-px)/d;dz=(z-pz)/d
    if(d>=need)break
    need-=d;x=px;z=pz
  }
  const side=(j%2?1:-1)*wide*(.7+.6*chance(j))
  return {x:x-dx*need+dz*side,z:z-dz*need-dx*side,way:Math.atan2(dx,dz)}
}
function lay(x:number,z:number,way:number,trail:number[][]):Column{
  const path=[[x,z],...trail.filter(([px,pz])=>Math.hypot(px-x,pz-z)>.05)],[ex,ez]=path[path.length-1],[bx,bz]=path.length>1?path[path.length-2]:[ex+Math.sin(way),ez+Math.cos(way)]
  const d=Math.hypot(bx-ex,bz-ez)||1
  path.push([ex-(bx-ex)/d*9,ez-(bz-ez)/d*9])
  return {x,z,vx:0,vz:0,path,line:[]}
}
function step(c:Column,loads:(j:number)=>number,tick:number){
  const pace=Math.hypot(c.vx,c.vz),lx=pace?c.vx/pace:0,lz=pace?c.vz/pace:0
  c.line.forEach((a,j)=>{
    const to=place(c,j),dx=to.x-a.x,dz=to.z-a.z,off=Math.hypot(dx,dz),flow=Math.hypot(to.x-a.tx,to.z-a.tz)/tick
    let vx=(to.x-a.tx)/tick+dx*4,vz=(to.z-a.tz)/tick+dz*4
    a.tx=to.x;a.tz=to.z
    // Close enough is good enough, and so is as close as it can get.
    if(flow>=.05||off<a.best-.03){a.best=flow<.05?off:9;a.idle=0}else a.idle+=tick
    a.resting=flow<.05&&(off<(a.resting?.2:.05)||a.idle>.6)
    if(a.resting)vx=vz=0
    // Hurry when far behind, but never faster than legs can go.
    const top=Math.min(5.5,Math.max(1.6,flow*1.3)+Math.min(1.1,Math.max(0,off-.5))*1.6)*(1-.5*effort(loads(j))),fast=Math.hypot(vx,vz)
    if(fast>top){vx*=top/fast;vz*=top/fast}
    // You're walking back through them: stop following and get out of the way.
    const ex=a.x-c.x,ez=a.z-c.z,ahead=ex*lx+ez*lz,beside=ex*lz-ez*lx,near=Math.hypot(ex,ez)
    const dodge=pace>.4&&ahead>-.2&&ahead<1.5&&Math.abs(beside)<.44
    if(dodge){vx*=.25;vz*=.25}
    // Leave room for each other.
    c.line.forEach((b,i)=>{
      const ex=a.x-b.x,ez=a.z-b.z,d=Math.hypot(ex,ez),room=.33
      if(i!==j&&d<(a.resting?.8:1)*room){const k=(room-d)*18/Math.max(.02,d);vx+=ex*k;vz+=ez*k}
    })
    // And for you.
    const yours=a.resting?.4:.5
    if(near<yours){const k=(yours-near)*9/Math.max(.02,near);vx+=ex*k;vz+=ez*k}
    if(dodge){
      const k=(.44-Math.abs(beside))*12*((beside||(j%2?1:-1))>0?1:-1);vx+=lz*k;vz-=lx*k
    }
    const ax=vx-a.vx,az=vz-a.vz,change=Math.min(1,(dodge?45:18)*tick/Math.max(1e-6,Math.hypot(ax,az)))
    a.vx+=ax*change;a.vz+=az*change
    if(a.resting&&Math.hypot(a.vx,a.vz)<.002)a.vx=a.vz=0
    const wx=a.x,wz=a.z
    a.x+=a.vx*tick;a.z+=a.vz*tick
    if(a.vx||a.vz)for(const b of trunks){
      const ex=a.x-b.x,ez=a.z-b.z,d=Math.hypot(ex,ez),r=b.r+.14
      if(d<r){a.x=b.x+(d?ex/d:1)*r;a.z=b.z+(d?ez/d:0)*r}
    }
    // A log in the way really stops it, so go by how far it got.
    a.vx=(a.x-wx)/tick;a.vz=(a.z-wz)/tick
    const speed=Math.hypot(a.vx,a.vz)
    a.walk+=speed*tick*12.6
    if(speed>.12){const turn=Math.atan2(a.vx,a.vz)-a.way;a.way+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn))*11,8)*tick}
  })
}
// x, z and way are your ant as drawn. trail is where it has been, newest first, and from is where a new ant sets off.
export function column(id:string,x:number,z:number,way:number,count:number,dt:number,trail:number[][],from:(j:number)=>number[]|null,loads:(j:number)=>number){
  let c=columns.get(id)
  const fresh=!c||dt>.4||Math.hypot(x-c.x,z-c.z)>.9
  if(!count){columns.delete(id);return []}
  if(!c||fresh)columns.set(id,c=lay(x,z,way,trail))
  while(c.line.length<count){
    const j=c.line.length,to=place(c,j),at=fresh?null:from(j)
    c.line.push({x:at?at[0]:to.x,z:at?at[1]:to.z,vx:0,vz:0,way:at?Math.atan2(to.x-at[0],to.z-at[1]):to.way,walk:j*2.1,resting:!at,idle:0,best:9,tx:to.x,tz:to.z})
  }
  c.line.length=count
  if(dt<=0)return c.line
  const x0=c.x,z0=c.z,steps=Math.ceil(dt*60-.01)||1
  c.vx=(x-x0)/dt;c.vz=(z-z0)/dt
  for(let i=1;i<=steps;i++){
    c.x=x0+(x-x0)*i/steps;c.z=z0+(z-z0)*i/steps
    if(Math.hypot(c.x-c.path[0][0],c.z-c.path[0][1])>crumb)c.path.unshift([c.x,c.z])
    step(c,loads,dt/steps)
  }
  if(c.path.length>400)c.path.length=300
  return c.line
}
// Whether anyone is still on the way, so the yard keeps drawing.
export const marching=()=>[...columns.values()].some(c=>c.line.some(a=>!a.resting))
export function forget(){held.clear();columns.clear()}
