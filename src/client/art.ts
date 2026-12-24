import * as T from 'three'
import { random } from '../sim/random.ts'

export const palette = ['#f4533e','#429fff','#ffcb37','#bd81ff']
export const colony = ['Red','Blue','Gold','Violet']
export const symbols = ['≋','••','»','◆']
export const color = (id:string) => palette[Number(id)] ?? '#cdad80'
export function badge(id:string) {
  return '<span class="badge" style="--c:'+color(id)+'">'+(symbols[Number(id)] ?? '·')+'</span>'
}
export const ball = new T.SphereGeometry(1,14,10)
export const pebble = new T.IcosahedronGeometry(1,0)
export const box = new T.BoxGeometry()
export const tube = new T.CylinderGeometry(1,1,1,12)
export const oct = new T.CylinderGeometry(1,1.08,1,8)
export const blade = new T.ConeGeometry(1,1,4)
const lit = new T.MeshStandardMaterial({ roughness:0.77, flatShading:true })
const smooth = new T.MeshStandardMaterial({ roughness:0.54 })
const mat = new T.Matrix4(), rgb = new T.Color(), tool = new T.Object3D()

// One instanced draw per shape. Static scenery is built once.
export class Batch {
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
    let b=this.bins.get(geo)
    if(!b) {
      const mesh=new T.InstancedMesh(geo,geo===ball?smooth:lit,this.capacity)
      mesh.frustumCulled=false
      mesh.castShadow=mesh.receiveShadow=true
      this.group.add(mesh); b={mesh,n:0}; this.bins.set(geo,b)
    }
    tool.position.set(x,y,z); tool.rotation.set(rx,ry,rz); tool.scale.set(w,h,d)
    tool.updateMatrix()
    if(parent)mat.multiplyMatrices(parent,tool.matrix)
    else mat.copy(tool.matrix)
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
    const scale=edge?1:0.23
    const h=scale*(0.8+rand()*2.3)
    for(let j=-1;j<=1;j++)
      b.add(blade,['#61983b','#7fb33b','#b7ce4b'][j+1],x+.18*j,h*.4,z,.17*scale,h,.12*scale,rand()-.5,rand(),j*.4)
    if(i%12===0) {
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

const root = new T.Object3D()
export function ant(b:Batch,id:string,x:number,y:number,z:number,angle:number,k:number,walk:number,gear=''){
  const c=color(id), dark='#402936', cream='#fff7d8'
  root.position.set(x,y+.02*Math.abs(Math.sin(walk)),z)
  root.rotation.set(0,angle,.055*Math.sin(walk))
  root.scale.setScalar(k);root.updateMatrix()
  const part=(geo:T.BufferGeometry,tint:string,x:number,y:number,z:number,w:number,h=w,d=w,rx=0,ry=0,rz=0)=>
    b.add(geo,tint,x,y,z,w,h,d,rx,ry,rz,root.matrix)
  part(ball,c,0,.42,-.46,.44,.4,.52)
  part(ball,dark,0,.35,.02,.32,.29,.33)
  part(ball,c,0,.58,.44,.52,.47,.45)
  for (const side of [-1,1]){
    for(let i=-1;i<=1;i++){
      const lift=.06*Math.sin(walk+i*2)*side
      part(ball,dark,.38*side,.18+lift,i*.34,.27,.098,.105,0,-.4*i*side,.42*side)
      part(ball,dark,.54*side,.11+lift,i*.39,.105,.13,.14)
    }
    part(ball,cream,.22*side,.66,.78,.193,.222,.145)
    part(ball,'#231825',.228*side,.676,.89,.114,.153,.074)
    part(ball,'#ffffff',.228*side-.03,.734,.948,.04)
    part(tube,dark,side*.266,1.054,.42,.029,.43,.029,.05,0,-.47*side)
    part(ball,dark,side*.36,1.25,.44,.076)
    if(id==='0') part(ball,cream,0,.78,-.48+side*.13,.29,.054,.052)
    if(id==='1') part(ball,cream,side*.14,.784,-.46,.096,.056,.1)
    if(id==='2') part(ball,dark,side*.12,.788,-.49,.17,.055,.057,0,-side*.58)
  }
  if(gear==='helmet')part(ball,'#657380',0,.933,.42,.52,.22,.43)
  if(gear==='leaf')part(ball,'#a4d83b',0,1,-.42,.22,.068,.44,.32,.6)
  if(gear==='bark')part(oct,'#955135',-.52,.54,.03,.36,.12,.36,0,0,1.4)
  if(gear==='runner')part(ball,cream,0,.88,.43,.48,.075,.39)
}
