import * as T from 'three'
import { scale, ground } from '../sim/walk.ts'
import { links, spots } from '../sim/board.ts'

const loader=new T.TextureLoader()
async function surface(name:string,period:number) {
  async function channel(kind:string){
    const t=await loader.loadAsync('/textures/'+name+'/'+kind+'.jpg')
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.repeat.setScalar(scale/period);t.anisotropy=4
    if(kind==='color')t.colorSpace=T.SRGBColorSpace
    return t
  }
  const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','roughness'].map(channel))
  const material=new T.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1})
  material.normalScale.set(.86,.86)
  if(name==='moss')material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 rotated = mat2(.39,.41,-.41,.39)*vMapUv;
      diffuseColor *= mix(texture2D(map,vMapUv),texture2D(map,rotated),.48);
    `)
  }
  return material
}
const [soil,sandMat,bark,moss,path]=await Promise.all([
  surface('soil',18),surface('sand',12),surface('bark',20),surface('moss',28),surface('path',16)
])
export {soil,sandMat,bark}
export function planar(g:T.BufferGeometry){
  const vertices=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<vertices.count;i++)uv.setXY(i,vertices.getX(i),vertices.getZ(i))
  return g
}
export function landscape(scene:T.Scene){
  const lawn=new T.Mesh(planar(new T.PlaneGeometry(100,80).rotateX(-Math.PI/2)),moss)
  lawn.receiveShadow=true;scene.add(lawn)
  const points:number[]=[],triangles:number[]=[]
  for(const [i,j] of links){
    const a=spots[i],b=spots[j]
    const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)
    const steps=Math.ceil(d*8),start=points.length/3
    const w=a.hill===b.hill ? .15 : .4
    for(let k=0;k<=steps;k++){
      const u=k/steps
      for(const sign of [-1,1]){
        const x=a.x+dx*u+sign*w*dz/d,z=a.z+dz*u-sign*w*dx/d
        points.push(x,ground(x*scale,z*scale)/scale+.016,z)
      }
      const n=start+2*k
      if(k)triangles.push(n-2,n-1,n,n,n-1,n+1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(points.length/3*2),2))
  g.setIndex(triangles);g.computeVertexNormals()
  path.side=T.DoubleSide
  const trails=new T.Mesh(planar(g),path);trails.receiveShadow=true;scene.add(trails)
}
