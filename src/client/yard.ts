import * as T from 'three'
import { landscape } from './terrain.ts'
import { furnish, partGrass, warmUp } from './scenery.ts'
import { look, sunFollows } from './light.ts'
import { camera, renderer } from './arena.ts'
import { ant } from './ant.ts'
import { Batch, ball, box, color, meadow, pebble, sceneBase } from './art.ts'
import { dominant,kinds } from '../sim/content.ts'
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
const ring=new T.TorusGeometry(.85,.032,6,48)
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
function build(){
  landscape(scene)
  furnish(scene)
}
build()
warmUp(scene,camera,renderer)
const focus=new T.Vector3(0,1,0),v=new T.Vector3(),start=new T.Vector3()
let lastKey=''
function updatePosts(s:World,follow:string){
  const key=ids.map(i=>s.posts[i].owner+':'+s.posts[i].troops.join('')+Number(s.posts[i].wall)).join('|')+s.tunnels.length
  const walkKey=follow+s.players.map(p=>Math.round(p.ant.x*3)+','+Math.round(p.ant.z*3)).join('|')
  if(lastKey===key+walkKey)return
  lastKey=key+walkKey;troops.clear()
  for(const i of ids){
    const {x,y,z}=spots[i],p=s.posts[i]
    if(follow){
      const a=s.players[+follow].ant
      if(Math.hypot(x-a.x/scale,z-a.z/scale)>14)continue
    }
    const c=p.owner?color(p.owner):'#cfb388'
    troops.add(ring,c,x,y+.026,z,1,1,1,Math.PI/2)
    if(p.wall)for(let j=0;j<8;j++)troops.add(box,'#68412a',x+Math.sin(j*.785),y+.37,z+Math.cos(j*.785),.46,.55,.23,0,j*.785)
    for(let j=0;j<Math.min(4,p.troops.length);j++){
      let tx=x+Math.cos(j*2)*.54,tz=z+Math.sin(j*2)*.54
      for(const {ant:a} of s.players){
        const dx=tx-a.x/scale,dz=tz-a.z/scale,d=Math.hypot(dx,dz)
        if(d<.54){tx+=dx*(.54-d)/Math.max(.01,d);tz+=dz*(.54-d)/Math.max(.01,d)}
      }
      ant(troops,p.owner||'4',tx,floor(tx,tz)+.025,tz,.85,j?.16:.22,j,j?'':kinds[dominant(p.troops)].gear)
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
function yardCamera() {
  const d=Math.max(55,95/camera.aspect)
  camera.position.set(0,1+d*.89,d*.456)
  camera.lookAt(focus)
}
let rendered=''
export function drawYard(s:World,time:number,follow='',yaw=0,dive=0,menu=false){
  const key=s.revision+'-'+innerWidth+'-'+innerHeight+'-'+s.players.map(p=>Math.round(p.ant.x)+','+Math.round(p.ant.z)).join('|')
  const still=!follow&&!dive&&!s.players.some(p=>p.ant.route.length)
  if(still&&rendered===key)return
  rendered=still?key:''
  camera.clearViewOffset()

  updatePosts(s,follow)
  mobile.clear()
  for(const p of s.players){
    const a=p.ant
    const px=a.x/scale,pz=a.z/scale
    const y=Math.max(a.y/scale,ground(a.x,a.z)/scale)
    const e=.12
    const normal=new T.Vector3(floor(px-e,pz)-floor(px+e,pz),2*e,floor(px,pz-e)-floor(px,pz+e)).normalize()
    mobile.transform=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),normal))
    mobile.transform.setPosition(px,y+.014,pz)
    ant(mobile,p.id,0,0,0,a.facing,1/scale,a.walk,'',true,time)
    mobile.transform=null
    for(let j=1;j<=a.count;j++){
      const x=a.x-2.2*j*Math.sin(a.facing)+.3*Math.cos(j),z=a.z-2.2*j*Math.cos(a.facing)
      ant(mobile,p.id,x/scale,ground(x,z)/scale+.05,z/scale,a.facing,.145,a.walk+j)
    }
  }
  for(const c of s.crumbs)if(!c.wait)
    mobile.add(pebble,'#ffcf48',c.x/scale,ground(c.x,c.z)/scale+.24+.05*Math.sin(3*time),c.z/scale,.135,.15,.12,0,time)
  mobile.flush()
  if(follow && !dive){
    const a=s.players[+follow].ant
    const x=a.x/scale,z=a.z/scale,tx=x+Math.sin(yaw)*2.2,tz=z+Math.cos(yaw)*2.2
    camera.position.set(tx,Math.max(a.y/scale+.68,ground(tx*scale,tz*scale)/scale+.4),tz)
    v.set(x,a.y/scale+.35,z)
    start.copy(camera.position)
    for(let k=1;k<24;k++){
      const u=k/24,rx=x+(tx-x)*u,rz=z+(tz-z)*u
      if(floor(rx,rz)+.18>v.y+(start.y-v.y)*u){
        camera.position.lerpVectors(v,start,Math.max(.12,u-.055));break
      }
    }
    camera.lookAt(x-Math.sin(yaw)*1.45,a.y/scale+.17,z-Math.cos(yaw)*1.45)
    if(menu){camera.position.set(x-1,.26,z+.42);camera.lookAt(x+1.02,.5,z-1.12)}
  }else{
    yardCamera()
    if(dive&&s.battle){
      const {x,y,z}=spots[s.battle.to]
      v.set(x,y+.24,z)
      start.copy(camera.position)
      camera.position.lerpVectors(start,v,dive).add(new T.Vector3(Math.sin(dive*Math.PI)*3,.15*dive,.38*dive))
      camera.lookAt(start.lerpVectors(focus,v,1-(1-dive)**3))
    }
  }
  scene.fog=follow?fog:null
  renderer.render(scene,camera)

}
const fog=scene.fog
export function project(x:number,y:number,z:number){
  v.set(x,y,z).project(camera)
  if(v.z>1||v.z< -1)return 'display:none'
  return 'left:'+((1+v.x)*50).toFixed(3)+'%;top:'+((1-v.y)*50).toFixed(3)+'%'
}
