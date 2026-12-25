// Yard scene, height-aware walkers and camera flights.
import { biscuit } from './crumb.ts'
import { horizon } from './horizon.ts'
import { followAnt, hopped, lens, view3 } from './follow.ts'
import { ease, progress } from './motion.ts'
import { contactShadows } from './contact.ts'
import { speciesOf } from './art.ts'
import { lights, territory } from './territory.ts'
import * as T from 'three'
import { landscape } from './terrain.ts'
import { furnish, partGrass, warmUp } from './scenery.ts'
import { look, sunFollows } from './light.ts'
import { camera, renderer } from './arena.ts'
import { ant } from './ant.ts'
import { Batch, ball, box, color, meadow, pebble, sceneBase } from './art.ts'
import { dominant,kinds } from '../sim/content.ts'
import { crossings, hills, ids, spots } from '../sim/board.ts'
import { followers, ground, scale } from '../sim/walk.ts'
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
const ring=new T.TorusGeometry(.85,.018,6,48)
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
function build(){
  landscape(scene)
  furnish(scene)
}
build()
scene.add(horizon())
const glideStart=new T.Vector3(),glideRotation=new T.Quaternion()
const haze=scene.fog instanceof T.FogExp2?scene.fog:null
const walkingHaze=haze?.density??0
let lastView='',changed=-1,glideLens=42,glideHaze=0
function zoom(fov:number){
  if(Math.abs(camera.fov-fov)<.01)return
  camera.fov=fov;camera.updateProjectionMatrix()
}
function glide(key:string,time:number){
  if(key!==lastView){
    // A static menu frame dissolves over the next scene. Only fly between
    // cameras in the same yard, never from the coordinates of the lobby.
    const cut=!lastView||[key,lastView].some(v=>v==='menu'||v==='dive')
    changed=cut?-1:time
    glideHaze=haze?.density??0
    lastView=key
    glideStart.copy(camera.position)
    glideLens=camera.fov
    glideRotation.copy(camera.quaternion)
  }
  return changed<0?1:progress(time-changed,'view')
}
const paint=territory(scene)
const shade=contactShadows(scene,52)
warmUp(scene,camera,renderer)
const tilt=new T.Matrix4(),normal=new T.Vector3(),up=new T.Vector3(0,1,0),align=new T.Quaternion()
function walker(id:string,x:number,y:number,z:number,heading:number,walk:number,time:number,hero:boolean,gear='',mine=false){
  const e=.065
  const airborne=y>floor(x,z)+.04
  normal.set(floor(x-e,z)-floor(x+e,z),2*e,floor(x,z-e)-floor(x,z+e)).normalize()
  tilt.makeRotationFromQuaternion(align.setFromUnitVectors(up,airborne?up:normal))
  mobile.transform=tilt.setPosition(x,y+.004,z)
  ant(mobile,speciesOf(id),0,0,0,heading,hero?1/scale:.146,walk,gear,hero,time,0,0,floor)
  if(mine)mobile.add(ring,color(id),0,.03,0,.5,.5,1.4,Math.PI/2)
  mobile.transform=null
  shade.add(x,z,heading,(hero?.27:.15)/(1+Math.max(0,y-floor(x,z))),floor)
}
const focus=new T.Vector3(0,1,0),v=new T.Vector3(),start=new T.Vector3()
let lastKey=''
function updatePosts(s:World,follow:string,hill:string){
  const key=s.players.map(p=>p.species).join()+ids.map(i=>s.posts[i].owner+':'+s.posts[i].troops.join('')+Number(s.posts[i].wall)).join('|')+s.tunnels.length
  const walkKey=hill+follow+s.players.map(p=>Math.round(p.ant.x*3)+','+Math.round(p.ant.z*3)).join('|')
  if(lastKey===key+walkKey)return
  lastKey=key+walkKey;troops.clear()
  for(const i of ids){
    const {x,y,z}=spots[i],p=s.posts[i]
    if(follow){
      const a=s.players[+follow].ant
      if(Math.hypot(x-a.x/scale,z-a.z/scale)>30)continue
    }
    const c=p.owner?color(p.owner):'#cfb388'
    troops.add(ring,c,x,y+.026,z,1,1,1,Math.PI/2)
    if(p.wall)for(let j=0;j<8;j++)troops.add(box,'#68412a',x+Math.sin(j*.785),y+.37,z+Math.cos(j*.785),.46,.55,.23,0,j*.785)
    for(let j=0;j<Math.min(hill===spots[i].hill?12:follow?4:2,p.troops.length);j++){
      // From high up the first two stand either side of the spot's number.
      const far=!follow&&hill!==spots[i].hill,r=far?1.02:j<4?.52:.91,turn=far?.35+j*Math.PI:j*2.4
      let tx=x+Math.cos(turn)*r,tz=z+Math.sin(turn)*r
      for(const {ant:a} of s.players){
        const dx=tx-a.x/scale,dz=tz-a.z/scale,d=Math.hypot(dx,dz)
        if(d<.54){tx+=dx*(.54-d)/Math.max(.01,d);tz+=dz*(.54-d)/Math.max(.01,d)}
      }
      const ty=floor(tx,tz)+.025
      // These workers cover only a few pixels on the whole-yard map.
      if(far) {
        for(const k of [-1,0,1])troops.add(pebble,c,tx+k*.17,ty+.11,tz+k*.15,k?.14:.092,.12,.136)
      }else ant(troops,speciesOf(p.owner||'4'),tx,ty,tz,.85,j?.16:.22,j,j?'':kinds[dominant(p.troops)].gear,false,0,0,0,floor)
    }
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
// The board sits high in the frame. What to do next is written below it.
function yardCamera() {
  const d=Math.max(62,98/camera.aspect)
  focus.z=d*.115
  camera.position.set(0,1+d*.89,d*.456+focus.z)
  camera.lookAt(focus)
}
let rendered=''
export function drawYard(s:World,time:number,follow='',dive=0,menu=false,hill='',crown=false,busy=false){
  if(lastView==='ant'&&follow&&hopped(s.players[+follow].ant))lastView='hop'
  const u=glide(menu?'menu':dive?'dive':follow?'ant':crown?'crown':hill||'yard',time)
  const key=Number(crown)+hill+s.turn+'-'+s.revision+'-'+innerWidth+'-'+innerHeight+'-'+s.players.map(p=>Math.round(p.ant.x)+','+Math.round(p.ant.z)).join('|')
  const painting=paint(s,!follow&&!dive,time)
  const still=!busy&&!painting&&u===1&&!s.intro&&!follow&&!dive&&!s.players.some(p=>p.ant.route.length)
  if(still&&rendered===key)return false
  rendered=still?key:''
  camera.clearViewOffset()

  updatePosts(s,follow,hill)
  mobile.clear();shade.clear()
  for(const p of s.players){
    const a=p.ant
    const px=a.x/scale,pz=a.z/scale
    if(!follow&&!hill&&!dive){
      mobile.add(pebble,color(p.id),px,a.y/scale+.09,pz,.12,.09,.24,0,a.facing)
      continue
    }
    if(follow&&Math.hypot(px-s.players[+follow].ant.x/scale,pz-s.players[+follow].ant.z/scale)>30)continue
    walker(p.id,px,Math.max(a.y/scale,floor(px,pz)),pz,a.facing,a.walk,time,true,'',p.id===follow&&!view3.behind)
    const army=s.posts[a.from]?.troops
    followers(a).forEach(({x,z,facing},j)=>{
      const offset=Math.sin(j*4+.8)*.092
      const tx=x/scale+offset*Math.cos(facing),tz=z/scale-offset*Math.sin(facing)
      const kind=army?.at(-1-j)
      walker(p.id,tx,floor(tx,tz),tz,facing,a.walk+j,time,false,kind===undefined?'':kinds[kind].gear)
    })
  }
  for(const c of s.crumbs)if(!c.wait){
    const x=c.x/scale,z=c.z/scale,y=floor(x,z)+.21+.04*Math.sin(3*time+x)
    biscuit(mobile,x,y,z,time+x)
  }
  mobile.flush()
  if(follow && !dive){
    const a=s.players[+follow].ant
    const x=a.x/scale,z=a.z/scale
    followAnt(camera,a,time)
    if(menu){camera.position.set(x-1.45,.43,z+.82);camera.lookAt(x+1.02,.46,z-1.12)}
  }else{
    yardCamera()
    if(hill&&!dive){
      const h=hills[hill],d=Math.max(21,29/camera.aspect)
      if(crown){
        const y=floor(h.x,h.z)
        camera.position.set(h.x-3.4,y+3.2,h.z+6)
        camera.lookAt(h.x,y,h.z)
      }else{
        camera.position.set(h.x,d*.81,d*.72+h.z)
        camera.lookAt(h.x,1.45,h.z+d*.1)
      }
    }else if(s.intro&&!dive&&!s.battle){
      const home=hills[s.players[+s.active].home]
      const w=.52*Math.min(1,s.intro/60)**2
      camera.position.lerp(v.set(home.x,23,home.z+14),w)
      camera.lookAt(v.set(home.x*w,1,focus.z+(home.z-focus.z)*w))
    }
    if(dive&&s.battle){
      const {x,y,z}=spots[s.battle.to]
      v.set(x,y+.24,z)
      start.copy(camera.position)
      camera.position.lerpVectors(start,v,dive).add(new T.Vector3(Math.sin(dive*Math.PI)*3,.15*dive,.38*dive))
      camera.lookAt(start.lerpVectors(focus,v,1-(1-dive)**3))
    }
  }
  zoom(follow&&!dive&&!menu?glideLens+(lens-glideLens)*u:glideLens+(42-glideLens)*u)
  if(u<1){
    // Arc above intervening hills, including when changing direction mid-flight.
    const height=Math.min(7,camera.position.distanceTo(glideStart)*.12)
    camera.position.lerp(glideStart,1-u)
    camera.position.y+=4*height*u*(1-u)
    camera.quaternion.slerp(glideRotation,1-u)
  }
  if(haze)haze.density=T.MathUtils.lerp(glideHaze,follow?walkingHaze:0,u)
  // The yard steps back while you carry an ant. Spots it can go to keep their light.
  const bright=renderer.toneMappingExposure
  if(!follow)renderer.toneMappingExposure*=1-.34*ease(lights.dim)
  renderer.render(scene,camera)
  renderer.toneMappingExposure=bright
  return true
}
export function project(x:number,y:number,z:number){
  v.set(x,y,z).project(camera)
  if(v.z>1||v.z< -1)return 'display:none'
  return 'left:'+((1+v.x)*50).toFixed(3)+'%;top:'+((1-v.y)*50).toFixed(3)+'%'
}
