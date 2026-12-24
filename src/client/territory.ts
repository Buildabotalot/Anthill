// Paint owned ground and links on the same height profile as the walkers.
import { progress } from './motion.ts'
import * as T from 'three'
import { crossings, hills, ids, links, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { color } from './art.ts'

// Draped meshes are static. Captures only change ownership and visibility.
export function territory(scene:T.Scene){
  const group=new T.Group()
  scene.add(group)
  function patch(geometry:T.BufferGeometry,opacity:number){
    const p=geometry.getAttribute('position')
    for(let i=0;i<p.count;i++)p.setY(i,ground(p.getX(i)*scale,p.getZ(i)*scale)/scale+.06)
    const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
      side:T.DoubleSide,transparent:true,opacity,toneMapped:false,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-4
    }))
    group.add(mesh)
    let last:string|undefined,changed=-1
    return (owner:string,time:number)=>{
      if(last!==owner){
        changed=last===undefined?-1:time
        last=owner
        mesh.material.color.set(color(owner||'4'))
      }
      const t=changed<0?1:progress(time-changed,'land')
      const count=geometry.index!.count
      geometry.setDrawRange(0,t===1?count:Math.floor(count*t/6)*6)
      mesh.visible=!!owner
      return mesh.visible&&t<1
    }
  }
  const disks=ids.map(id=>{
    const p=spots[id]
    return patch(new T.RingGeometry(0,1.24,36,6).rotateX(-Math.PI/2).translate(p.x,0,p.z),.78)
  })
  const paths=links.map(([a,b])=>{
    const u=spots[a],v=spots[b],dx=v.x-u.x,dz=v.z-u.z,d=Math.hypot(dx,dz)
    // Follow the foot ring. A straight chord through the mound paints
    // unclaimed slopes and crowns in the color of their neighbors.
    if(u.hill===v.hill&&u.level==='foot'&&v.level==='foot'){
      const h=hills[u.hill],angle=(x:number,z:number)=>Math.atan2(x-h.x,z-h.z)
      const start=angle(u.x,u.z),delta=angle(v.x,v.z)-start
      const turn=Math.atan2(Math.sin(delta),Math.cos(delta))
      const radius=(p:typeof u)=>Math.hypot(p.x-h.x,p.z-h.z)
      const first=radius(u),last=radius(v)
      const steps=Math.ceil(Math.abs(turn)*36)
      const ribbon=new T.PlaneGeometry(.62,1,3,steps)
      const pos=ribbon.getAttribute('position')
      for(let i=0;i<pos.count;i++){
        const t=.5-pos.getY(i),r=first+t*(last-first)+pos.getX(i),a=start+t*turn
        pos.setXYZ(i,h.x+Math.sin(a)*r,0,h.z+Math.cos(a)*r)
      }
      return patch(ribbon,.64)
    }
    return patch(new T.PlaneGeometry(.62,Math.max(.1,d-2.38),3,Math.ceil(d*5))
      .rotateX(-Math.PI/2).rotateY(Math.atan2(dx,dz)).translate((u.x+v.x)/2,0,(u.z+v.z)/2),.64)
  })
  return (s:World,visible:boolean,time:number)=>{
    group.visible=visible
    if(!visible)return false
    let moving=false
    disks.forEach((set,i)=>{if(set(s.posts[ids[i]].owner,time))moving=true})
    paths.forEach((set,i)=>{
      const [a,b]=links[i],owner=s.posts[a].owner
      const open=s.players.length!==3||!crossings.includes(links[i])
      if(set(open&&owner===s.posts[b].owner?owner:'',time))moving=true
    })
    return moving
  }
}
