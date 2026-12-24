import { contactShadows } from './contact.ts'
import { speciesOf } from './art.ts'
import { territory } from './territory.ts'
import * as T from 'three'
import { landscape, planar, soil, sandMat, bark } from './terrain.ts'
import { look } from './light.ts'
import { camera, renderer } from './arena.ts'
import { ant } from './ant.ts'
import { Batch, ball, box, color, meadow, pebble, sceneBase, tube } from './art.ts'
import { dominant,kinds } from '../sim/content.ts'
import { crossings, hills, ids, links, spots } from '../sim/board.ts'
import { followers, ground, profile, props, scale, stems } from '../sim/walk.ts'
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
troops.crowd=true
const rng={seed:809},rand=()=>random(rng)
landscape(scene)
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
    const mound=new T.Mesh(planar(new T.LatheGeometry(points.reverse(),72)),sand?sandMat:soil)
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
      if(bridge)fixed.add(box,'#74442c',x,y+.035,z,.83,.09,.68,0,angle)
      if(bridge)fixed.add(tube,'#edb675',x,y+.11,z,.1,1,.1,0,angle,Math.PI/2)

    }
  }
  for(const p of props){
    const {x,z,r,h,kind}=p
    const tint=kind==='can'?'#c32c1b':kind==='bucket'?'#298be5':'#824630'
    const body=new T.CylinderGeometry(r-.28,r,h,32)
    if(kind==='stump'){
      const tree=new T.Mesh(body,bark)
      tree.position.set(x,h/2,z);tree.castShadow=tree.receiveShadow=true
      const uv=body.getAttribute('uv')
      for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)*2*Math.PI*r,uv.getY(k)*h)
      scene.add(tree)
    }else fixed.add(body,tint,x,h/2,z,1,1,1)
    fixed.add(round,kind==='stump'?'#e0aa69':'#ced2c8',x,h,z,r-.24,.11,r-.24)
    if(kind==='can'){
      fixed.add(round,'#f9dfa4',x,h*.5,z,r-.09,1.5,r-.09)
      fixed.add(ball,'#452e28',x,h+.06,z-.5,.38,.07,.43)
    }else if(kind==='stump')for(let j=0;j<6;j++)
      fixed.add(new T.TorusGeometry(.33+j*.29,.04,4,30),'#995b3c',x,h+.05,z,1,1,1,Math.PI/2)
  }
  for(const stem of stems){
    const x=stem.x/scale,z=stem.z/scale,y=stem.h/scale
    fixed.add(tube,'#547023',x,y/2,z,.052,y,.052)
    for(let j=0;j<9;j++){
      const a=2*Math.PI*j/9
      fixed.add(ball,'#fff6de',x+Math.sin(a)*.34,y,z+Math.cos(a)*.34,.13,.066,.29,0,a)
    }
    fixed.add(ball,'#e3b140',x,y+.06,z,.21,.105,.21)
  }
  fixed.flush()
}
build()
const glideStart=new T.Vector3(),glideRotation=new T.Quaternion()
let lastView='',changed=-1
function glide(key:string,time:number){
  if(key!==lastView){
    changed=lastView&&key!=='menu'&&key!=='dive'&&lastView!=='dive'?time:-1
    lastView=key
    glideStart.copy(camera.position)
    glideRotation.copy(camera.quaternion)
  }
  const u=Math.max(0,Math.min(1,(time-changed)*2))
  return changed<0?1:u*u*(3-2*u)
}
const paint=territory(scene)
const shade=contactShadows(scene,52)
const tilt=new T.Matrix4(),normal=new T.Vector3(),up=new T.Vector3(0,1,0),align=new T.Quaternion()
function walker(id:string,x:number,y:number,z:number,heading:number,walk:number,time:number,hero:boolean,gear=''){
  const e=.065
  const airborne=y>floor(x,z)+.04
  normal.set(floor(x-e,z)-floor(x+e,z),2*e,floor(x,z-e)-floor(x,z+e)).normalize()
  tilt.makeRotationFromQuaternion(align.setFromUnitVectors(up,airborne?up:normal))
  mobile.transform=tilt.setPosition(x,y+.004,z)
  ant(mobile,speciesOf(id),0,0,0,heading,hero?1/scale:.146,walk,gear,hero,time,0,0,floor)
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
      if(Math.hypot(x-a.x/scale,z-a.z/scale)>14)continue
    }
    const c=p.owner?color(p.owner):'#cfb388'
    troops.add(ring,c,x,y+.026,z,1,1,1,Math.PI/2)
    if(p.wall)for(let j=0;j<8;j++)troops.add(box,'#68412a',x+Math.sin(j*.785),y+.37,z+Math.cos(j*.785),.46,.55,.23,0,j*.785)
    for(let j=0;j<Math.min(hill===spots[i].hill?12:follow?4:2,p.troops.length);j++){
      const r=j<4?.52:.91
      let tx=x+Math.cos(j*2.4)*r,tz=z+Math.sin(j*2.4)*r
      for(const {ant:a} of s.players){
        const dx=tx-a.x/scale,dz=tz-a.z/scale,d=Math.hypot(dx,dz)
        if(d<.54){tx+=dx*(.54-d)/Math.max(.01,d);tz+=dz*(.54-d)/Math.max(.01,d)}
      }
      const ty=floor(tx,tz)+.025
      // These workers cover only a few pixels on the whole-yard map.
      if(!follow&&hill!==spots[i].hill) {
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
function yardCamera() {
  const d=Math.max(60,95/camera.aspect)
  camera.position.set(0,1+d*.89,d*.456)
  camera.lookAt(focus)
}
let rendered=''
export function drawYard(s:World,time:number,follow='',yaw=0,dive=0,menu=false,hill=''){
  const u=glide(menu?'menu':dive?'dive':follow?'ant':hill||'yard',time)
  const key=hill+s.turn+'-'+s.revision+'-'+innerWidth+'-'+innerHeight+'-'+s.players.map(p=>Math.round(p.ant.x)+','+Math.round(p.ant.z)).join('|')
  const still=u===1&&!s.intro&&!follow&&!dive&&!s.players.some(p=>p.ant.route.length)
  if(still&&rendered===key)return
  rendered=still?key:''
  camera.clearViewOffset()

  paint(s,!follow&&!dive)
  updatePosts(s,follow,hill)
  mobile.clear();shade.clear()
  for(const p of s.players){
    const a=p.ant
    const px=a.x/scale,pz=a.z/scale
    if(!follow&&!hill&&!dive){
      mobile.add(pebble,color(p.id),px,a.y/scale+.09,pz,.12,.09,.24,0,a.facing)
      continue
    }
    if(follow&&Math.hypot(px-s.players[+follow].ant.x/scale,pz-s.players[+follow].ant.z/scale)>12)continue
    walker(p.id,px,Math.max(a.y/scale,floor(px,pz)),pz,a.facing,a.walk,time,true)
    const army=s.posts[a.from]?.troops
    followers(a).forEach(({x,z,facing},j)=>{
      const offset=Math.sin(j*4+.8)*.092
      const tx=x/scale+offset*Math.cos(facing),tz=z/scale-offset*Math.sin(facing)
      const kind=army?.at(-1-j)
      walker(p.id,tx,floor(tx,tz),tz,facing,a.walk+j,time,false,kind===undefined?'':kinds[kind].gear)
    })
  }
  for(const c of s.crumbs)if(!c.wait)
    mobile.add(pebble,'#ffcf48',c.x/scale,ground(c.x,c.z)/scale+.24+.05*Math.sin(3*time),c.z/scale,.135,.15,.12,0,time)
  mobile.flush()
  if(follow && !dive){
    const a=s.players[+follow].ant
    const reach=a.count?2.8:2.18
    const x=a.x/scale,z=a.z/scale,tx=x+Math.sin(yaw)*reach,tz=z+Math.cos(yaw)*reach
    camera.position.set(tx,Math.max(a.y/scale+(a.count?1.04:.78),ground(tx*scale,tz*scale)/scale+.4),tz)
    v.set(x,a.y/scale+.35,z)
    start.copy(camera.position)
    for(let k=1;k<24;k++){
      const u=k/24,rx=x+(tx-x)*u,rz=z+(tz-z)*u
      if(floor(rx,rz)+.18>v.y+(start.y-v.y)*u){
        camera.position.lerpVectors(v,start,Math.max(.12,u-.055));break
      }
    }
    const ahead=a.count?.12:1.02
    camera.lookAt(x-Math.sin(yaw)*ahead,a.y/scale+.14,z-Math.cos(yaw)*ahead)
    if(menu){camera.position.set(x-1.45,.43,z+.82);camera.lookAt(x+1.02,.46,z-1.12)}
  }else{
    yardCamera()
    if(hill&&!dive){
      const h=hills[hill],d=Math.max(21,29/camera.aspect)
      camera.position.set(h.x,d*.81,d*.62+h.z)
      camera.lookAt(h.x,1.45,h.z)
    }else if(s.intro&&!dive&&!s.battle){
      const home=hills[s.players[+s.active].home]
      const w=.52*(s.intro/60)**2
      camera.position.lerp(v.set(home.x,23,home.z+14),w)
      camera.lookAt(v.set(home.x*w,1,home.z*w))
    }
    if(dive&&s.battle){
      const {x,y,z}=spots[s.battle.to]
      v.set(x,y+.24,z)
      start.copy(camera.position)
      camera.position.lerpVectors(start,v,dive).add(new T.Vector3(Math.sin(dive*Math.PI)*3,.15*dive,.38*dive))
      camera.lookAt(start.lerpVectors(focus,v,1-(1-dive)**3))
    }
  }
  if(u<1){
    camera.position.lerp(glideStart,1-u)
    camera.quaternion.slerp(glideRotation,1-u)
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
