// Drape a soft colony-colored patch over each occupied spot.
import { progress } from './motion.ts'
import * as T from 'three'
import { ids, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { color } from './art.ts'

export function territory(scene:T.Scene){
  const group=new T.Group()
  scene.add(group)
  const patches=ids.map(id=>{
    const {x,z}=spots[id]
    const shape=new T.RingGeometry(0,1.65,40,12).rotateX(-Math.PI/2).translate(x,0,z)
    const p=shape.getAttribute('position')
    const tint=new Float32Array(p.count*4)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i)
      p.setY(i,ground(a*scale,b*scale)/scale+.046)
      const r=Math.hypot(a-x,b-z)
      tint.set([1,1,1,1-T.MathUtils.smoothstep(r,.65,1.65)],i*4)
    }
    shape.setAttribute('color',new T.BufferAttribute(tint,4))
    const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({
      vertexColors:true,side:T.DoubleSide,transparent:true,opacity:.85,toneMapped:false,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-4
    }))
    group.add(mesh)
    let last:string|undefined,changed=-1
    return (s:World,time:number)=>{
      const owner=s.posts[id].owner
      if(last!==owner){
        changed=last===undefined?-1:time
        last=owner
        mesh.material.color.set(color(owner||'4'))
      }
      mesh.visible=!!owner
      const t=changed<0?1:progress(time-changed,'land')
      shape.setDrawRange(0,Math.round(12*t)*40*6)
      return mesh.visible&&t<1
    }
  })
  return (s:World,visible:boolean,time:number)=>{
    group.visible=visible
    let moving=false
    if(visible)for(const update of patches)if(update(s,time))moving=true
    return moving
  }
}
