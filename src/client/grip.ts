// What both cameras share: holding on to the ground with a pointer, and keeping the lens out of things.
// The view always points the same way. It slides, zooms and tips over only when you do it.
import { ground, props, scale } from '../sim/walk.ts'

export interface Point { x:number; y:number; z:number }
export const clamp=(v:number,low:number,high:number)=>Math.min(high,Math.max(low,v))
export const mix=(a:number,b:number,u:number)=>a+(b-a)*u
export const smooth=(u:number)=>{u=clamp(u,0,1);return u*u*(3-2*u)}
export const height=(x:number,z:number)=>ground(x*scale,z*scale)/scale
// Where the lens is and how far down it looks. at is what it's looking at, reach how far away that is,
// and shade how much ground around it needs sharp shadows. wide is reach too, but it glides between two views.
// half is the lens's angle, as a slope.
export const sight={x:0,y:0,z:0,look:1,half:.4,aspect:1.6,near:.1,reach:60,wide:60,shade:36,at:{x:0,y:0,z:0},overhead:false,moving:false}
// Ants near you right now and the spot each stands on, so you can point at one and not at the ground behind it.
export const nearby:(Point&{r:number;way:number;spot:string})[]=[]
// The ground, and every solid thing with a soft shoulder, so the lens rides up over an edge.
export function top(x:number,z:number,soft:number){
  let y=height(x,z)
  for(const p of props){
    const r=Math.hypot(x-p.x,z-p.z)-p.r
    if(r<soft)y=Math.max(y,p.h*smooth(1-r/soft))
  }
  return y
}
// A spring that never overshoots. It starts gently, where plain easing starts with a jerk.
export function spring(s:{at:number;speed:number},to:number,rate:number,dt:number){
  const off=s.at-to,push=(s.speed+rate*off)*dt,fade=Math.exp(-rate*dt)
  s.at=to+(off+push)*fade;s.speed=(s.speed-rate*push)*fade
}

// ---- Where things are on screen, from -1 to 1 each way ----
// Near the horizon the ground is too far away to hold on to, so aim a little lower.
export const horizon=(look:number)=>Math.tan(look-.12)/sight.half
export function ray(sx:number,sy:number,look:number){
  const y=Math.min(sy,horizon(look))*sight.half
  return {x:sx*sight.half*sight.aspect,y:y*Math.cos(look)-Math.sin(look),z:-Math.cos(look)-y*Math.sin(look)}
}
export function seen(p:Point,from=sight){
  const dy=p.y-from.y,dz=p.z-from.z,deep=-dy*Math.sin(from.look)-dz*Math.cos(from.look)
  return {x:(p.x-from.x)/(deep*from.half*from.aspect),y:(dy*Math.cos(from.look)-dz*Math.sin(from.look))/(deep*from.half),deep}
}
// What's under a point on the screen: an ant, something solid, or the ground.
export function under(sx:number,sy:number):Point{
  const r=ray(sx,sy,sight.look),long=Math.hypot(r.x,r.y,r.z)
  let best=Infinity
  for(const a of nearby){
    const x=a.x-sight.x,y=a.y-sight.y,z=a.z-sight.z,s=(x*r.x+y*r.y+z*r.z)/long**2
    if(s>0&&s<best&&Math.hypot(x-r.x*s,y-r.y*s,z-r.z*s)<a.r)best=s
  }
  if(best===Infinity){
    let s=0,step=sight.reach/160
    const inside=(s:number)=>sight.y+r.y*s<top(sight.x+r.x*s,sight.z+r.z*s,.001)
    while(s<sight.reach*9&&!inside(s)){s+=step;step*=1.012}
    let low=s-step
    for(let i=0;i<14;i++){const m=(low+s)/2;if(inside(m))s=m;else low=m}
    best=s
  }
  return {x:clamp(sight.x+r.x*best,-28.4,28.4),y:sight.y+r.y*best,z:clamp(sight.z+r.z*best,-21.4,21.4)}
}

// ---- Holding on ----
// The point being held, and where on screen it has to stay. Let go while moving and it slides on a little.
type Hold=Point&{sx:number;sy:number;vx:number;vy:number;kind:'zoom'|'drag'|'loose'}
let hold:Hold|null=null
export const holding=()=>hold
export const drop=()=>{hold=null}
export const grab=(sx:number,sy:number,kind:'zoom'|'drag'='drag')=>{hold={...under(sx,sy),sx,sy,vx:0,vy:0,kind}}
export function pull(sx:number,sy:number,dt:number){
  if(!hold||hold.kind==='loose')return
  const u=1-Math.exp(-dt/.04)
  hold.vx=mix(hold.vx,(sx-hold.sx)/Math.max(dt,.004),u);hold.vy=mix(hold.vy,(sy-hold.sy)/Math.max(dt,.004),u)
  hold.sx=sx;hold.sy=sy
}
export function letGo(){if(hold?.kind==='drag')hold.kind='loose'}
export function coast(dt:number){
  if(hold?.kind!=='loose')return
  hold.sx+=hold.vx*dt;hold.sy+=hold.vy*dt
  const slow=Math.exp(-6*dt);hold.vx*=slow;hold.vy*=slow
  if(Math.hypot(hold.vx,hold.vy)<.004)hold=null
}
// How far a lens has to slide so the held point is back where it belongs on screen.
export function carry(from:Point,look:number,reach:number){
  if(!hold)return {x:0,z:0}
  const r=ray(hold.sx,hold.sy,look),s=Math.max(.2*reach,(hold.y-from.y)/r.y)
  return {x:hold.x-from.x-s*r.x,z:hold.z-from.z-s*r.z}
}

// ---- Mouse, trackpad and touch ----
interface Uses {
  zoom:((by:number,sx:number,sy:number,pinch:boolean)=>void)|null // null when this isn't the time to move the view
  slide:(e:PointerEvent)=>boolean // may this press drag the ground?
  tap:(at:Point)=>void            // a plain click on the ground
}
export function listen(uses:()=>Uses|null){
  const at=(e:{clientX:number;clientY:number})=>[2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight] as const
  const zoom=(e:{clientX:number;clientY:number},by:number,pinch=false)=>uses()?.zoom?.(by,...at(e),pinch)
  const fingers=new Map<number,PointerEvent>()
  let from:PointerEvent|null=null,moved=false,since=0,wide=0,swallow=false,size=1
  addEventListener('wheel',e=>{
    if(!uses())return
    e.preventDefault()
    // A mouse wheel moves in notches, a trackpad in pixels, and a pinch arrives as a wheel with Ctrl held.
    const by=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?400:1)*(e.ctrlKey?.011:.0026)
    zoom(e,-clamp(by,-.6,.6))
  },{passive:false})
  // Safari reports a trackpad pinch its own way.
  addEventListener('gesturestart',e=>{if(uses()){e.preventDefault();size=1}},{passive:false})
  addEventListener('gesturechange',e=>{
    if(!uses())return
    const g=e as unknown as {scale:number;clientX:number;clientY:number}
    e.preventDefault();zoom(g,Math.log(g.scale/size));size=g.scale
  },{passive:false})
  const spread=()=>{
    const [a,b]=[...fingers.values()]
    return {clientX:(a.clientX+b.clientX)/2,clientY:(a.clientY+b.clientY)/2,wide:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  }
  addEventListener('pointerdown',e=>{
    if(e.isPrimary){fingers.clear();swallow=false}
    const now=uses()
    if(!now||e.button)return
    if(e.pointerType==='touch')fingers.set(e.pointerId,e)
    if(fingers.size===2){letGo();from=null;swallow=true;wide=spread().wide;return}
    if(now.slide(e)){from=e;moved=false}
  })
  addEventListener('pointermove',e=>{
    if(!uses()){from=null;return}
    if(fingers.has(e.pointerId))fingers.set(e.pointerId,e)
    if(fingers.size===2){
      const s=spread()
      if(wide)zoom(s,Math.log(s.wide/wide),true)
      wide=s.wide;return
    }
    if(!from||e.pointerId!==from.pointerId)return
    if(!moved){
      if(Math.hypot(e.clientX-from.clientX,e.clientY-from.clientY)<6)return
      moved=true;since=from.timeStamp;grab(...at(from));document.body.dataset.pan='on'
    }
    pull(...at(e),(e.timeStamp-since)/1000);since=e.timeStamp
  })
  const end=()=>{from=null;delete document.body.dataset.pan}
  const up=(e:PointerEvent)=>{
    fingers.delete(e.pointerId)
    if(!from||e.pointerId!==from.pointerId)return
    if(moved){
      swallow=true
      // Holding still before letting go stops the slide.
      if(e.timeStamp-since>90)pull(...at(e),1)
      letGo()
    }else if(e.type==='pointerup'&&(e.target as Element).matches('canvas,html,body'))uses()?.tap(under(...at(e)))
    end()
  }
  addEventListener('pointerup',up);addEventListener('pointercancel',up)
  addEventListener('blur',()=>{letGo();fingers.clear();end()})
  // The click at the end of a drag isn't a click on whatever is there.
  addEventListener('click',e=>{if(swallow){swallow=false;e.stopPropagation();e.preventDefault()}},true)
}
