// Your new ants stand in a row, big, above the instruction. Pick one up, carry it over the yard and drop it on a spot.
import * as T from 'three'
import { cap, ids, spotName, spots, hills } from '../sim/board.ts'
import { kinds } from '../sim/content.ts'
import { active, type Action, type World } from '../sim/world.ts'
import { ant } from './ant.ts'
import { camera, renderer, software } from './arena.ts'
import { Batch, sceneBase, speciesOf } from './art.ts'
import { look } from './light.ts'
import { ease, reduced } from './motion.ts'
import { draft, lift, open, orders, planned, put, room, waiting, type Plan, type Recruit } from './placing.ts'
import { lights } from './territory.ts'
import { nearby, seen, smooth } from './grip.ts'
import { between, grow, tucked } from './zoom.ts'

// ---- The plan: who goes where, until it's sent ----
let plan:Plan|null=null,world:World,key='',sent=0,frozen:Record<string,number>={}
export function deal(s:World,now:number){
  world=s
  const next=s.turn+JSON.stringify(s.grants)
  // A room answers one order at a time. Keep showing the finished plan until it has them all.
  if(plan&&(sent?performance.now()-sent<2500&&key.startsWith(s.turn+'['):key===next))return
  fold();clock=now
  plan=draft(s);key=next
  plan.ants.forEach((a,i)=>figures.set(a,arrive(s,a,i)))
}
export function fold(){
  for(const f of figures.values())if(f.landed)ghosts.push(f)
  figures.clear();plan=null;sent=0;setDown();note=undefined
}
// Ants you can still place, and ants with nowhere to go because every spot they could use is full.
export const left=()=>plan&&!sent&&open(world,plan).length?waiting(plan).length:0
export const spare=()=>plan&&!sent&&!left()?waiting(plan).length:0
export const choices=()=>plan&&!sent?hand.ant?room(world,plan,hand.ant):open(world,plan):[]
export const placed=()=>plan?.down.length??0
export const latest=()=>plan?.down.at(-1)?.to??''
// Ants that have landed join the others in the yard and aren't drawn up here any more.
const joined=(f?:Figure)=>!!f?.landed&&(between(40,20)===1||clock-f.landed>.7)
export const settled=(id:string)=>plan&&!sent?plan.down.filter(a=>a.to===id&&joined(figures.get(a))).length:0
export const future=()=>planned(world,plan!)
// Numbers tick up when an ant lands, not when it's let go.
export function count(s:World,id:string){
  return frozen[id]&&sent?frozen[id]:s.posts[id].troops.length+(plan&&!sent?plan.down.filter(a=>a.to===id&&(!drawn||figures.get(a)?.landed)).length:0)
}
export const gifts=()=>plan&&!sent?world.grants.flatMap((g,i)=>g.kind<0?[{grant:i,hill:g.hill,kind:plan!.kinds[i],ants:g.count,resources:g.resources}]:[]):[]
export function choose(grant:number,kind:number){if(plan){plan.kinds[grant]=kind;wakeUntil=clock+.1}}
export function drop(to:string){return !!plan&&!sent&&!!put(world,plan,to)}
export function takeBack(){return !!plan&&!sent&&!!lift(plan)}
export function send(id:string,order:(id:string,a:Action)=>void){
  if(!plan||sent)return
  setDown()
  frozen=Object.fromEntries(plan.down.map(a=>[a.to,world.posts[a.to].troops.length+plan!.down.filter(b=>b.to===a.to).length]))
  const list=orders(world,plan)
  sent=performance.now()
  for(const a of list)order(id,a)
}

// ---- Your hand ----
// aim is the spot the ant would land on. over is whatever spot is under it, allowed or not.
export const hand={ant:null as Recruit|null,x:0,y:0,aim:'',over:'',from:'',carry:false,at:0,since:0,startX:0,startY:0,moved:false}
let armed:{ant:Recruit;x:number;y:number}|null=null
let note:{text:string;spot:string;until:number}|undefined
const corner=new T.Vector3()
// Where a spot is on screen, and how many pixels one step on the ground takes there.
function pixel(id:string){
  const {x,y,z}=spots[id]
  const at=(dx:number)=>{corner.set(x+dx,y+.13,z).project(camera);return [(1+corner.x)*innerWidth/2,(1-corner.y)*innerHeight/2]}
  const [px,py]=at(0)
  return {x:px,y:py,step:at(1)[0]-px}
}
function nearest(list:string[],x:number,y:number){
  if(x<0||x>=innerWidth||y<0||y>=innerHeight)return ''
  let best='',least=Infinity
  for(const id of list){
    const p=pixel(id),d=Math.hypot(p.x-x,p.y-y)
    if(d<least&&d<Math.max(30,Math.min(p.step*2,40+p.step))){best=id;least=d}
  }
  return best
}
function move(x:number,y:number){
  hand.x=x;hand.y=y
  if(Math.hypot(x-hand.startX,y-hand.startY)>7)hand.moved=true
  if(!hand.ant||!plan)return
  // A full or enemy post must never redirect a drop to its closest legal neighbor.
  const over=nearest(ids,x,y)
  hand.aim=over&&room(world,plan,hand.ant).includes(over)?over:''
  if(over!==hand.over){hand.over=over;hand.since=performance.now()}
}
function pickUp(a:Recruit,x:number,y:number){
  note=undefined
  hand.from=a.to
  lift(plan!,a)
  const f=figures.get(a)
  if(f)f.landed=0
  Object.assign(hand,{ant:a,carry:false,at:performance.now(),startX:x,startY:y,moved:false})
  move(x,y)
}
function setDown(to=''){
  if(hand.ant&&to)put(world,plan!,to,hand.ant)
  hand.ant=armed=null;hand.aim=hand.over='';hand.carry=false
}
// Up close, only pulling on an ant itself picks it up. Anywhere else on the spot slides the ground.
const onAnt=(a:Recruit,x:number,y:number)=>{
  const {step}=pixel(a.to)
  return step<60?!!nearest([a.to],x,y):nearby.some(n=>{
    const v=seen(n)
    return n.spot===a.to&&v.deep>0&&Math.hypot((1+v.x)*innerWidth/2-x,(1-v.y)*innerHeight/2-y)<Math.max(14,n.r*step*1.2)
  })
}
// Has a press just taken hold of an ant?
export const holding=()=>!!hand.ant||!!armed
// Ants still running over from the hill can't be picked up, or they'd get in the way of the spots they pass.
const inRow=(x:number,y:number)=>[...figures].find(([a,f])=>!a.to&&Math.abs(f.y-base)<size*.6&&Math.abs(f.x-x)<gap/2&&Math.abs(f.y-size*.32-y)<Math.max(size,36))?.[0]
export const reachable=(x:number,y:number)=>!!plan&&!sent&&drawn&&(!!inRow(x,y)||plan.down.some(a=>onAnt(a,x,y)))
export function press(x:number,y:number){
  if(!plan||sent||!drawn)return false
  if(hand.ant){move(x,y);release();return true}
  const a=inRow(x,y)
  if(a){pickUp(a,x,y);return true}
  // An ant that's already down only comes up once you pull. A plain click there sends another.
  const at=nearest(ids,x,y),last=plan.down.findLast(b=>b.to===at&&onAnt(b,x,y))
  armed=last?{ant:last,x,y}:null
  return false
}
export function drag(x:number,y:number){
  if(armed&&Math.hypot(x-armed.x,y-armed.y)>7){const {ant:a}=armed;armed=null;pickUp(a,x,y);hand.moved=true}
  else move(x,y)
}
export function release(x=hand.x,y=hand.y){
  // A fast flick can reach pointerup before the first move or animation frame.
  if(armed)drag(x,y)
  armed=null
  if(!hand.ant)return false
  move(x,y)
  // A click picks an ant up too, and the next click puts it down.
  if(!hand.carry&&!hand.moved&&performance.now()-hand.at<400){hand.carry=true;return true}
  const f=figures.get(hand.ant)
  if(f&&hand.moved){
    // Start the landing (or the run back) where the player actually let go.
    Object.assign(f,{goal:'hand',x,y,k:size,up:size})
  }
  if(!hand.aim&&hand.over)note={text:refusal(),spot:hand.over,until:0}
  setDown(hand.aim)
  return true
}
// Put back whatever is in hand, where it came from.
export function cancel(){
  armed=null
  if(!hand.ant)return false
  setDown(hand.from)
  return true
}
function refusal(){
  const id=hand.over,post=world.posts[id]
  if(!hand.ant||!id)return ''
  if(post.owner!==world.active)return post.owner?'A rival holds that spot. You can attack it in the next step.':'Wild ants hold that spot. You can attack it in the next step.'
  const hill=world.grants[hand.ant.grant].hill
  if(hill&&hill!==spots[id].hill)return hills[hill].name+' made this ant, so it starts on '+hills[hill].name+'.'
  return spotName(id)+' is full. '+cap+' ants fit on a spot.'
}
export function remark(){
  // Say why not once you stop over a spot, not for every one you pass.
  if(hand.ant&&hand.over&&!hand.aim&&performance.now()-hand.since>250)return refusal()
  // Start the timer on the first frame that shows the reason. Keep it while the player points there.
  if(!note)return ''
  note.until ||= performance.now()+2600
  if(performance.now()>=note.until&&!document.querySelector('[data-cmd="spot-'+note.spot+'"]:hover'))note=undefined
  return note?.text??''
}

// ---- Drawing ----
const {scene,sun}=sceneBase()
sun.position.set(45,48,26);sun.castShadow=false
look(scene,0)
scene.background=null;scene.fog=null
// This lens looks down on the row at an angle and one step is 100 pixels, so an ant can stand anywhere on the screen.
const lens=new T.OrthographicCamera(),slant=.86,far=40,px=.01
const batch=new Batch(scene,64)
// Soft dots: shadows lie flat, dust faces you.
const dots=new T.InstancedMesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,
  vertexShader:`attribute vec4 tint;varying vec4 c;varying vec2 p;
    void main(){c=tint;p=position.xy;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec4 c;varying vec2 p;
    void main(){float a=max(0.,1.-dot(p,p));gl_FragColor=vec4(c.rgb,c.a*a*a);
    #include <colorspace_fragment>
    }`}),260)
const tints=new T.InstancedBufferAttribute(new Float32Array(260*4),4)
dots.geometry.setAttribute('tint',tints)
dots.frustumCulled=false
scene.add(dots)
// The ground darkens behind the words, and the ants stand in front of it.
const shade=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{dark:{value:0}},
  vertexShader:'varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,.9999,1.);}',
  fragmentShader:`varying vec2 p;uniform float dark;
    void main(){float x=(p.x-.5)*1.5,k=smoothstep(.4,0.,p.y)*exp(-x*x*1.4);gl_FragColor=vec4(.03,.015,.004,dark*(.66*k+.3*smoothstep(.2,0.,p.y)));}`}))
shade.frustumCulled=false;shade.renderOrder=-1
scene.add(shade)

interface Figure {
  x:number;y:number;k:number;up:number // ground point on screen, size, and height above it, in pixels
  from:{x:number;y:number;k:number;up:number};goal:string;since:number;time:number;arc:number
  slot:number;facing:number;lean:number;swing:number;hover:number;landed:number;who:string;gear:string
}
const figures=new Map<Recruit,Figure>(),ghosts:Figure[]=[]
const puffs:{x:number;y:number;dx:number;dy:number;r:number;at:number}[]=[]
export const landings:string[]=[]
let size=50,gap=110,base=0,tuck=0,drawn=false,last=0,step=0,dark=0,used=0,clock=0
const mix=(a:number,b:number,u:number)=>a+(b-a)*u
const matrix=new T.Matrix4(),part=new T.Matrix4(),flat=new T.Quaternion().setFromEuler(new T.Euler(-Math.PI/2,0,0)),spot=new T.Vector3(),scale=new T.Vector3()
const upright=new T.Quaternion(),heading=new T.Quaternion(),sky=new T.Vector3(0,1,0)
// New ants come out of the hill that made them.
function arrive(s:World,a:Recruit,i:number):Figure{
  const hill=s.grants[a.grant].hill||active(s).home
  const p=pixel(ids.find(id=>spots[id].hill===hill&&spots[id].level==='crown')!)
  const at={x:p.x,y:p.y,k:p.step*.7,up:0}
  return {...at,from:at,goal:'',since:clock+.06*i,time:.8,arc:0,slot:NaN,facing:.9,lean:0,swing:0,hover:0,landed:0,who:s.active,gear:''}
}
const depth=(y:number,up:number)=>px*(up*Math.cos(slant)+y-innerHeight/2)/Math.sin(slant)
// Lying flat and pointing along an ant, or facing you.
function dot(x:number,y:number,up:number,w:number,h:number,tint:number[],along?:number){
  if(used>=dots.instanceMatrix.count)return
  matrix.compose(spot.set(px*(x-innerWidth/2),px*up,depth(y,0)),along===undefined?upright:heading.setFromAxisAngle(sky,along).multiply(flat),scale.set(px*w,px*h,1))
  dots.setMatrixAt(used,matrix)
  tints.set(tint,4*used++)
}
function puff(x:number,y:number,step:number,now:number){
  for(let i=0;i<12;i++){
    const a=i*2.4,d=step*(1.5+.7*Math.sin(i*5))
    puffs.push({x,y,dx:Math.cos(a)*d,dy:Math.sin(a)*d*.72,r:step*(.62+.2*Math.sin(i*3)),at:now})
  }
}
function aimAt(f:Figure,goal:string,now:number,time:number,arc=0){
  if(f.goal===goal)return
  if(f.goal||goal!=='row'){f.since=now;f.time=time}
  f.goal=goal;f.arc=arc
  f.from={x:f.x,y:f.y,k:f.k,up:f.up}
}
function advance(f:Figure,to:{x:number;y:number;k:number;up:number},now:number,dt:number){
  const u=reduced()?1:Math.max(0,Math.min(1,(now-f.since)/f.time)),e=ease(u),{x,y}=f
  f.x=mix(f.from.x,to.x,e);f.y=mix(f.from.y,to.y,e);f.k=mix(f.from.k,to.k,e)
  f.up=mix(f.from.up,to.up,f.goal==='hand'?e:u*u)+f.arc*Math.sin(Math.PI*u)
  const dx=f.x-x,dy=f.y-y,go=Math.hypot(dx,dy)
  return {done:u===1,running:go>40*dt&&f.goal!=='hand'?Math.atan2(dx,dy/Math.sin(slant)):null,speed:dx/Math.max(dt,.001)}
}
function turn(f:Figure,to:number,dt:number){
  const off=Math.atan2(Math.sin(to-f.facing),Math.cos(to-f.facing))
  f.facing+=off*(1-Math.exp(-14*dt))
}
function figure(f:Figure,now:number){
  const held=f.up>f.k*.3,t=now-f.landed,join=f.landed?1-smooth((t-.4)/.3):1,e=f.landed&&t<.6?Math.exp(-9*t)*Math.cos(20*t):0
  const pivot=f.up>0?.6*px*f.k:0
  matrix.makeTranslation(px*(f.x-innerWidth/2),px*f.up+pivot,depth(f.y,0))
    .multiply(part.makeRotationZ(f.lean)).multiply(part.makeTranslation(0,-pivot,0)).multiply(part.makeScale(1+.2*e,1-.36*e,1+.2*e)).multiply(part.makeScale(join,join,join))
  batch.transform=matrix.clone()
  ant(batch,speciesOf(f.who),0,0,0,f.facing,px*f.k*(1+(f.goal==='row'?.1*f.hover:0)),0,f.gear,false,held?now*.6:now,0,0,held?()=>-1e6:undefined)
  batch.transform=null
  const h=f.up/Math.max(1,f.k),soft=1/(1+.55*h)
  dot(f.x+f.k*(.1*Math.sin(f.facing)-.08-.2*h),f.y+f.k*.08*Math.cos(f.facing),1,join*f.k*(.92+.2*h),join*f.k*(1.45+.2*h),[.03,.014,.003,.8*soft],f.facing)
}
// Is anything here still moving? The yard has to be drawn again underneath it.
let wakeUntil=0
export const busy=()=>!!hand.ant||dark<1||puffs.length>0||ghosts.length>0||clock<wakeUntil||
  [...figures.values()].some(f=>clock<f.since+f.time+.7)
export function hideRow(){drawn=false;dark=0;ghosts.length=puffs.length=0}
// Works out where every ant is. Runs before the yard is drawn, so the glow and the ants agree.
export function moveRow(now:number){
  const dt=Math.min(.05,Math.max(0,now-last)),wake=!drawn
  last=clock=now;step=dt;drawn=true
  dark=software?1:Math.min(1,dark+dt/.4)
  // On a short screen the row would lie across the hills at full size.
  size=Math.max(innerHeight<500?27:38,Math.min(innerWidth*.036,innerHeight*.062))
  // Right up close they slip away below the screen and leave the picture to the ants in the yard.
  tuck=mix(tuck,Number(tucked()&&!hand.ant),1-Math.exp(-9*dt))
  const cue=document.querySelector<HTMLElement>('.cue'),goal=(cue?cue.getBoundingClientRect().top:innerHeight*.85)-size*.92+tuck*innerHeight*.45
  if(wake||Math.abs(base-goal)>.1)wakeUntil=now+.1
  base=wake||!figures.size?goal:mix(base,goal,1-Math.exp(-14*dt))
  if(!plan)return
  if(hand.ant)move(hand.x,hand.y) // The board can move under a still pointer on resize.
  const row=waiting(plan).filter(a=>a!==hand.ant)
  gap=Math.min(size*2.25,innerWidth*.62/Math.max(1,row.length))
  for(const [a,f] of figures){
    f.gear=kinds[plan.kinds[a.grant]].gear
    const i=row.indexOf(a)
    if(a===hand.ant){
      aimAt(f,'hand',now,.12)
      const {speed}=advance(f,{x:hand.x,y:hand.y,k:size*(hand.aim?.86:1.15),up:size*1.05},now,dt)
      const want=Math.max(-.7,Math.min(.7,-speed*.0008))+.05*Math.sin(now*2.6)
      f.hover=0
      f.swing+=((want-f.lean)*170-f.swing*13)*dt;f.lean+=f.swing*dt
      turn(f,.9,dt)
    }else if(i>=0){
      const slot=innerWidth/2+(i-(row.length-1)/2)*gap
      f.slot=wake||Number.isNaN(f.slot)?slot:mix(f.slot,slot,1-Math.exp(-11*dt))
      f.landed=0
      if(wake&&f.goal)f.since=-9
      aimAt(f,'row',now,.5)
      const {running}=advance(f,{x:f.slot,y:base,k:size,up:0},now,dt)
      turn(f,running??.9,dt)
      f.lean*=Math.exp(-14*dt)
      if(f.hover>1)f.hover=0
      f.hover=mix(f.hover,Number(over===a&&!hand.ant),1-Math.exp(-18*dt))
    }else if(a.to){
      const p=pixel(a.to),here=plan.down.filter(b=>b.to===a.to),n=here.length
      const at=Math.PI/2+(here.indexOf(a)-(n-1)/2)*Math.min(.95,5.4/n)
      aimAt(f,'spot '+a.to,wake?-9:now,f.goal==='hand'?.17:.42,f.goal==='hand'||wake?0:size*1.5)
      const near=between(40,20),out=mix(1.25,.91,near)
      const {done,running}=advance(f,{x:p.x+Math.cos(at)*p.step*out,y:p.y+Math.sin(at)*p.step*mix(1.1,.7,near),k:p.step*mix(.22*grow(.62,2.6),.2,near),up:0},now,dt)
      turn(f,running??Math.atan2(Math.cos(at),Math.sin(at)),dt)
      f.lean*=Math.exp(-14*dt);f.hover=0
      if(wake)f.landed=1
      else if(done&&!f.landed){f.landed=now;puff(f.x,f.y,p.step,now);landings.push(a.to)}
    }
  }
}
let over:Recruit|undefined
export function hover(x:number,y:number){
  const next=plan&&!sent&&drawn&&!hand.ant?inRow(x,y):undefined
  if(next!==over)wakeUntil=clock+.45
  over=next
}
// The same screen-space stage carries the troops pulled off a spot.
// Keep their feet above the pointer so the drop target and forecast stay readable.
interface GroupInHand {x:number;y:number;owner:string;troops:number[]}
function carryGroup({x,y,owner,troops}:GroupInHand,now:number){
  const k=size*.29,columns=Math.min(4,troops.length)
  for(const [i,kind] of troops.entries()){
    const col=i%columns,row=Math.floor(i/columns)
    const width=Math.min(columns,troops.length-row*columns)
    const dx=(col-(width-1)/2)*k*1.9,dy=(row*1.75+2.8)*k
    const up=size*.38+Math.sin(now*4+i)*2
    const z=depth(y-dy,up)
    ant(batch,speciesOf(owner),px*(x+dx-innerWidth/2),px*up,z,.9,px*k,0,kinds[kind].gear,false,now*.6,0,0,()=>-1e6)
    dot(x+dx,y-dy+up*Math.cos(slant),0,k*.9,k*1.3,[.03,.014,.003,.45],.9)
  }
}
// Only called during startup, before the first visible scene.
export function warmRow(){
  for(let i=0;i<4;i++)ant(batch,speciesOf(String(i)),0,-60,0,0,.45,0,kinds[i].gear,false,1)
  batch.flush()
  renderer.render(scene,lens)
  batch.clear()
}
export function drawRow(now:number,carried?:GroupInHand|null){
  const w=px*innerWidth,h=px*innerHeight
  lens.left=-w/2;lens.right=w/2;lens.top=h/2;lens.bottom=-h/2;lens.near=.1;lens.far=far*2
  lens.position.set(0,Math.sin(slant)*far,Math.cos(slant)*far);lens.lookAt(0,0,0);lens.updateProjectionMatrix()
  upright.copy(lens.quaternion)
  batch.clear();used=0
  for(const f of figures.values())if(!joined(f))figure(f,now)
  if(carried)carryGroup(carried,now)
  for(let i=ghosts.length;i--;){
    const f=ghosts[i]
    f.k*=Math.exp(-9*step)
    if(f.k<2)ghosts.splice(i,1);else figure(f,now)
  }
  for(let i=puffs.length;i--;){
    const p=puffs[i],u=(now-p.at)/.55
    if(u>=1){puffs.splice(i,1);continue}
    const e=1-(1-u)**3,r=p.r*(.6+1.5*e)
    dot(p.x+p.dx*e,p.y+p.dy*e-r*.5*e,3,r,r,[.9,.78,.6,.85*(1-u)])
  }
  dots.count=used;dots.instanceMatrix.needsUpdate=tints.needsUpdate=true
  shade.material.uniforms.dark.value=ease(dark)*(1-tuck)
  batch.flush()
  renderer.autoClear=false
  renderer.clearDepth()
  renderer.render(scene,lens)
  renderer.autoClear=true
}
export function pointAt(aim:string,on:string[],pulling=false){
  lights.aim=hand.ant?hand.aim:aim
  lights.on=on
  lights.carrying=!!hand.ant||pulling
}
