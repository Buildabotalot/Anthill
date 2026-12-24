import { defaults, species, type Species } from '../sim/species.ts'
import * as T from 'three'
import { random } from '../sim/random.ts'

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
      if(n>this.capacity) throw new Error('Exceeded instance capacity')
      mesh.count=n; mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
  }
}

export function sceneBase() {
  const scene = new T.Scene()
  scene.background = new T.Color('#b9d485')
  scene.add(new T.HemisphereLight(0xfff6dc,0xf2be93,1.82))
  const sun=new T.DirectionalLight(0xffedc5,2.18)
  sun.position.set(-14,24,11); sun.castShadow=true
  const c=sun.shadow.camera
  c.left=c.bottom=-13; c.right=c.top=13; c.far=70; c.updateProjectionMatrix()
  sun.shadow.mapSize.set(1024,1024); sun.shadow.normalBias=0.025; sun.shadow.bias=-0.00035
  scene.add(sun)
  return {scene,sun}
}
export function meadow(scene:T.Object3D, yard=false) {
  const b=new Batch(scene,3600)
  const seed={seed:321}, rand=()=>random(seed)
  b.add(box,'#91b951',0,-0.6,0,160,1,160)
  for(let i=0;i<800;i++){
    const x=(rand()-.5)*(yard?80:42), z=(rand()-.5)*(yard?56:36)
    const edge=yard?Math.max(Math.abs(x)/25,Math.abs(z)/18)>1:Math.hypot(x,z)>9
    const r=(0.5+rand())*(yard?2:1)
    b.add(pebble,['#95bc50','#acd05e','#83ad49','#abc858'][i%4],x,-.14,z,r,.09,r*.8)
    if(!edge && (!yard || i%2))continue
    if(!yard&&z> -4)continue
    const scale=edge?1:0.23
    const h=scale*(0.8+rand()*2.3)
    for(let j=-1;j<=1;j++)
      b.add(blade,['#61983b','#7fb33b','#b7ce4b'][j+1],x+.18*j,h*.4,z,.14*scale,h,h,rand()-.5,rand(),j*.4)
    if(i%12===0 && !yard) {
      const y=h+.14
      b.add(tube,'#659842',x,y/2,z,.06,y,.06)
      for(let j=0;j<7;j++){
        const a=2*Math.PI*j/7
        b.add(ball,i%24?'#fff5df':'#ffd369',x+Math.sin(a)*.4,y,z+Math.cos(a)*.4,.21,.12,.36,0,a)
      }
      b.add(ball,'#ef9826',x,y+.08,z,.27,.2,.27)
    }
  }
  b.flush()
}

