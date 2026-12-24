import * as T from 'three'
import { look } from './light.ts'
import { camera, renderer } from './arena.ts'
import { ant } from './ant.ts'
import { Batch, ball, box, color, meadow, pebble, sceneBase, tube } from './art.ts'
import { dominant,kinds } from '../sim/content.ts'
import { hills, ids, links, spots } from '../sim/board.ts'
import { ground, profile, props, scale } from '../sim/walk.ts'
import { random } from '../sim/random.ts'
import type { World } from '../sim/world.ts'

const {scene,sun}=sceneBase()
scene.background=new T.Color('#ffe1aa')
export const yardScene=scene
look(scene,.035)
sun.position.set(-30,44,26)
Object.assign(sun.shadow.camera,{left:-34,right:34,top:34,bottom:-34,far:135})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(2048,2048)
meadow(scene,true)
const fixed=new Batch(scene,2800),troops=new Batch(scene,3000),mobile=new Batch(scene,2600)
const rng={seed:809},rand=()=>random(rng)
const soil=new T.MeshStandardMaterial({color:'#a6643d',roughness:.96})
const sandMat=new T.MeshStandardMaterial({color:'#e5be84',roughness:.93})
const ring=new T.TorusGeometry(.85,.032,6,48)
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
const round=new T.CylinderGeometry(1,1,1,48)
function build(){
  for(const [i,h] of Object.entries(hills)){
    const sand=i==='s'
    const points:T.Vector2[]=[]
    for(let j=0;j<profile.length;j++){
      const [r,y]=profile[j]
      if(!j||j===profile.length-1)points.push(new T.Vector2(r,y))
      else {
        const curve=new T.QuadraticBezierCurve(new T.Vector2().fromArray(profile[j-1]).lerp(new T.Vector2(r,y),.87),
          new T.Vector2(r,y),new T.Vector2(r,y).lerp(new T.Vector2().fromArray(profile[j+1]),.13))
        points.push(...curve.getPoints(4))
      }
    }
    const mound=new T.Mesh(new T.LatheGeometry(points.reverse(),72),sand?sandMat:soil)
    mound.position.set(h.x,0,h.z);mound.receiveShadow=mound.castShadow=true
    scene.add(mound)
    for(let j=0;j<200;j++){
      const a=rand()*6.28,r=rand()*7.75
      const x=h.x+r*Math.sin(a),z=h.z+r*Math.cos(a)
      const y=ground(x*scale,z*scale)/scale
      fixed.add(pebble,j%2?'#b57945':'#e8ae71',x,y,z,.03+rand()*.15,.05,.11,0,a)
    }
  }
  for(const [i,j] of links){
    const a=spots[i],b=spots[j]
    if(a.hill===b.hill)continue
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),angle=Math.atan2(dx,dz)
    const bridge=Math.abs(dx)>6 && dx*dz>0
    for(let k=0;k<Math.ceil(d*2);k++){
      const u=k/Math.ceil(d*2),x=a.x+u*dx,z=a.z+u*dz
      const y=ground(x*scale,z*scale)/scale
      fixed.add(box,bridge?'#74442c':'#bb8745',x,y+.035,z,.83,.09,.68,0,angle)
      if(bridge)fixed.add(tube,'#edb675',x,y+.11,z,.1,1,.1,0,angle,Math.PI/2)
      else fixed.add(pebble,'#f8ce8e',x,y+.072,z,.12,.05,.16)
    }
  }
  for(const p of props){
    const {x,z,r,h,kind}=p
    const tint=kind==='can'?'#c32c1b':kind==='bucket'?'#298be5':'#824630'
    fixed.add(new T.CylinderGeometry(r-.28,r,h,32),tint,x,h/2,z,1,1,1)
    fixed.add(round,kind==='stump'?'#e0aa69':'#ced2c8',x,h,z,r-.24,.11,r-.24)
    if(kind==='can'){
      fixed.add(round,'#f9dfa4',x,h*.5,z,r-.09,1.5,r-.09)
      fixed.add(ball,'#452e28',x,h+.06,z-.5,.38,.07,.43)
    }else if(kind==='stump')for(let j=0;j<6;j++)
      fixed.add(new T.TorusGeometry(.33+j*.29,.04,4,30),'#995b3c',x,h+.05,z,1,1,1,Math.PI/2)
  }
  fixed.flush()
}
build()
const focus=new T.Vector3(0,1,0),v=new T.Vector3(),start=new T.Vector3()
let lastKey=''
function updatePosts(s:World){
  const key=ids.map(i=>s.posts[i].owner+':'+s.posts[i].troops.join('')+Number(s.posts[i].wall)).join('|')+s.tunnels.length
  if(lastKey===key)return
  lastKey=key;troops.clear()
  for(const i of ids){
    const {x,y,z}=spots[i],p=s.posts[i]
    const c=p.owner?color(p.owner):'#cfb388'
    troops.add(ring,c,x,y+.026,z,1,1,1,Math.PI/2)
    if(p.wall)for(let j=0;j<8;j++)troops.add(box,'#68412a',x+Math.sin(j*.785),y+.37,z+Math.cos(j*.785),.46,.55,.23,0,j*.785)
    ant(troops,p.owner||'4',x+.49,y+.035,z+.16,.85,.23,0,kinds[dominant(p.troops)].gear)
    for(let j=1;j<Math.min(4,p.troops.length);j++)
      ant(troops,p.owner||'4',x+Math.cos(j*2)*.57,y+.028,z+Math.sin(j*2)*.57,.92,.17,j)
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
  const key=s.revision+'-'+innerWidth+'-'+innerHeight
  const still=!follow&&!dive&&!s.players.some(p=>p.ant.route.length)
  if(still&&rendered===key)return
  rendered=still?key:''
  camera.clearViewOffset()

  updatePosts(s)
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
    const x=a.x/scale,z=a.z/scale,tx=x+Math.sin(yaw)*3.35,tz=z+Math.cos(yaw)*3.35
    camera.position.set(tx,Math.max(a.y/scale+1.6,ground(tx*scale,tz*scale)/scale+.65),tz)
    v.set(x,a.y/scale+.35,z)
    start.copy(camera.position)
    for(let k=1;k<24;k++){
      const u=k/24,rx=x+(tx-x)*u,rz=z+(tz-z)*u
      if(floor(rx,rz)+.18>v.y+(start.y-v.y)*u){
        camera.position.lerpVectors(v,start,Math.max(.12,u-.055));break
      }
    }
    camera.lookAt(x-Math.sin(yaw)*.4,a.y/scale+.28,z-Math.cos(yaw)*.4)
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
  return 'left:'+((1+v.x)*50).toFixed(3)+'%;top:'+((1-v.y)*50).toFixed(3)+'%'
}
