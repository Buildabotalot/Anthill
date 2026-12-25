// Draw the cookie floor, warning cracks and crumbling tiles from the duel snapshot.
import * as T from 'three'
import { Batch, pebble, box } from '../art.ts'
import type { Arena } from '../../sim/mini.ts'
import { HEX, cuts, faces } from '../../sim/minigames/fracture.ts'
export function cookieView(scene:T.Scene) {
  const b=new Batch(scene,640)
  const hex=new T.CylinderGeometry(HEX*.975,HEX*.94,.47,6)
  const fragments=cuts.map(({vertices})=>{
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setIndex(faces)
    const wedge=geometry.toNonIndexed()
    wedge.computeVertexNormals()
    return wedge
  })
  const pose=new T.Matrix4(),point=new T.Vector3(),rotation=new T.Quaternion(),unit=new T.Vector3(1,1,1)
  return (s:Arena)=>{
    b.clear()
    s.tiles.forEach((t,i)=>{
      const age = t.breaks ? s.tick-t.breaks : -Infinity
      if(Math.ceil(age)>=0)return
      const rising=t.restored?Math.max(0,1-(s.tick-t.restored)/9):0
      const y = -2*t.layer-1.4*rising*rising+(age>=-20?.035*Math.sin(age*1.9):0)
      const tint = ['#f6c16b','#f4b350']
      b.add(hex,t.breaks?'#ef7336':tint[i%2],t.x,y-.24,t.y,1,1,1)
      for(let j=0;j<2;j++) {
        const a=i*1.73+j*3
        b.add(pebble,'#663729',t.x+Math.cos(a)*.37,y,t.y+Math.sin(a)*.37,.15,.09,.16,0,a)
      }
      if(t.breaks)for(let j=-1;j<=1;j++)
        b.add(box,'#653024',t.x+j*.32,y+.012,t.y,.47,.035,.078,0,j?.64:-.64)
    })
    for(const [part,x,y,z,qx,qy,qz,qw] of s.chunks??[]){
      pose.compose(point.set(x,y,z),rotation.set(qx,qy,qz,qw).normalize(),unit)
      if(part===1||part===4)b.add(pebble,'#663729',0,.22,0,.14,.09,.13,0,part,0,pose)
      b.add(fragments[part],part%2?'#d89142':'#f4b350',0,0,0,1,1,1,0,0,0,pose)
    }
    b.flush()
  }
}

export default {create:cookieView,verb:'Lunge',elevation:.87,distance:23,at:-.76,levels:[0]}
