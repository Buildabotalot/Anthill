// A porous biscuit centre and smaller toasted flecks share one instanced mesh.
// Reuse the flecks for airborne fragments and dust kicked up by a dash.
import { IcosahedronGeometry } from 'three'
import type { Batch } from './art.ts'

export const flake=new IcosahedronGeometry(1,1)
const positions=flake.getAttribute('position')
for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i)
  const r=1+.17*Math.sin(x*14+y*8)*Math.cos(z*11-x*5)
  positions.setXYZ(i,r*x,r*y,r*z)
}
flake.computeVertexNormals()

export function biscuit(batch:Batch,x:number,y:number,z:number,angle:number){
  batch.add(flake,'#edb362',x,y,z,.135,.112,.132,0,angle)
  for(let i=0;i<15;i++){
    const a=angle+i*2.4,h=(i-7)/7,r=.115*Math.sqrt(1-h*h)
    const size=.027+.014*Math.sin(7*i)
    const tint=i%4===0?'#864222':i%3===0?'#c47831':'#ffe1a2'
    batch.add(flake,tint,x+r*Math.sin(a),y+.103*h,z+r*Math.cos(a),size,size*.86,size*1.22,i,a)
  }
}
