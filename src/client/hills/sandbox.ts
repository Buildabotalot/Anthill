// Sandcastles from a toy bucket, in a wooden box.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, Field, leafMat, leafShape, sheet, solo, stony, stream, tube } from '../kit.ts'
import { heaped, sandy } from '../detail.ts'
import { fade, floor, noise, plank, skirt } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

// Damp sand, packed in a bucket and drying from the top down. It's made of the same grains as the sand around it.
export const packed=clearView(stony('packed sand',7,1,.8,1.18,.006,{color:'#c69d66'},`
  // Grains are laid on from whichever side a face looks to, with a ragged seam between.
  vec3 at=vSpot/7.,face=abs(normalize(cross(dFdx(vWhere),dFdy(vWhere))))+.25*speckle(at.xz*40.+at.y*31.)*vec3(1.,-1.,0.);
  vec3 ax=dFdx(at),ay=dFdy(at);mat3 pickd=face.y>max(face.x,face.z)?mat3(at.x,at.z,0.,ax.x,ax.z,0.,ay.x,ay.z,0.):face.x>face.z?mat3(at.z+7.,at.y,0.,ax.z,ax.y,0.,ay.z,ay.y,0.):mat3(at.x+3.,at.y,0.,ax.x,ax.y,0.,ay.x,ay.y,0.);
  vec2 lean=vec2(0.),flat_=pickd[0].xy;float glint=0.,tall=0.;
  sandy(flat_,pickd[1].xy,pickd[2].xy,length(abs(ax)+abs(ay)),diffuseColor.rgb,lean,glint,tall);
  diffuseColor.rgb*=mix(.62,1.,smoothstep(.05,1.1,at.y+.7*(speckle(flat_*2.)-.5)))*(1.-.1*smoothstep(.35,.65,speckle(vec2((at.x+at.z)*.6,at.y*9.))));
  shape+=tall*1.1;`,heaped+sandy))
// What a bucket leaves behind: sloping sides, a stepped rim and square battlements molded in one piece with it.
// Corners have crumbled, a tooth or two has broken off, and loose sand has slid down around the foot, which meets the ground.
export function tower(px:number,pz:number,y0:number,r:number,h:number,seed:number,turn:number,teeth=7,land=floor){
  const chewed=(i:number)=>{const n=noise(i*7.3+seed,seed*1.7);return n>.74?.25+n*.4:.86+.2*n}
  const out=[[1.62,-.02],[1.36,.05],[1.15,.13],[1.05,.2],[.98,.36],[.94,.58],[.94,.61],[1.03,.635],[1.05,.66],[1.03,.8]]
  const wall=sheet(46,196,(u,t)=>{
    const a=u*Math.PI,tooth=((a+turn)/6.2832+1)*teeth,i=Math.floor(tooth),f=Math.abs(tooth-i-.5),up=fade(.3,.245,f+.05*(noise(a*9+seed,seed)-.5))*chewed(i%teeth)
    const top=h*(.81+.2*up),wob=(k:number,v:number)=>noise(Math.cos(a)*k+seed,Math.sin(a)*k+v)-.5
    let d:number,y:number
    if(t<.74){
      const s=t/.74*(out.length-1),j=Math.min(out.length-2,Math.floor(s)),m=s-j
      d=out[j][0]+(out[j+1][0]-out[j][0])*m;y=h*(out[j][1]+(out[j+1][1]-out[j][1])*m)
      if(j===out.length-2)y=h*.66+(top-h*.66)*m
    }else if(t<.88){const m=(t-.74)/.14;d=1.03-.3*m;y=top+.012*h*Math.sin(m*Math.PI)}
    else{const m=(t-.88)/.12;d=.73-.02*m;y=top+(h*.78-top)*m}
    // Edges are worn round and the sides are pitted.
    const edge=y>h*.7?fade(.16,.3,f)*fade(.4,.28,f):0
    d*=1+.05*wob(1.6,y*1.3)+.035*wob(6,y*5)+.014*wob(19,y*17);d-=.05*edge*fade(.8,1,y/h)
    y+=h*.035*wob(8,seed)*fade(.7,.9,y/h)
    const x=r*d*Math.sin(a),z=r*d*Math.cos(a),foot=fade(1.12,1.55,d)
    return [x,y*(1-foot)+foot*(land(px+x,pz+z)-y0+.02*(1-t*20)),z]
  })
  const top=new T.CircleGeometry(r*.76,40,0,6.2832).rotateX(-Math.PI/2),q=top.getAttribute('position')
  for(let i=0;i<q.count;i++)q.setY(i,h*(.785-.05*Math.hypot(q.getX(i),q.getZ(i))/r+.03*noise(q.getX(i)*5+seed,q.getZ(i)*5)))
  top.computeVertexNormals()
  return mergeGeometries([wall.toNonIndexed(),top.toNonIndexed()])
}
export const plastic=clearView(stony('toy',5,1,.9,1.05,.002,{color:'#cf7f86',roughness:.38}))
export function spade(){
  const blade=new T.Shape();blade.moveTo(-.62,0);blade.lineTo(.62,0);blade.lineTo(.6,-1.1);blade.quadraticCurveTo(.4,-1.75,0,-1.9);blade.quadraticCurveTo(-.4,-1.75,-.6,-1.1)
  const dish=new T.ExtrudeGeometry(blade,{depth:.07,bevelSize:.04,bevelThickness:.03,bevelSegments:2}),q=dish.getAttribute('position')
  for(let i=0;i<q.count;i++)q.setZ(i,q.getZ(i)+.3*q.getX(i)**2)
  dish.computeVertexNormals()
  return mergeGeometries([dish,new T.CylinderGeometry(.13,.15,3,14).translate(0,1.45,.05).toNonIndexed(),new T.TorusGeometry(.42,.12,10,24).scale(1.1,.8,1).translate(0,3.25,.05).toNonIndexed()])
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
    solo(scene,tower(p.x,p.z,p.y-.1,size,tall+.1,deg,r()*6),packed,p.x,p.y-.1,p.z)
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
  const at=polar('s',104,6.4),t=solo(scene,spade(),plastic,at.x,at.y+1,at.z);t.rotation.set(-.3,.25,.12)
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
