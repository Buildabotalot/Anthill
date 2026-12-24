// Round stone tiers holding shallow water.
import * as T from 'three'
import { clearView, Field, leafMat, leafShape, lump, pick, plant, sheet, solo, stony, stream, trio, wind } from '../kit.ts'
import { fade, noise, speckle, trail } from '../terrain.ts'
import { clear, note, polar, stoneTones } from './place.ts'
import { hills } from '../../sim/board.ts'

const curbMat=clearView(stony('curb',3,1,.6,1.25,.02,{color:'#ffffff'}))
const block=(()=>{const g=new T.BoxGeometry(1,1,1,4,2,2),p=g.getAttribute('position');for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=1-.09*(Math.abs(x)>.49?1:0)*(Math.abs(y)>.49||Math.abs(z)>.49?1:0)-.05*noise(x*4+y*3,z*4);p.setXYZ(i,x,y*k,z*k)}g.computeVertexNormals();return g})()
// The water is a few millimeters deep, so an ant can wade it. It thins to nothing beside the paths.
const water=new T.MeshStandardMaterial({color:'#5f9fae',roughness:.03,metalness:0,transparent:true,envMapIntensity:1.7,depthWrite:false})
water.onBeforeCompile=s=>{
  s.uniforms.wind=wind
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute float deep;varying float vDeep;varying vec3 vAt;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvDeep=deep;vAt=(modelMatrix*vec4(position,1.)).xyz;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vDeep;varying vec3 vAt;uniform float wind;${speckle}
    float swell(vec2 p){return speckle(p*2.1+wind*.22)+.5*speckle(p*4.7-wind*.31);}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      float shore=vDeep+.16*(speckle(vAt.xz*3.)-.5);
      diffuseColor.a=smoothstep(.1,.24,shore)*(.6+.22*smoothstep(.3,.9,shore));
      // Looking straight down you see the lit bottom. Looking along it you see the garden in it.
      float down=abs(normalize(cameraPosition-vAt).y);
      diffuseColor.rgb*=mix(vec3(.16,.2,.17),vec3(1.),smoothstep(.3,.8,down))*mix(vec3(.75,.8,.62),vec3(1.),smoothstep(.2,.8,shore));
      diffuseColor.a=max(diffuseColor.a,.92*smoothstep(.55,.12,down)*smoothstep(.1,.24,shore));`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {float e=.05,h=swell(vAt.xz);normal=normalize(normal+.3*(viewMatrix*vec4(h-swell(vAt.xz+vec2(e,0.)),0.,h-swell(vAt.xz+vec2(0.,e)),0.)).xyz/e*.12);}`)
}
export function birdbath(scene:T.Object3D){
  const r=stream(23),h=hills.b,curbs=new Field(block,curbMat)
  for(const [from,to,level] of [[2.5,3.93,2.45],[5.33,6.62,1.04]]){
    const g=new T.RingGeometry(from,to,170,8).rotateX(-Math.PI/2),p=g.getAttribute('position'),deep=new Float32Array(p.count)
    for(let i=0;i<p.count;i++)deep[i]=fade(.12,.75,trail(p.getX(i)+h.x,p.getZ(i)+h.z))
    g.setAttribute('deep',new T.BufferAttribute(deep,1))
    const m=new T.Mesh(g,water);m.position.set(h.x,level,h.z);m.receiveShadow=true;m.renderOrder=-1;scene.add(m)
    // A low curb keeps the water in, open wherever a path crosses.
    for(let deg=0;deg<360;){
      const len=.62+.3*r(),step=len/to*57.3,q=polar('b',deg+step/2,to+.07)
      if(trail(q.x,q.z)>len*.5)curbs.add(q.x,level+.02,q.z,len*.96,.34+.06*r(),.3+.04*r(),.05*(r()-.5),q.a,.04*(r()-.5),pick(r,['#8d8d86','#9b9a92','#7f807a','#a5a399']))
      deg+=step
    }
  }
  curbs.build(scene)
  const pebbles=trio([1,2,3].map(s=>lump(2,s+60,.35)),clearView(stony('pebble',2.2,1,.6,1.35,.02,{roughness:.45})))
  for(let i=0;i<150;i++){
    const ring=r(),d=ring<.4?(r()<.5?5.45:6.42)+.1*r():ring<.6?2.6+1.2*r():8+1.5*r()**2,p=polar('b',360*r(),d),k=d>7.9?.12+.34*r()**2:d>5?.05+.06*r():.08+.16*r()
    if(clear(p.x,p.z)>k*.8&&note('b','pebble',p.x,p.z,k,p.y+k))pebbles.add(r,p.x,p.y+k*.25,p.z,k,k*.62,k*(.8+.4*r()),r()*.4,r()*6.3,r()*.4,pick(r,stoneTones))
  }
  pebbles.build(scene)
  // A feather and a leaf float on the upper ring, clear of the paths.
  const quill=sheet(26,8,(u,t)=>{
    const w=(t<.16?.012+.05*t:.3*Math.sin(Math.PI*Math.min(1,.12+(t-.16)*1.02))**.6)*(u<0?.75:1)
    return [u*w+.16*Math.sin(t*2.6),.04+.16*(t-.45)**2+.05*u*u,(t-.5)*3.2+Math.abs(u)*w*.55]
  })
  const vane=clearView(plant('feather',.35,`
    float barb=.5+.5*sin((t*3.2+side*.35)*130.),near=1.-smoothstep(.3,.9,fwidth(t*3.2*20.));
    c=mix(c,vec3(.17,.19,.22),smoothstep(.45,.6,fract(t*6.+side*.3))*.75*step(.18,t));
    c*=1.-.25*barb*near;c=mix(c,vec3(.8,.74,.62),smoothstep(.09,.03,side)*.9);`,{color:'#cfd3d4',roughness:.6}))
  const f=polar('b',44,3.2),q=solo(scene,quill,vane,f.x,f.y+.08,f.z);q.rotation.y=f.a+1.75
  note('b','feather',f.x,f.z,.5,f.y+.28)
  const l=polar('b',-46,3.22),leaf=new Field(leafShape(0,.35),leafMat);leaf.add(l.x,l.y+.1,l.z,1.25,.7,1.15,0,2,0,'#8a9a3c');leaf.build(scene)
  note('b','leaf',l.x,l.z,.6,l.y+.28)
}
