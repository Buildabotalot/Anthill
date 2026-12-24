// Sandcastles from a toy bucket, in a wooden box.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, Field, leafMat, leafShape, solo, stony, stream, tube } from '../kit.ts'
import { noise, plank, skirt } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

const packed=clearView(stony('packed sand',16,1,.72,1.22,.006,{color:'#c69d66'}))
// What a bucket leaves behind: straight sides, a stepped rim and battlements, crumbling at the edges.
function tower(r:number,h:number,seed:number,teeth=7){
  const wall=new T.LatheGeometry([[r*1.5,0],[r*1.22,h*.05],[r*1.03,h*.12],[r*.93,h*.62],[r*1.03,h*.65],[r*1.01,h*.8],[r*.98,h*.81],[r*.72,h*.8],[0,h*.78]].map(q=>new T.Vector2(q[0],q[1])),40)
  const parts=[wall]
  for(let i=0;i<teeth;i++){
    const w=r*2.4/teeth,b=new T.BoxGeometry(w,h*.22,r*.3,3,2,2);b.translate(0,h*.89,r*.85).rotateY(i*6.283/teeth);parts.push(b as unknown as T.LatheGeometry)
  }
  const g=mergeGeometries(parts),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.05*r;p.setXYZ(i,x+k*(noise(x*4+seed,y*4+z*3)-.5),y-(y>h*.8?.1*h*noise(x*3+seed,z*3):0),z+k*(noise(z*4+seed,y*4+x*3)-.5))}
  g.computeVertexNormals()
  return g
}
export function sandbox(scene:T.Object3D){
  // Sand fills the corner of the box and spills out ragged on the lawn side.
  scene.add(skirt('s',10.2,(x,z)=>{
    const d=Math.hypot(x,z),far=9+1.5*noise(x*.8+3,z*.8)-.7
    if(d<7.3||!(x>1&&z>1)&&d>far)return
    return [x,.015+.033*noise(x*1.3,z*1.3+8)*(d>far-.4?.5:1),z]
  }))
  const r=stream(71),build=(deg:number,d:number,size:number,tall:number)=>{
    const p=polar('s',deg,d);if(!note('s','castle',p.x,p.z,size,p.y+tall)){console.warn('blocked castle',deg,d);return p}
    solo(scene,tower(size,tall+.1,deg),packed,p.x,p.y-.1,p.z).rotation.y=r()*6
    return p
  }
  const keep=build(44,10.3,1.45,3.3);build(62,9.9,.85,2.1);build(27,9.9,.85,2.1)
  build(20,6.05,.72,1.7);build(-8,6.05,.66,1.4);build(47,6.05,.7,1.6);build(8,3.3,.5,1.1)
  // A twig with a leaf for a flag.
  const pole=solo(scene,tube(6,6,t=>[.05*Math.sin(t*4),t*2.4,0,.05-.02*t]),clearView(stony('pole',6,.3,.6,1.3,.003,{color:'#7a5736'})),keep.x,keep.y+2.4,keep.z)
  const flag=new Field(leafShape(0,.5),leafMat);flag.add(pole.position.x+.55,keep.y+4.35,keep.z,1.3,1,1.2,1.5,0,1.57,'#6f8f35');flag.build(scene)
  const shell=scan('shell'),s=polar('s',74,6.1),o=solo(scene,shell.geometry,shell.material,s.x,s.y,s.z);o.scale.setScalar(.55);o.rotation.y=.5
  note('s','shell',s.x,s.z,.9,s.y+.7)

  // A toy spade, left standing.
  const plastic=clearView(stony('toy',5,1,.9,1.05,.002,{color:'#cf7f86',roughness:.38}))
  const blade=new T.Shape();blade.moveTo(-.62,0);blade.lineTo(.62,0);blade.lineTo(.6,-1.1);blade.quadraticCurveTo(.4,-1.75,0,-1.9);blade.quadraticCurveTo(-.4,-1.75,-.6,-1.1)
  const dish=new T.ExtrudeGeometry(blade,{depth:.07,bevelSize:.04,bevelThickness:.03,bevelSegments:2}),q=dish.getAttribute('position')
  for(let i=0;i<q.count;i++)q.setZ(i,q.getZ(i)+.3*q.getX(i)**2)
  dish.computeVertexNormals()
  const spade=mergeGeometries([dish,new T.CylinderGeometry(.13,.15,3,14).translate(0,1.45,.05).toNonIndexed(),new T.TorusGeometry(.42,.12,10,24).scale(1.1,.8,1).translate(0,3.25,.05).toNonIndexed()])
  const at=polar('s',104,6.4),t=solo(scene,spade,plastic,at.x,at.y+1,at.z);t.rotation.set(-.3,.25,.12)
  if(!note('s','spade',at.x,at.z,.6,at.y+4.6))console.warn('blocked spade')

  const wood=clearView(plank.clone())
  const board=(x:number,z:number,long:number,along:boolean,high:number)=>{
    const g=new T.BoxGeometry(along?long:.5,high,along?.5:long,along?12:1,2,along?1:12),uv=g.getAttribute('uv'),p=g.getAttribute('position'),n=g.getAttribute('normal')
    for(let i=0;i<uv.count;i++){const l=along?p.getX(i):p.getZ(i),c=Math.abs(n.getY(i))>.5?(along?p.getZ(i):p.getX(i)):p.getY(i);uv.setXY(i,c*1.1+x,l*.5+z)}
    solo(scene,g,wood,x,high/2-.1,z)
  }
  board(28.35,11.8,19.4,false,1.5);board(20.6,21.3,15.1,true,1.5);board(28.35,21.3,.62,true,1.75)
  note('s','frame',28.35,11.8,.3,1.4)
}
