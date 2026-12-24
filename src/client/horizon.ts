// Continue the turf beyond its rectangular boundary and dissolve into the garden.
import * as T from 'three'
import { define, lawn, planar } from './terrain.ts'

export function horizon(){
  const surface=lawn().material
  const material=surface.clone()
  define(material,'LAWN','WHOLE')
  material.onBeforeCompile=surface.onBeforeCompile
  material.customProgramCacheKey=surface.customProgramCacheKey
  material.vertexColors=true
  material.transparent=true
  material.depthWrite=false

  // Overlap the 140 by 110 lawn. The fade starts past its furthest corner.
  const geometry=planar(new T.RingGeometry(51,132,96,14).rotateX(-Math.PI/2))
  const p=geometry.getAttribute('position'),rgba=new T.BufferAttribute(new Float32Array(4*p.count),4)
  for(let i=0;i<p.count;i++){
    const distance=Math.hypot(p.getX(i),p.getZ(i))
    rgba.setXYZW(i,1,1,1,1-T.MathUtils.smoothstep(distance,90,131))
  }
  geometry.setAttribute('color',rgba)
  const fringe=new T.Mesh(geometry,material)
  fringe.position.y=-.025
  return fringe
}
