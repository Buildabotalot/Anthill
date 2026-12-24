// Drape a soft colony-colored patch over each occupied spot, light up the ones you can use and ring your pick.
import { ease, progress, reduced } from './motion.ts'
import * as T from 'three'
import { ids, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { color } from './art.ts'
import { software } from './arena.ts'

// What the player can act on right now. With something in hand, every other spot steps back.
export const lights={on:[] as string[],aim:'',carrying:false,dim:0}
const drape=(x:number,z:number)=>ground(x*scale,z*scale)/scale
// A ring of light lying on the ground. fade says how bright it is from its inner edge, 0, to its outer edge, 1.
function band(x:number,z:number,inner:number,outer:number,parts:number,fade:(r:number)=>number){
  const shape=new T.RingGeometry(inner,outer,56,parts).rotateX(-Math.PI/2).translate(x,0,z)
  const p=shape.getAttribute('position'),tint=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++){
    const r=(Math.hypot(p.getX(i)-x,p.getZ(i)-z)-inner)/(outer-inner)
    p.setY(i,drape(p.getX(i),p.getZ(i))+.06)
    tint.set([1,1,1,fade(Math.min(1,Math.max(0,r)))],i*4)
  }
  return shape.setAttribute('color',new T.BufferAttribute(tint,4))
}
const light=(tint:string)=>new T.MeshBasicMaterial({color:tint,vertexColors:true,side:T.DoubleSide,transparent:true,opacity:0,
  toneMapped:false,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-5})
export function territory(scene:T.Scene){
  const group=new T.Group()
  scene.add(group)
  let then=0
  const patches=ids.map(id=>{
    const {x,z}=spots[id]
    const shape=new T.RingGeometry(0,1.65,40,12).rotateX(-Math.PI/2).translate(x,0,z)
    const p=shape.getAttribute('position')
    const tint=new Float32Array(p.count*4)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i)
      p.setY(i,drape(a,b)+.046)
      const r=Math.hypot(a-x,b-z)
      tint.set([1,1,1,1-T.MathUtils.smoothstep(r,.65,1.65)],i*4)
    }
    shape.setAttribute('color',new T.BufferAttribute(tint,4))
    const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({
      vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.85,toneMapped:false,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-4
    }))
    const halo=new T.Mesh(band(x,z,.95,2.2,14,r=>Math.min(1,r*5)*(1-r)**1.6),light('#fff3bd'))
    group.add(mesh,halo)
    let last:string|undefined,changed=-1,lit=0
    return (s:World,time:number,dt:number)=>{
      const owner=s.posts[id].owner,on=Number(lights.on.includes(id))
      if(last!==owner){
        changed=last===undefined?-1:time
        last=owner
        mesh.material.color.set(color(owner||'4'))
      }
      mesh.visible=!!owner
      const t=changed<0?1:progress(time-changed,'land')
      shape.setDrawRange(0,Math.round(12*t)*40*6)
      const was=lit
      lit=toward(lit,on,dt/.2)
      halo.visible=lit>0
      halo.material.opacity=ease(lit)*(software||reduced()?.9:.82+.18*Math.sin(3.4*time))
      mesh.material.opacity=.85*(1-.62*ease(lights.dim)*(1-lit))
      return mesh.visible&&t<1||lit!==was||on>0&&!software
    }
  })
  const ring=new T.Mesh(band(0,0,1.42,1.8,6,r=>Math.min(1,3*r,3-3*r)),light('#ffd24a'))
  // It lies flat and shows through a slope, so it's a clean circle everywhere.
  ring.geometry.getAttribute('position').array.forEach((_,i,p)=>{if(i%3===1)p[i]=0})
  ring.material.depthTest=false;ring.renderOrder=2
  group.add(ring)
  let aim='',shown=0,since=0
  const from=new T.Vector3()
  // The ring slides from pick to pick.
  function pick(time:number,dt:number){
    if(aim!==lights.aim){
      if(lights.aim){
        const {x,y,z}=spots[lights.aim]
        from.copy(shown?ring.position:ring.position.set(x,y,z));since=time
      }
      aim=lights.aim
    }
    const was=shown,u=progress(time-since,'pick'),to=spots[aim]
    shown=toward(shown,Number(!!aim),dt/.12)
    ring.visible=shown>0
    if(to)ring.position.lerpVectors(from,ring.position.set(to.x,to.y+.13,to.z),u)
    ring.material.opacity=shown
    return shown!==was||u<1&&!!aim
  }
  return (s:World,visible:boolean,time:number)=>{
    group.visible=visible
    if(!visible)return false
    const dt=Math.min(.1,Math.max(0,time-then)),was=lights.dim
    then=time
    lights.dim=toward(was,Number(lights.carrying),dt/.15)
    let moving=lights.dim!==was
    for(const update of patches)if(update(s,time,dt))moving=true
    return pick(time,dt)||moving
  }
}
const toward=(v:number,to:number,step:number)=>v<to?Math.min(to,v+step):Math.max(to,v-step)
