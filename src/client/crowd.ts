// The ants on every spot. From high up each spot has one big ant, like a piece on a board. As you zoom in it shrinks to
// its true size, the rest of the troop steps in, and the ones near you come alive.
import * as T from 'three'
import { ids, spots } from '../sim/board.ts'
import { dominant, kinds } from '../sim/content.ts'
import { scale, type Champion } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { ant } from './ant.ts'
import { software } from './arena.ts'
import { Batch, color, lineup, speciesOf } from './art.ts'
import { contactShadows } from './contact.ts'
import { height as floor, mix, nearby, seen, sight, smooth, top } from './grip.ts'
import { lines, point, styleOf } from './lines.ts'
import { settled } from './row.ts'
import { painted } from './territory.ts'
import { watch } from './watch.ts'
import { away, far, grow, pixels } from './zoom.ts'

const worker=.16,lead=.22
// How long each species is from its feelers to its tail, at size 1. A colony's own ant is 1.67 times that.
const long:Record<string,number>={fire:2.73,bullet:3.83,blue:3.39,honeypot:2.7,weaver:3.22,silver:2.54}
const length=(who:string)=>long[who]??2.89
// From far out, a spot's ant is about 45 pixels long on a laptop and a colony's own ant about 60. The number stands beside it.
const piece=3.05,own=4.1
export const beside=()=>.98*far()*away()
// Numbers stand on the side nearer the middle, clear of the lists in the corners.
export const side=(id:string)=>spots[id].x>9?-1:1
const near=()=>smooth(Math.log(30/sight.wide)/Math.log(30/16))
// Every ant faces its own way, and up close it now and then turns to look somewhere else.
const chance=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v)}
function facing(n:number,time:number,close:number,out:number){
  const t=time/(5+5*chance(n))+chance(n+.3),i=Math.floor(t),u=Math.min(1,(t-i)*7),way=(j:number)=>(chance(n+j*.7)-.5)*1.5
  return mix(.85+(chance(n+.6)-.5)*2.4+close*mix(way(i-1),way(i),u*u*(3-2*u)),(chance(n+.6)-.5)*.6,out)
}
// Lays something this long on the ground so that neither end sinks into a slope.
const lay=new T.Matrix4(),align=new T.Quaternion(),up=new T.Vector3(0,1,0),along=new T.Vector3(),across=new T.Vector3()
export function laid(x:number,z:number,way:number,half:number,raise=0){
  const s=Math.sin(way)*half,c=Math.cos(way)*half,a=floor(x+s,z+c),b=floor(x-s,z-c),l=floor(x+c/2,z-s/2),r=floor(x-c/2,z+s/2)
  along.set(2*s,a-b,2*c).cross(across.set(c,l-r,-s)).normalize()
  return lay.makeRotationFromQuaternion(align.setFromUnitVectors(up,along)).setPosition(x,Math.max(floor(x,z),(a+b)/2)+raise+.004,z)
}

// ---- Room on the board ----
// Higher ground looks further up the screen, so two things overlap when they do after that shift.
const cells=ids.map(id=>({id,x:spots[id].x,z:spots[id].z-spots[id].y*.51}))
const free=(x:number,z:number,wide:number,deep:number,skip='')=>!cells.some(c=>c.id!==skip&&Math.abs(c.x-x)<1.4+wide&&Math.abs(c.z-z)<1.45+deep)
const shifted=(x:number,z:number)=>z-floor(x,z)*.51
// Some spots have room for a second ant.
const second=(id:string)=>-2.35*side(id),pairs=new Set(ids.filter(id=>free(spots[id].x+second(id),shifted(spots[id].x+second(id),spots[id].z),.85,1.4,id)))
const around=[[0,0],[3.5,0],[-3.5,0],[0,3.9],[0,-3.9],[3.2,3.2],[-3.2,3.2],[3.2,-3.2],[-3.2,-3.2],[5,0],[-5,0],[0,5.4],[0,-5.4]]
interface Stand { x:number; z:number; way:number; size:number; dx:number; dz:number; rest:number; key:string; to:number[] }
// Where each colony's own ant stands. Far out it's too big to share a spot, so it steps to the side when it isn't walking.
export const stands:Record<string,Stand>={}
// Manual steps have velocity but no planned route. Ignore the tiny
// remaining velocity as an ant settles so the idle map can stop drawing.
export const traveling=(a:Champion)=>a.route.length>0||Math.hypot(a.vx,a.vz,a.vy)>.05
function arrange(s:World,dt:number){
  const out=away(),taken:number[][]=[]
  let moving=false
  for(const p of s.players){
    const x=p.ant.x/scale,z=p.ant.z/scale,going=traveling(p.ant)
    const a=stands[p.id]??={x,z,way:0,size:0,dx:0,dz:0,rest:0,key:'',to:[0,0]}
    const key=going?'':x.toFixed(1)+','+z.toFixed(1)+taken.join()
    if(key!==a.key){
      a.key=key
      a.to=going?[0,0]:around.find(([i,j])=>{
        const tx=x+i,tz=z+j,sz=shifted(tx,tz)
        return Math.abs(tx)<27&&Math.abs(tz)<20&&free(tx,sz,1.1,1.8)&&top(tx,tz,.8)-floor(tx,tz)<.1&&!taken.some(([u,v])=>Math.abs(u-tx)<2.3&&Math.abs(v-sz)<3.6)
      })??[0,0]
    }
    if(!going)taken.push([x+a.to[0],shifted(x+a.to[0],z+a.to[1])])
    const u=a.size?1-Math.exp(-7*dt):1
    a.dx+=(a.to[0]-a.dx)*u;a.dz+=(a.to[1]-a.dz)*u;a.rest+=(Number(!going)-a.rest)*u
    if(Math.abs(a.dx-a.to[0])+Math.abs(a.dz-a.to[1])+Math.abs(a.rest-Number(!going))>.01)moving=true
    const f=far()*out,turn=Math.atan2(Math.sin(p.ant.facing),Math.cos(p.ant.facing))
    a.x=x+a.dx*f;a.z=z+a.dz*f;a.way=turn*(1-a.rest*out)
    a.size=grow(length(speciesOf(p.id))*1.67/scale,own)/scale
  }
  return moving&&out>0
}
// A ring in the colony's color, lying on the ground around its own ant. It's drawn the same way as the rings on its spots.
function hoop(scene:T.Scene){
  const parts=72,shape=new T.RingGeometry(1,2,parts,1),p=shape.getAttribute('position')
  const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({...painted,side:T.DoubleSide,polygonOffsetFactor:-6}))
  // round is how long the ring is, and band how wide the strip it's drawn on.
  const look={style:{value:0},round:{value:1},band:{value:1}}
  mesh.material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,look,{point})
    s.vertexShader='varying vec2 across;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nacross=uv*2.-1.;')
    s.fragmentShader='varying vec2 across;uniform float style,round,band;\n'+lines+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float off=(length(across)*2.-1.5)*band;
      vec2 ink=inked(style,off,atan(across.y,across.x)/6.2832+.5,round,length(vec2(dFdx(off),dFdy(off)))*point);
      float all=ink.x+.68*ink.y*(1.-ink.x);diffuseColor=vec4(diffuse*ink.x/max(all,.001),all);`)
  }
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=1
  scene.add(mesh)
  let was=''
  return (id:string,x:number,z:number,r:number,w:number)=>{
    const key=[x,z,r,w].map(v=>v.toFixed(3)).join()+color(id),level=floor(x,z),out=away()
    mesh.visible=r>0
    if(key===was||!r)return
    was=key
    mesh.material.color.set(color(id));look.style.value=styleOf(id);look.round.value=6.2832*r;look.band.value=w
    for(let i=0;i<p.count;i++){
      const a=(i%(parts+1))/parts*Math.PI*2,q=r+(i>parts?w/2:-w/2),px=x+Math.cos(a)*q,pz=z+Math.sin(a)*q
      p.setXYZ(i,px,mix(floor(px,pz),level,out)+.05,pz)
    }
    p.needsUpdate=true
    mesh.material.depthTest=out<.05
  }
}
export function crowd(scene:T.Scene){
  const cast=new Batch(scene,3000),live=new Batch(scene,3000),shade=contactShadows(scene,140),hoops=[0,1,2,3].map(()=>hoop(scene))
  let key='',shaded='',then=0,primed=0,generation=0
  // Far ants are about 50 pixels long, too small to show hairs. In full detail they'd double the work.
  cast.fine=false
  // The ants stand on their rings, and the rings lie on the ground.
  cast.order=live.order=2
  function troop(s:World,i:string,batch:Batch,time:number,you:{x:number;z:number}|null=null,dt=0){
    // The ants following you have left the spot.
    const gone=s.players.reduce((n,q)=>n+(q.ant.from===i?q.ant.count:0),0)
    const {x,z}=spots[i],p=s.posts[i],n=p.troops.length+settled(i)-gone,who=speciesOf(p.owner||'4')
    if(n<1)return
    const out=away(),inn=near(),f=far(),close=batch===live?smooth((15-sight.wide)/6):0,big=lead*grow(length(who)*lead,piece*(length(who)/2.9)**.35)
    const pair=n>1&&pairs.has(i)&&!s.players.some(q=>Math.abs(stands[q.id].x-x-second(i)*f)<2.4*f&&Math.abs(stands[q.id].z-z)<3.6*f)
    for(let j=0,all=inn?Math.min(12,n):pair?2:1;j<all;j++){
      const turn=Math.PI+j*2.4,r=j<4?.52:.91
      const size=j===0?big:j===1&&pair?mix(worker,big*.82,out):worker*big/lead*Math.min(1,inn*2)
      if(size<.01)continue
      let tx=x+Math.cos(turn)*r,tz=z+Math.sin(turn)*r
      if(j<2){tx=mix(tx,x+(j?second(i):-.52*side(i))*f,j&&!pair?0:out);tz=mix(tz,z+(j?.35*f:0),j&&!pair?0:out)}
      if(!out)for(const {ant:a} of s.players){
        const dx=tx-a.x/scale,dz=tz-a.z/scale,d=Math.hypot(dx,dz)
        if(d<.54){tx+=dx*(.54-d)/Math.max(.01,d);tz+=dz*(.54-d)/Math.max(.01,d)}
      }
      const seat=ids.indexOf(i)*12+j,idle=facing(seat+1,time,close,out),way=batch===live?watch(seat,tx,tz,idle,you,dt):idle,gear=j||out>.3||!p.troops.length?'':kinds[dominant(p.troops)].gear
      batch.seat=seat
      if(out){
        // A big ant stands on a level of its own. Its feet can't reach down a terrace.
        batch.transform=laid(tx,tz,way,size*length(who)*.36)
        ant(batch,who,0,0,0,way,size,j,gear,false,time)
        batch.transform=null
      }else{
        const ty=floor(tx,tz)+.004
        ant(batch,who,tx,ty,tz,way,size,j,gear,false,time,0,0,floor)
        if(batch===live)nearby.push({x:tx,y:ty+size*.6,z:tz,r:size*1.1,way,spot:i})
      }
    }
  }
  // Says whether anything here moves by itself, so the yard has to keep drawing.
  return (s:World,time:number,follow:string)=>{
    const dt=Math.min(.1,Math.max(0,time-then)),moving=arrange(s,dt)
    then=time
    const me=follow?s.players[+follow].ant:null,apart=(i:string)=>me?Math.hypot(spots[i].x-me.x/scale,spots[i].z-me.z/scale):0
    const alive=software?[]:me?ids.filter(i=>apart(i)<12):sight.reach<15?ids.filter(i=>{const v=seen(spots[i]),edge=1.5/(v.deep*sight.half);return v.deep>-1&&v.deep<24&&Math.abs(v.x)<1+edge&&Math.abs(v.y)<1+edge*1.6}):[]
    // Leave a margin for shadows and reaching legs. Never cull against
    // the destination camera while flying between views.
    const visible=me||sight.reach>=30||Math.abs(sight.reach-sight.wide)>.01?ids:ids.filter(i=>{
      const {x,y,deep}=seen(spots[i])
      const span=Math.max(0,deep)*sight.half
      return deep>-5&&Math.abs(x*span)<span+5&&Math.abs(y*span)<span+5
    })
    const next=[visible.join(),Math.round(Math.log(Math.max(15,sight.wide))*80),alive.join(),s.players.map(p=>speciesOf(p.id)+Math.round(stands[p.id].x*2)+','+Math.round(stands[p.id].z*2)),
      ids.map(i=>s.posts[i].owner+':'+s.posts[i].troops.join('')+settled(i)),s.players.map(p=>p.ant.from+p.ant.count),me?ids.filter(i=>apart(i)<30):''].join('|')
    if(next!==key){
      key=next;generation++;cast.clear()
      for(const i of visible)if(!alive.includes(i)&&apart(i)<30)troop(s,i,cast,1)
      cast.flush()
    }
    nearby.length=0;live.clear()
    for(const i of alive){live.fine=(me?apart(i)<3:sight.reach<5)||undefined;troop(s,i,live,time,me&&s.posts[i].owner!==follow?{x:me.x/scale,z:me.z/scale}:null,dt)}
    // Get every shape you'll see up close ready while you're far out, one ant a frame, so zooming in never waits for one.
    const variants=2*(kinds.length+1)
    const ready=software||primed>=(s.players.length+1)*variants||sight.reach<15
    if(!ready){
      const index=Math.floor(primed/variants),gear=kinds[Math.floor(primed%variants/2)-1]?.gear??''
      const who=index===s.players.length?'wild':lineup[index]
      live.fine=!!(primed++%2)
      ant(live,who,0,-60,0,0,.01,0,gear,false,time)
    }
    live.flush()
    const under=nearby.map(a=>a.x.toFixed(2)+a.z.toFixed(2)+a.way.toFixed(1)).join()
    if(under!==shaded){
      shaded=under;shade.clear()
      for(const a of nearby)shade.add(a.x,a.z,a.way,a.r*.9,floor)
    }
    hoops.forEach((show,i)=>{
      const p=s.players[i]
      if(!p||follow){show('0',0,0,0,0);return}
      const {x,z}=stands[p.id]
      show(p.id,x,z,Math.max(.43,1.7*far()),Math.min(.28,12/pixels()))
    })
    return {active:alive.length>0||moving||!ready,shifting:moving||alive.length>0,generation}
  }
}
