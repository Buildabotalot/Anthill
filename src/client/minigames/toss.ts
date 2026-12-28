// A chalk target on a weathered picnic table. The dark shadow shows the
// disc's ground position and the bright hoop shows where it will stop.
import * as T from 'three'
import { color } from '../art.ts'
import { paper, solo, stony, stream } from '../kit.ts'
import { cleared } from '../terrain.ts'
import { landing, pose, type Toss } from '../../sim/minigames/toss.ts'
import type { Arena } from '../../sim/mini.ts'

function table(scene:T.Scene){
  const grain=paper(1536,384,g=>{
    const r=stream(65)
    g.fillStyle='#965630';g.fillRect(0,0,1536,384)
    for(let i=0;i<4700;i++){
      const x=r()*1800-300,y=r()*384
      g.beginPath();g.moveTo(x,y)
      g.quadraticCurveTo(x+66,y+.8,x+r()*500,y+1.6)
      g.strokeStyle=r()<.5?'#e4bf8344':'#42251944'
      g.lineWidth=r()*2;g.stroke()
    }
  })
  const wood=stony('toss-pine',3,1,.65,1.1,.05,{map:grain})
  const board=new T.BoxGeometry(20,.75,3.36)
  const screw=new T.CylinderGeometry(.115,.11,.05,16),iron=new T.MeshStandardMaterial({color:'#766962',metalness:.48})
  for(let i=-2;i<=2;i++){
    const plank=solo(scene,board,wood,0,-.375,3.4*i)
    if(i%2)plank.rotation.y=Math.PI
    for(const x of [-8.1,8.1])for(const z of [-.9,.9])solo(scene,screw,iron,x,0,3.4*i+z)
  }
  const target=new T.Group();scene.add(target)
  for(const r of [2.38,1.52,.75,.25]){
    const chalk=new T.MeshBasicMaterial({color:r===.25?'#ffbc3b':'#fff4cc',transparent:true,opacity:.83})
    target.add(new T.Mesh(new T.RingGeometry(r===.25?0:r-.09,r,80).rotateX(-Math.PI/2),chalk))
  }
  return target
}
function kit(scene:T.Scene){
  const lid=new T.Group()
  scene.add(lid)
  const paint=new T.MeshStandardMaterial({metalness:.36,roughness:.34})
  const edge=new T.MeshStandardMaterial({color:'#efe4cd',metalness:.56,roughness:.34})
  const shape=new T.CylinderGeometry(.35,.44,.16,84)
  const pos=shape.getAttribute('position')
  for(let i=0;i<pos.count;i++){
    if(pos.getY(i)>0)continue
    const x=pos.getX(i),z=pos.getZ(i),r=1+.065*Math.cos(21*Math.atan2(z,x))
    pos.setXYZ(i,x*r,pos.getY(i),z*r)
  }
  shape.computeVertexNormals()
  solo(lid,shape,paint)
  solo(lid,new T.TorusGeometry(.33,.024,8,40).rotateX(Math.PI/2),edge,0,.08,0)
  const star=new T.Shape()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?.1:.24
    if(!i)star.moveTo(0,r)
    else star.lineTo(r*Math.sin(a),r*Math.cos(a))
  }
  star.closePath()
  solo(lid,new T.ShapeGeometry(star).rotateX(-Math.PI/2),edge,0,.085,0)
  const ink=new T.MeshBasicMaterial()
  const marker=solo(scene,new T.RingGeometry(.41,.5,48).rotateX(-Math.PI/2),ink)
  // Red ink on red wood needs an edge to stand out.
  const edging=new T.Mesh(new T.RingGeometry(.5,.56,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fffaf0'}))
  marker.add(edging)
  const best=solo(scene,new T.RingGeometry(.11,.22,24).rotateX(-Math.PI/2),ink)
  const shadow=solo(scene,new T.CircleGeometry(.42,36).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#270e06',transparent:true,opacity:.48}))
  marker.castShadow=shadow.castShadow=best.castShadow=false
  const guide=new T.InstancedMesh(new T.SphereGeometry(.054,8,5),ink,12)
  guide.frustumCulled=false;scene.add(guide)
  const m=new T.Matrix4()
  return (s:Toss,i:number)=>{
    if(!s.ants[i]){
      lid.visible=shadow.visible=marker.visible=best.visible=guide.visible=false
      return
    }
    const p=s.ants[i],d=s.discs[i]
    ink.color.set(color(p.id));paint.color.copy(ink.color)
    best.visible=!!d.best
    if(d.best)best.position.set(d.best.x,.034+i*.004,d.best.y)
    const flying=d.age>=0,ready=d.left>0&&!flying
    const aim=flying?d:landing(s,i)
    marker.visible=ready||flying
    marker.position.set(aim.x,.023+i*.002,aim.y)
    marker.scale.setScalar(.85+.24*i)
    guide.visible=ready
    if(ready){
      for(let j=0;j<12;j++){
        const f=(j+1)/13
        guide.setMatrixAt(j,m.makeTranslation(p.x+(aim.x-p.x)*f,.032,p.y+(aim.y-p.y)*f))
      }
      guide.instanceMatrix.needsUpdate=true
    }
    lid.visible=shadow.visible=ready||flying
    const point=pose(s,i)
    lid.position.set(point.x,.1+point.height,point.y)
    lid.rotation.set(flying?point.height*.16:.3,d.age*.44+.5,flying?point.height*.075:0)
    shadow.position.set(point.x,.015,point.y)
    shadow.material.opacity=.5/(1+point.height)
  }
}

function create(scene:T.Scene){
  const target=table(scene)
  const kits=Array.from({length:4},()=>kit(scene))
  return (state:Arena)=>{
    const s=state as Toss
    cleared.value.set(11,1)
    target.position.set(s.target.x,.012,s.target.y)
    kits.forEach((draw,i)=>{draw(s,i)})
  }
}
function status(s:Arena,id:string,ended:boolean){
  if(ended)return 'Closest throw counts'
  const {left,age}=(s as Toss).discs[s.ants.findIndex(p=>p.id===id)]
  return age>=0?'In flight':left===1?'Last cap':left?left+' caps':'Done'
}
export default {create,status,wins:'Closest throw wins',best:true,
  tries:(s:Arena,id:string)=>[(s as Toss).discs[s.ants.findIndex(p=>p.id===id)].left,'throws'],
  move:'Aim',fixed:true,flick:true,backdropZ:-4.5,verb:'Hold, then release',distance:18,at:0,elevation:.7,levels:[0]}
