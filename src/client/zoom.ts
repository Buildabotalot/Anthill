// The bird's-eye camera. One smooth move goes from the whole yard down to a single ant. It tips over as you zoom in,
// keeps what you point at under the pointer, and stays out of the ground and everything solid. Only you move it.
import type { PerspectiveCamera } from 'three'
import { hills, spots } from '../sim/board.ts'
import { carry, clamp, coast, drop, grab, height, holding, horizon, mix, pull, seen, sight, smooth, spring, top, type Point } from './grip.ts'

export const lens=42
const half=Math.tan(lens*Math.PI/360),closest=.42
const reduced=()=>!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
// The lens sits this far from its focus when the whole yard is in view. A narrow window needs to be further away.
const farthest=(aspect:number)=>1.0574*Math.max(62,98/aspect)
const deepest=(aspect:number)=>Math.log(farthest(aspect)/closest)
// How steeply the lens looks at its focus, and how much further down it points, which leaves room for the words below.
const slant=(u:number)=>mix(1,.2,u),nod=(u:number)=>mix(.0968,.01,u)

// x, y and z are the focus. k is how far in you are: each 1 brings the lens 2.7 times closer.
export const bird={x:0,y:1,z:0,k:0,distance:farthest(1.6)}
// extra is how much steeper the lens has to look than it wants to, to see over something.
const amount={at:0,speed:0},extra={at:0,speed:0},pose={x:0,y:0,z:0,look:0}
// level is how high the focus wants to be. Far out it's held at 1, so hills don't lift the view as they go by.
let goal=0,push=0,then=0,aspect=1.6,last='',level=1,ask=0,pick=''
type Place=Point&{k:number}
// run is how fast the view was already moving. A new flight starts at that speed and lets it fade, or it would stop dead.
let flight:{from:Place;to:Place;run:Place;at:number;long:number}|null=null
const speed:Place={x:0,y:0,z:0,k:0}
// How close the view is, from 0 at the far distance to 1 at the near one.
export const between=(far:number,near:number)=>smooth(Math.log(far/sight.reach)/Math.log(far/near))
export const isHome=()=>goal<.12
// Far out, ants are drawn much bigger than life. far is 1 with the whole yard in view, and shrinks as you zoom in.
export const far=()=>sight.wide/farthest(sight.aspect)
// How far along the way from true size, 0, to a clear figure on the board, 1.
export const away=()=>smooth(Math.log(sight.wide/16)/Math.log(50/16))
// How much bigger to draw something this long, so from far out it looks as long as size.
export const grow=(long:number,size:number)=>Math.max(1,size*far()/long)
// Pixels that one step on the ground takes.
export const pixels=()=>innerHeight/(2*sight.half*sight.wide)
// Right up close the words and your new ants make room, until you zoom out or do something for your turn.
let looking=false
export const attend=()=>{looking=false}
export const tucked=()=>looking&&bird.distance<6

// The lowest slant that keeps the line to the focus above the hills and the lens out of everything. On the way somewhere
// only the lens matters, because nobody needs to see each point it passes over.
function clear(at:Point,d:number,from:number,gap:number,passing=false){
  const start=Math.max(at.y,height(at.x,at.z))
  const blocked=(a:number)=>{
    const y=at.y+d*Math.sin(a),away=d*Math.cos(a)
    if(y<top(at.x,at.z+away,.2+gap)+gap)return true
    if(!passing)for(let i=1;i<24;i++)if(start+(y-start)*i/24<height(at.x,at.z+away*i/24)+gap*i/24)return true
    return false
  }
  if(!blocked(from))return from
  let low=from,high=from
  do{low=high;high+=.05}while(high<1.5&&blocked(high))
  for(let i=0;i<8;i++){const a=(low+high)/2;if(blocked(a))low=a;else high=a}
  return Math.min(1.5,high)
}

// ---- What you can ask for ----
export function zoomAt(by:number,sx:number,sy:number,pinch=false){
  const held=holding()
  // Two fingers carry the ground along with them.
  if(pinch&&held?.kind==='zoom')pull(sx,sy,1)
  else if(held?.kind!=='zoom'||Math.hypot(held.sx-sx,held.sy-sy)>.01)grab(sx,sy,'zoom')
  flight=null
  looking=by>0
  goal=clamp(goal+by,0,deepest(aspect))
}
// Hold a key or a trigger. It zooms in on the spot you've picked.
export function zoomKey(speed:number,spot:string){ask=speed;pick=spot;if(speed)looking=speed>0}
function flyTo(to:Point,d:number,now=reduced()){
  const k=clamp(Math.log(farthest(aspect)/d),0,deepest(aspect)),far=Math.hypot(to.x-bird.x,to.z-bird.z)/Math.min(d,bird.distance)
  // Close up the focus rests on the ground. Aim there from the start, or the view bumps up after it lands.
  if(farthest(aspect)*Math.exp(-k)<34)to={...to,y:Math.max(to.y,height(to.x,to.z)+.05*k/deepest(aspect))}
  drop();goal=k
  if(now)Object.assign(bird,to,{k}),amount.at=k,level=to.y,flight=null
  else flight={from:{x:bird.x,y:level,z:bird.z,k:bird.k},to:{...to,k},run:{...speed},at:then,long:clamp(.35+.24*Math.abs(k-bird.k)+.12*far,.35,1.3)}
}
export const flyHome=(now=reduced())=>flyTo({x:0,y:1,z:0},farthest(aspect),now)
export const flyToSpot=(id:string,d=2.6,now=reduced())=>{looking=true;flyTo(spots[id],d,now)}
export const flyToHill=(id:string)=>flyTo({x:hills[id].x,y:1.45,z:hills[id].z},20.5*Math.max(1,1.38/aspect))
// Slide over to a spot at the zoom you're at.
export const slideTo=(id:string)=>flyTo(spots[id],farthest(aspect)*Math.exp(-goal))
// The hill you're close to, if you're close to one.
export function hillInView(){
  if(bird.distance>30||goal<.5)return ''
  return Object.keys(hills).find(i=>Math.hypot(bird.x-hills[i].x,bird.z-hills[i].z)<8.2)??''
}

// ---- Spots off the screen ----
// Clear of the edges, and of the words along the bottom.
export const framed=(id:string)=>{const v=seen(spots[id]);return v.deep>0&&Math.abs(v.x)<.9&&v.y<.84&&v.y>-.5}
// Arrows along the edge of the screen, one for each direction with spots you can't see, pointing at the nearest.
export function edges(ids:string[]){
  const found=new Map<number,{id:string;turn:number;far:number}>()
  for(const id of ids)if(!framed(id)){
    const dx=spots[id].x-bird.x,dz=spots[id].z-bird.z,turn=Math.atan2(dz,dx),far=Math.hypot(dx,dz),way=Math.round(turn/(Math.PI/4))&7
    if(far<(found.get(way)?.far??Infinity))found.set(way,{id,turn,far})
  }
  return [...found.values()].map(({id,turn})=>{
    const x=Math.cos(turn),y=Math.sin(turn),r=Math.min(46/Math.abs(x),(y<0?21:26)/Math.abs(y))
    return {id,turn,left:50+x*r,top:42+y*r}
  })
}

// ---- Every frame ----
// The further out you are, the closer the focus stays to the middle of the yard, until it's back where it started.
const out=(k:number)=>smooth((Math.exp(-k)-.72)/.28)
const room=(k:number)=>Math.min(1,1.2*(1-Math.exp(-k)))
// Where a flight has got to.
function along({from,to,run,at,long}:NonNullable<typeof flight>,time:number):Place{
  const e=smooth((time-at)/long),k=mix(from.k,to.k,e)
  // Move over as fast as the picture grows, so the lens goes straight at one point.
  const pan=Math.abs(from.k-to.k)<.05?e:(1-Math.exp(from.k-k))/(1-Math.exp(from.k-to.k))
  const still=(1-Math.exp(-6*(time-at)))/6*(1-e)
  return {x:mix(from.x,to.x,pan)+run.x*still,y:mix(from.y,to.y,pan)+run.y*still,z:mix(from.z,to.z,pan)+run.z*still,k:k+run.k*still}
}
// How much steeper the lens will have to look a moment from now, so it can start to rise before it gets there.
function soon(time:number){
  if(!flight)return 0
  const need=(p:Place,passing:boolean,from=0)=>{
    const k=clamp(p.k,0,deepest(aspect)),d=farthest(aspect)*Math.exp(-k),u=k/deepest(aspect)
    return clear({x:p.x,y:mix(p.y,1,out(k)),z:p.z},d,slant(u)+from,(.02+.07*d)*2.2,passing)-slant(u)
  }
  let most=time-flight.at>flight.long*.3?need(flight.to,false):0
  for(const t of [.1,.2,.3,.4,.5])most=Math.max(most,need(along(flight,time+t),true,Math.max(extra.at,most)))
  return most
}
export function birdsEye(camera:PerspectiveCamera,time:number){
  if(time!==then||camera.aspect!==aspect)advance(camera.aspect,time)
  camera.position.set(pose.x,pose.y,pose.z)
  camera.rotation.set(-pose.look,0,0)
}
function advance(shape:number,time:number){
  const dt=then?clamp(time-then,0,.1):0,was=bird.k,old={x:bird.x,y:level,z:bird.z}
  then=time;aspect=sight.aspect=shape;sight.half=half
  const most=deepest(aspect)
  goal=clamp(goal,0,most)
  // How far in.
  push+=clamp(ask*1.7-push,-dt*9,dt*9)
  if(flight&&!ask){
    const p=along(flight,time)
    amount.at=p.k;amount.speed=0
    bird.x=p.x;bird.z=p.z;level=p.y
    if(time-flight.at>=flight.long)flight=null
  }else if(ask||Math.abs(push)>.01){
    flight=null;drop()
    goal=amount.at=clamp(amount.at+push*dt,0,most);amount.speed=0
  }else spring(amount,goal,17,dt)
  bird.k=clamp(amount.at,0,most)
  const d=bird.distance=farthest(aspect)*Math.exp(-bird.k),u=bird.k/most,shrink=Math.exp(was-bird.k),gap=.02+.07*d
  if(push>.01&&spots[pick]){
    const s=spots[pick],near=1-Math.min(shrink**1.6,Math.exp(-1.5*u*dt))
    bird.x+=(s.x-bird.x)*near;bird.z+=(s.z-bird.z)*near;level+=(s.y-level)*near
  }
  // While you zoom in on something high up, the focus climbs to it. When you slide over the ground it rides along.
  const held=holding(),close=between(34,9),land=height(bird.x,bird.z)+.05*u
  if(held?.kind==='zoom'){
    if(shrink<1)level=held.y+(level-held.y)*shrink**1.5
    else level+=(mix(1,land,close)-level)*(1-1/shrink)
  }else if(held&&held.y<height(held.x,held.z)+.1)level+=(mix(1,land,close)-level)*(1-Math.exp(-8*dt))
  level=Math.max(level,mix(level,land,close))
  bird.y=mix(level,1,out(bird.k))
  // Which way it leans depends on how far in you are. It looks down more steeply to see over something, and goes back
  // only as you zoom on. Anything under the pointer near the top of the screen has to stay below the horizon.
  extra.at*=Math.exp(-2.5*Math.abs(bird.k-was))
  if(held?.kind==='zoom')extra.at=Math.max(extra.at,.14+Math.atan(held.sy*half)-nod(u)-slant(u))
  const want=Math.max(soon(time),clear(bird,d,slant(u)+extra.at,gap*2.2,!!flight)-slant(u))
  if(want>extra.at)spring(extra,want,12,dt)
  else extra.speed=0
  if(held?.kind==='drag')looking=true
  coast(dt)
  let a=slant(u)+extra.at
  for(let i=0;i<4;i++){
    if(holding()){
      const s=carry({x:bird.x,y:bird.y+d*Math.sin(a),z:bird.z+d*Math.cos(a)},a+nod(u),d)
      bird.x+=s.x;bird.z+=s.z
    }
    const r=room(bird.k)
    bird.x=clamp(bird.x,-28.4*r,28.4*r);bird.z=clamp(bird.z,-21.4*r,21.4*r)
    const need=clear(bird,d,a,gap,!!flight)
    if(need<=a+1e-4)break
    a=need
  }
  extra.at=a-slant(u)
  // Stop short of what you're zooming in on, so the lens never ends up inside an ant.
  const point=holding()
  if(point?.kind==='zoom'&&shrink<1&&Math.hypot(point.x-bird.x,point.y-bird.y-d*Math.sin(a),point.z-bird.z-d*Math.cos(a))<.4){goal=bird.k;amount.speed=0}
  if(dt)Object.assign(speed,{x:(bird.x-old.x)/dt,y:(level-old.y)/dt,z:(bird.z-old.z)/dt,k:(bird.k-was)/dt})
  const x=bird.x,z=bird.z+d*Math.cos(a)
  Object.assign(pose,{x,y:Math.max(bird.y+d*Math.sin(a),top(x,z,.2)+gap*.6),z,look:a+nod(u)})
  const shade=clamp(d*.8,4,36),key=[x,pose.y,z,a].map(v=>v.toFixed(4)).join()
  Object.assign(sight,pose,{near:clamp(d*.06,.012,.1),reach:d,shade,moving:key!==last,overhead:true})
  // Sharp shadows reach further ahead the lower the lens looks.
  const whole=Math.min(1,(36-shade)/12)
  Object.assign(sight.at,{x:x*whole,y:bird.y*whole,z:(bird.z-shade*.7*(1-a))*whole})
  last=key
}
// Start again from the whole yard, for a new game.
export function resetZoom(){
  Object.assign(bird,{x:0,y:1,z:0,k:0,distance:farthest(aspect)})
  level=1;amount.at=goal=push=ask=extra.at=0;amount.speed=extra.speed=0;Object.assign(speed,{x:0,y:0,z:0,k:0});flight=null;looking=false;drop()
}
