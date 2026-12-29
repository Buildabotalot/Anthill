// Yard scene, height-aware walkers and camera flights.
import { biscuit } from './crumb.ts'
import { horizon } from './horizon.ts'
import { ant3, followAnt, hopped, lens, view3 } from './follow.ts'
import { ease, progress } from './motion.ts'
import { mix, sight, top } from './grip.ts'
import { between, bird, birdsEye, lens as overhead } from './zoom.ts'
import { crowd, laid, stands, traveling } from './crowd.ts'
import { joinFields,mapLayer } from './mapLayer.ts'
import { warmRow } from './row.ts'
import { sharpen } from './sharp.ts'
import { clearPress, pressGrass, type Foot } from './press.ts'
import { gatherLoose, load, pushLoose, tidyLoose } from './loose.ts'
import { column, forget, heave, marching } from './column.ts'
import { contactShadows } from './contact.ts'
import { dust } from './dust.ts'
import { flags } from './flags.ts'
import { styleOf } from './lines.ts'
import { clearScuff, scuff } from './scuff.ts'
import { lineup,speciesOf } from './art.ts'
import { lights, territory } from './territory.ts'
import { rims } from './rim.ts'
import * as T from 'three'
import { bridges, landscape, trail } from './terrain.ts'
import { furnish, partGrass, warmUp } from './scenery.ts'
import { look, sunFollows } from './light.ts'
import { camera, renderer, software } from './arena.ts'
import { ant } from './ant.ts'
import { Batch, ball, box, color, meadow, pebble, sceneBase } from './art.ts'
import { kinds } from '../sim/content.ts'
import { crossings, ids, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'

const {scene,sun}=sceneBase()
scene.background=new T.Color('#ffe1aa')
export const yardScene=scene
sun.position.set(45,29,8)
look(scene,.05)
sunFollows(scene,sun)
partGrass(scene)
meadow(scene,true)
const troops=new Batch(scene,3000),mobile=new Batch(scene,2600)
troops.crowd=true
troops.order=mobile.order=2
const ring=new T.TorusGeometry(.85,.018,6,48)
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
function build(){
  landscape(scene)
  furnish(scene)
}
build()
joinFields(scene)
const drawLayers=mapLayer(scene,sun,renderer)
gatherLoose(scene,(x,z)=>bridges.some(([p,q])=>{
  const dx=q.x-p.x,dz=q.y-p.y,u=Math.min(1,Math.max(0,((x-p.x)*dx+(z-p.y)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-p.x-dx*u,z-p.y-dz*u)<.9
}))
scene.add(horizon())
const glideStart=new T.Vector3(),glideRotation=new T.Quaternion()
// How fast the camera was moving and turning in the last picture. A change of view carries on from there and lets it fade.
const drawn=new T.Vector3(),turned=new T.Quaternion(),glideRun=new T.Vector3(),glideTurn=new T.Vector3(),spun=new T.Quaternion()
const running=new T.Vector3(),turning=new T.Vector3()
let drawnAt=0
function pacing(time:number){
  const dt=time-drawnAt
  if(dt>0&&dt<.1){
    running.copy(camera.position).sub(drawn).divideScalar(dt)
    spun.copy(turned).invert().premultiply(camera.quaternion)
    if(spun.w<0)spun.set(-spun.x,-spun.y,-spun.z,-spun.w)
    turning.set(spun.x,spun.y,spun.z).multiplyScalar(2/dt)
  }else if(dt){running.set(0,0,0);turning.set(0,0,0)}
  drawn.copy(camera.position);turned.copy(camera.quaternion);drawnAt=time
}
const haze=scene.fog instanceof T.FogExp2?scene.fog:null
const walkingHaze=haze?.density??0
let lastView='',changed=-1,glideLens=42,glideHaze=0,glideWide=60
function zoom(fov:number,near:number){
  if(Math.abs(camera.fov-fov)<.01&&camera.near===near)return
  camera.fov=fov;camera.near=near;camera.updateProjectionMatrix()
}
// The next picture starts at its own camera instead of flying there.
export const cutYard=()=>{lastView=''}
function glide(key:string,time:number){
  if(key!==lastView){
    // A static menu frame dissolves over the next scene. Only fly between
    // cameras in the same yard, never from the coordinates of the lobby.
    const cut=!lastView||key==='menu'||lastView==='menu'
    // Count from the last picture, so the move is already under way in this one.
    changed=cut?-1:time-drawnAt<.1?drawnAt:time
    glideHaze=haze?.density??0
    lastView=key
    glideStart.copy(camera.position)
    glideLens=camera.fov;glideWide=sight.wide
    glideRotation.copy(camera.quaternion)
    glideRun.copy(running);glideTurn.copy(turning)
  }
  return changed<0?1:progress(time-changed,'view')
}
const level=new T.Matrix4()
const paint=territory(scene),gather=crowd(scene)
const rim=rims(scene)
const shade=contactShadows(scene,52),kickedUp=dust(scene,sun.position),fly=flags(scene)
if(!software){
  // Submit the materials behind the title without shading an entire
  // high-DPI image that the player will never see.
  renderer.setScissor(0,0,1,1);renderer.setScissorTest(true)
  warmRow()
}
warmUp(scene,camera,renderer)
renderer.setScissorTest(false)
function walker(id:string,x:number,y:number,z:number,heading:number,walk:number,time:number,hero:boolean,gear='',mine=false,big=1,lean=0){
  const jump=y-floor(x,z),up=jump>.04
  mobile.transform=up?level.makeTranslation(x,y+.004,z):laid(x,z,heading,.065*big)
  ant(mobile,speciesOf(id),0,0,0,heading,(hero?1/scale:.146)*big,walk,gear,hero,time,0,lean,big>1.05?undefined:floor)
  if(mine)mobile.add(ring,color(id),0,.03,0,.5,.5,1.4,Math.PI/2)
  mobile.transform=null
  shade.add(x,z,heading,(hero?.27:.15)*big/(1+Math.max(0,jump)),floor)
}
// Everyone walking near you, for the grass and loose things they push.
const feet:Foot[]=[],were:Record<string,Foot>={}
let trod=0
function tread(id:string,x:number,y:number,z:number,heading:number,size:number,dt:number){
  const was=were[id],there=was&&dt>0&&Math.hypot(x-was.x,z-was.z)<.6
  feet.push(were[id]={id,x,y,z,vx:there?(x-was.x)/dt:0,vz:there?(z-was.z)/dt:0,heading,size,up:y-floor(x,z)})
}
const focus=new T.Vector3(),v=new T.Vector3(),start=new T.Vector3()
let lastKey=''
// Walls, water and tunnels, and on foot a ring round every spot. crowd.ts draws the ants.
function updatePosts(s:World,follow:string){
  const me=follow?s.players[+follow].ant:null,mx=me?Math.round(me.x/scale/3)*3:0,mz=me?Math.round(me.z/scale/3)*3:0
  const key=follow+[mx,mz]+ids.map(i=>s.posts[i].owner+Number(s.posts[i].wall)).join()+s.tunnels.length
  if(lastKey===key)return
  lastKey=key;troops.clear()
  for(const i of ids){
    const {x,y,z}=spots[i],p=s.posts[i]
    rim(i,follow?p.owner?color(p.owner):'#cfb388':'',p.owner?styleOf(p.owner):0)
    if(me&&Math.hypot(x-mx,z-mz)>30)continue
    if(p.wall)for(let j=0;j<8;j++)troops.add(box,'#68412a',x+Math.sin(j*.785),y+.37,z+Math.cos(j*.785),.46,.55,.23,0,j*.785)
  }
  if(s.players.length===3)for(const [a,b] of crossings){
    const x=(spots[a].x+spots[b].x)/2,z=(spots[a].z+spots[b].z)/2
    troops.add(ball,'#519db7',x,.025,z,2.4,.08,1.25)
    troops.add(ball,'#6eb6cb',x+.62,.03,z-.44,1.4,.095,.8)
    troops.add(ball,'#d9f5f8',x-.6,.104,z+.38,.54,.012,.062)
  }
  for(const [a,b] of s.tunnels){
    const u=spots[a],v=spots[b]
    for(let j=0;j<=26;j++){
      const t=j/26, r=j%26?.14:.57
      troops.add(ball,'#25171a',u.x+(v.x-u.x)*t,u.y+(v.y-u.y)*t+.32+1.5*Math.sin(t*Math.PI),u.z+(v.z-u.z)*t,r,.12,r)
    }
  }
  troops.flush()
}
// On foot the lens is just behind your ant. The ground you're walking toward needs the sharp shadows.
function walkerSight(){
  const {x,y,z}=camera.position,d=camera.getWorldDirection(v),flat=8/Math.max(.2,Math.hypot(d.x,d.z)),look=Math.asin(-d.y)
  const moving=Math.abs(x-sight.x)+Math.abs(y-sight.y)+Math.abs(z-sight.z)+Math.abs(look-sight.look)>.0005
  Object.assign(sight,{x,y,z,look,half:Math.tan(lens*Math.PI/360),aspect:camera.aspect,near:.05,
    reach:Math.hypot(x-ant3.x,y-ant3.y,z-ant3.z),shade:12,moving,overhead:false})
  Object.assign(sight.at,{x:x+d.x*flat,y:0,z:z+d.z*flat})
}
// Puts the camera where it belongs right now. The map does this before it lines anything on screen up with the yard.
export function aimYard(s:World,time:number,follow='',dive=0,menu=false){
  // An attack can start on another hill. Fly there.
  if((lastView==='ant'||lastView==='above')&&follow&&hopped(s.players[+follow].ant))lastView='hop'
  const u=glide(menu?'menu':dive?'dive':follow?view3.behind?'ant':'above':'yard',time)
  camera.clearViewOffset()
  if(follow&&!dive){
    const a=s.players[+follow].ant,x=a.x/scale,z=a.z/scale
    followAnt(camera,a,time)
    if(menu){camera.position.set(x-1.45,.43,z+.82);camera.lookAt(x+1.02,.46,z-1.12)}
    walkerSight()
  }else{
    birdsEye(camera,time)
    if(dive&&s.battle){
      const {x,y,z}=spots[s.battle.to]
      v.set(x,y+.24,z);start.copy(camera.position)
      camera.getWorldDirection(focus).multiplyScalar(bird.distance).add(start)
      camera.position.lerpVectors(start,v,dive).add(new T.Vector3(Math.sin(dive*Math.PI)*3*between(3,30),.15*dive,.38*dive))
      camera.lookAt(start.lerpVectors(focus,v,1-(1-dive)**3))
    }
  }
  zoom(glideLens+((follow&&!dive&&!menu?lens:overhead)-glideLens)*u,menu?.1:sight.near)
  if(u<1){
    // Arc above intervening hills, including when changing direction mid-flight.
    const height=Math.min(7,camera.position.distanceTo(glideStart)*.12)
    const still=(1-Math.exp(-6*(time-changed)))/6
    camera.position.lerp(v.copy(glideStart).addScaledVector(glideRun,still),1-u)
    camera.position.y+=4*height*u*(1-u)
    camera.position.y=Math.max(camera.position.y,top(camera.position.x,camera.position.z,.3)+.1)
    spun.set(glideTurn.x*still/2,glideTurn.y*still/2,glideTurn.z*still/2,1).normalize().multiply(glideRotation)
    camera.quaternion.slerp(spun,1-u)
  }
  // Things shrink to their true size on the way down, not when you get there.
  sight.wide=Math.exp(mix(Math.log(glideWide),Math.log(sight.reach),u)*(1-dive)+Math.log(3)*dive)
  if(haze)haze.density=T.MathUtils.lerp(glideHaze,walkingHaze*(follow?1:between(20,3)),u)
  camera.updateMatrixWorld()
  pacing(time)
  return u
}
let rendered='',airborne=false
export function drawYard(s:World,time:number,follow='',dive=0,menu=false,busy=false){
  const u=aimYard(s,time,follow,dive,menu)
  const fixed=!follow&&!dive&&u===1&&!sight.moving
  const key=fixed?[s.seed,s.turn,s.revision,innerWidth,innerHeight,lineup,
    s.players.map(({ant:a})=>[a.x,a.y,a.z,a.facing,a.from,a.count]),camera.matrixWorld.elements,
    camera.projectionMatrix.elements].join('|'):''
  const moving=!fixed||marching()||s.players.some(p=>traveling(p.ant))
  const idle=key+'|'+lights.aim+'|'+lights.on+'|'+lights.carrying
  if(!moving&&!busy&&rendered===idle&&!sharpen(false,false,time))return false
  const planting=fly(s,time),painting=paint(s,!follow&&!dive,time),alive=gather(s,time,follow)
  const drawing=moving||busy||planting||painting||airborne||alive.active
  if(!dive&&!menu)sharpen(u<1||sight.moving,drawing,time)
  rendered=drawing?'':idle

  updatePosts(s,follow)
  mobile.clear();shade.clear();feet.length=0
  const dt=Math.min(.1,time-trod),afoot=!!follow&&!dive&&!menu
  trod=time
  for(const p of s.players){
    const a=p.ant
    const {way,size,...at}=stands[p.id],big=size*scale,{x:px,z:pz,strain}=afoot?heave(p.id,at.x,at.z,load(p.id),dt):{...at,strain:0}
    if(follow&&Math.hypot(px-s.players[+follow].ant.x/scale,pz-s.players[+follow].ant.z/scale)>30)continue
    walker(p.id,px,big>1.05?0:Math.max(a.y/scale,floor(px,pz)),pz,way,a.walk,time,true,'',p.id===follow&&!view3.behind&&!menu,big,.13*strain)
    if(big>1.05)continue
    if(afoot)tread(p.id,px,Math.max(a.y/scale,floor(px,pz)),pz,way,.2,dt)
    const army=s.posts[a.from]?.troops
    // New ones set off from their place on the spot. crowd.ts puts the rest of the troop around it the same way.
    const stay=(army?.length??0)-a.count,spot=spots[a.from]
    const seat=(j:number)=>{const n=stay+j,turn=Math.PI+n*2.4,r=n<4?.52:.91;return spot?[spot.x+Math.cos(turn)*r,spot.z+Math.sin(turn)*r]:null}
    column(p.id,px,pz,way,a.count,dt,a.trail.map(([x,z])=>[x/scale,z/scale]),seat,j=>load(p.id+j)).forEach((m,j)=>{
      const kind=army?.at(-1-j)
      walker(p.id,m.x,floor(m.x,m.z),m.z,m.way,m.walk,time,false,kind===undefined?'':kinds[kind].gear)
      if(afoot)tread(p.id+j,m.x,floor(m.x,m.z),m.z,m.way,.17,dt)
    })
  }
  for(const c of s.crumbs)if(!c.wait){
    const x=c.x/scale,z=c.z/scale,y=floor(x,z)+.21+.04*Math.sin(3*time+x)
    biscuit(mobile,x,y,z,time+x)
  }
  mobile.flush()
  if(afoot){
    pressGrass(feet,ant3.x,ant3.z,dt)
    pushLoose(feet,dt,camera.position,camera.getWorldDirection(v))
    scuff(feet,dt,trail)
  }else{
    // Dust from a flag going in settles, whatever the view.
    airborne=scuff([],dt,trail)
    if(u===1){clearPress();tidyLoose();forget();if(!airborne)clearScuff()}
  }
  kickedUp()
  // The yard steps back while you carry an ant. Spots it can go to keep their light.
  const bright=renderer.toneMappingExposure
  if(!follow)renderer.toneMappingExposure*=1-.34*ease(lights.dim)
  // Only the still overhead shot can reuse the terrain. Rebuild it when
  // casters move or exposure changes, including the dimming during a drag.
  const reuse=!moving&&!planting&&!airborne&&!alive.active&&sight.reach>=15
  drawLayers(camera,reuse?key+'|'+alive.generation:'')
  renderer.toneMappingExposure=bright
  return true
}
// Where a point in the yard is on screen. always gives an answer even for one behind you, somewhere past the bottom edge.
export function project(x:number,y:number,z:number,always=false){
  v.set(x,y,z).project(camera)
  if(v.z<1&&v.z> -1)return 'left:'+((1+v.x)*50).toFixed(3)+'%;top:'+((1-v.y)*50).toFixed(3)+'%'
  return always?'left:'+(50+60*(x-bird.x)/bird.distance).toFixed(1)+'%;top:'+(130+20*(z-bird.z)/bird.distance).toFixed(1)+'%':'display:none'
}
