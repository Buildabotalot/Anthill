// Shared meshes, colony colours and the instancing batch used throughout the yard.
import { defaults, species, type Species } from '../sim/species.ts'
import * as T from 'three'
import { thicket, wildYard } from './scenery.ts'

export const lineup=defaults.slice()
export const colony:string[]=[]
export const palette:string[]=[]
export function setLineup(keys:Species[]){
  keys.forEach((key,i)=>{
    lineup[i]=key
    colony[i]=species[key].name
    palette[i]=species[key].color
  })
}
setLineup(defaults)
export const speciesOf=(id:string)=>lineup[+id]??'wild'
export const color = (id:string) => palette[Number(id)] ?? '#cdad80'
export const ball = new T.SphereGeometry(1,14,10)
export const pebble = new T.IcosahedronGeometry(1,0)
export const box = new T.BoxGeometry()
export const tube = new T.CylinderGeometry(1,1,1,12)
export const oct = new T.CylinderGeometry(1,1.08,1,8)
export const blade=new T.PlaneGeometry(1,1,1,4)
const vertices=blade.getAttribute('position')
for(let i=0;i<vertices.count;i++){
  const t=vertices.getY(i)+.5
  vertices.setX(i,vertices.getX(i)*(1-t*t))
  vertices.setZ(i,t*t*.16)
}
blade.computeVertexNormals()
const leafMaterial=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.87})
const distantBall=new T.SphereGeometry(1,7,5)
const distantLeg=new T.CylinderGeometry(.68,1,1,5)
const lit = new T.MeshStandardMaterial({ roughness:0.77, flatShading:true })
const smooth = new T.MeshStandardMaterial({ roughness:0.285, metalness:0.19 })
const mat = new T.Matrix4(), rgb = new T.Color(), tool = new T.Object3D()

// One instanced draw per shape. Static scenery is built once.
export class Batch {
  transform:T.Matrix4|null=null
  crowd=false
  // fine draws every ant in full detail, or none of them. seat says which ant comes next, for when the order can change.
  fine?:boolean
  order=0
  seat?:number
  group = new T.Group()
  bins = new Map<T.BufferGeometry, {mesh:T.InstancedMesh; n:number}>()
  capacity: number
  constructor(parent:T.Object3D, capacity=512) {
    this.capacity=capacity
    parent.add(this.group)
  }
  clear() { for (const b of this.bins.values()) b.n=0 }
  add(geo:T.BufferGeometry, tint:string, x:number,y:number,z:number,
    w:number,h=w,d=w, rx=0,ry=0,rz=0, parent?:T.Matrix4) {
    if(this.crowd)geo=geo===ball?distantBall:geo===tube?distantLeg:geo
    let b=this.bins.get(geo)
    if(!b) {
      const mesh=new T.InstancedMesh(geo,geo===blade?leafMaterial:geo===ball?smooth:lit,this.capacity)
      mesh.frustumCulled=false
      mesh.renderOrder=this.order
      mesh.castShadow=mesh.receiveShadow=true
      this.group.add(mesh); b={mesh,n:0}; this.bins.set(geo,b)
    }
    tool.position.set(x,y,z); tool.rotation.set(rx,ry,rz); tool.scale.set(w,h,d)
    tool.updateMatrix()
    if(parent)mat.multiplyMatrices(parent,tool.matrix)
    else mat.copy(tool.matrix)
    if(this.transform)mat.premultiply(this.transform)
    b.mesh.setMatrixAt(b.n,mat)
    b.mesh.setColorAt(b.n++,rgb.set(tint))
  }
  flush() {
    for(const {mesh,n} of this.bins.values()){
      // Ants make their own meshes bigger as they need it, so ask the mesh.
      if(n>mesh.instanceMatrix.count) throw new Error('Exceeded instance capacity')
      mesh.visible=n>0
      mesh.count=n
      if(!n)continue
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(0,n*16)
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}

export function sceneBase() {
  const scene = new T.Scene()
  scene.background = new T.Color('#b9d485')
  scene.add(new T.HemisphereLight(0xfff6dc,0xb08a5e,1.82))
  const sun=new T.DirectionalLight(0xffedc5,2.18)
  sun.position.set(-17,16,-12); sun.castShadow=true
  const c=sun.shadow.camera
  c.left=c.bottom=-13; c.right=c.top=13; c.far=70; c.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048); sun.shadow.normalBias=0.03; sun.shadow.bias=-0.0007; sun.shadow.radius=1.6
  scene.add(sun)
  return {scene,sun}
}
export function meadow(scene:T.Object3D, yard=false, clear=false) {
  if(yard)wildYard(scene)
  else thicket(scene,clear)
}
