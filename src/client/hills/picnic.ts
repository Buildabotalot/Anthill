// A gingham cloth pulled over the mound, with lunch still on it.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, leafShape, lump, plant, sheet, solo, stony, stream, tint } from '../kit.ts'
import { noise, skirt } from '../terrain.ts'
import { salad } from './garden.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

const berry=(()=>{
  const g=new T.LatheGeometry([[0,-1],[.22,-.93],[.5,-.6],[.72,-.12],[.78,.25],[.66,.52],[.35,.64],[0,.6]].map(q=>new T.Vector2(q[0],q[1])),20),parts=[dyed(g,()=>tint.set('#ffffff'))]
  for(let i=0;i<8;i++)parts.push(dyed(sheet(3,2,(u,t)=>[u*.13*(1-t),.62+.12*Math.sin(t*3),.08+.55*t]).rotateY(i*.785),()=>tint.set('#6f9a3c')))
  return mergeGeometries(parts)
})()
const berryMat=clearView(plant('berry',.2,`
  vec2 seat=vec2(vUv.x*15.+.5*mod(floor(vUv.y*11.),2.),vUv.y*11.);float pip=length((fract(seat)-.5)*vec2(1.,1.5));
  if(c.r>.9)c=mix(vec3(.52,.055,.045),vec3(.66,.42,.12),smoothstep(.2,.1,pip));`,{vertexColors:true,roughness:.35}))
const cookieGeo=(()=>{
  const g=lump(4,31,.16).scale(1,.2,1),parts=[dyed(g,()=>tint.set('#b8844a'))],r=stream(9)
  for(let i=0;i<11;i++){const a=i*2.4,d=.82*Math.sqrt((i+.5)/11);parts.push(dyed(lump(1,40+i,.5).scale(.11,.08,.1).rotateY(r()*6).translate(d*Math.cos(a),.17+.03*r(),d*Math.sin(a)),()=>tint.set('#3a2114')))}
  return mergeGeometries(parts.map(p=>{p.deleteAttribute('uv');return p}))
})()
export function picnic(scene:T.Object3D){
  // The corners of the cloth lie flat on the lawn.
  scene.add(skirt('p',8.7,(x,z)=>{
    const d=Math.hypot(x,z),out=Math.max(Math.abs(x),Math.abs(z))/8.7,wave=1+.018*Math.sin(x*1.9+z*1.3)*out**6
    return d<7.3?undefined:[x*wave,.014+.034*noise(x*1.1+4,z*1.1)*(out>.97?.3:1),z*wave]
  }))
  const r=stream(88),put=(kind:string,g:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,k:number,turn:[number,number,number],size:number,top:number)=>{
    const o=solo(scene,g,m,x,y,z);o.scale.setScalar(k);o.rotation.set(...turn,'YXZ')
    if(!note('p',kind,x,z,size,y+top))console.warn('blocked',kind,x,z)
    return o
  }
  // Lunch sits on a paper plate in the far corner.
  const px=24.75,pz=-17.75,rim=new T.LatheGeometry([[0,.06],[1.2,.06],[1.3,.1],[1.85,.3],[1.87,.27],[1.3,.04],[0,.02]].map(q=>new T.Vector2(q[0],q[1])),72),v=rim.getAttribute('position')
  for(let i=0;i<v.count;i++){const d=Math.hypot(v.getX(i),v.getZ(i));if(d>1.25)v.setY(i,v.getY(i)+.03*Math.sin(Math.atan2(v.getZ(i),v.getX(i))*36)*(d-1.25)/.6)}
  rim.computeVertexNormals()
  put('plate',rim,clearView(stony('plate',4,1,.94,1.02,.001,{color:'#e9e4d8',side:T.DoubleSide,roughness:.8})),px,.03,pz,1,[0,0,0],1.7,.3)
  const bun=scan('bun'),roll=scan('roll'),slab=clearView(stony('filling',5,1,.85,1.1,.003,{roughness:.5,vertexColors:true}))
  put('sandwich',roll.geometry,roll.material,px,.1,pz,.86,[0,.4,0],1.1,1.4).scale.y=.42
  const cheese=new T.BoxGeometry(2.1,.09,2.1,8,1,8),q=cheese.getAttribute('position')
  for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)-.28*Math.max(0,Math.hypot(q.getX(i),q.getZ(i))-.95))
  put('sandwich',mergeGeometries([dyed(cheese,()=>tint.set('#d9a33c')),dyed(new T.CylinderGeometry(1.08,1.12,.24,28).translate(.05,-.2,0),()=>tint.set('#6b4128')),dyed(new T.CylinderGeometry(.62,.62,.12,24).translate(-.45,.13,.3),()=>tint.set('#a8392a')),dyed(new T.CylinderGeometry(.6,.6,.12,24).translate(.5,.14,-.25),()=>tint.set('#a8392a'))]),slab,px,.95,pz,1,[0,.6,0],1.1,1)
  for(let i=0;i<7;i++){const a=i*.9;put('lettuce',leafShape(0,.5),salad2,px+.85*Math.sin(a),1.12,pz+.85*Math.cos(a),.95,[.35,a,0],.4,.3)}
  put('sandwich',bun.geometry,bun.material,px+.1,1.12,pz+.02,.88,[.1,1,-.09],1.1,1.4)

  const croissant=scan('croissant');put('croissant',croissant.geometry,croissant.material,11.3,.02,-17.6,.78,[0,.7,0],1.5,1.2)
  const cookies=new Field(cookieGeo,clearView(stony('cookie',5,1,.7,1.2,.012,{vertexColors:true,roughness:.9})))
  const berries=new Field(berry,berryMat),sugar=new Field(new T.BoxGeometry(1,1,1,1,1,1),clearView(stony('sugar',9,1,.86,1.06,.01,{color:'#f4f1ea',roughness:.7})))
  const add=(kind:string,f:Field,deg:number,d:number,k:number,lift:number,turn:[number,number,number],top:number,color='#ffffff')=>{
    const p=polar('p',deg,d);if(note('p',kind,p.x,p.z,k,p.y+lift+top))f.add(p.x,p.y+lift,p.z,k,k,k,...turn,color)
  }
  add('cookie',cookies,172,6.05,.78,.16,[0,1,0],.2);add('cookie',cookies,184,5.75,.78,.62,[.95,3.2,0],.7);add('cookie',cookies,128,3.4,.6,.12,[0,2,0],.2);add('cookie',cookies,60,6.05,.72,.15,[0,0,0],.2)
  for(const [deg,d] of [[108,6],[117,6.2],[112,5.6],[205,6],[212,6.3],[232,3.35],[158,3.3],[86,6.2]])add('strawberry',berries,deg,d,.42,.33,[1.3+.5*r(),r()*6.3,0],.5)
  // Sugar cubes spill in two loose heaps, none inside another.
  const cubes:number[][]=[]
  for(let i=0;i<90;i++){
    const far=i%3===0,deg=(far?238:146)+30*(r()+r()-1),d=5.75+1.05*r(),p=polar('p',deg,d),k=.4
    if(cubes.some(c=>Math.hypot(c[0]-p.x,c[1]-p.z)<k*1.25))continue
    cubes.push([p.x,p.z]);add('sugar cube',sugar,deg,d,k,k*.5,[0,r()*6,0],.2)
  }
  for(const [deg,d,lean] of [[146,6.2,.5],[143,6.4,0],[150,6.3,.8]])add('sugar cube',sugar,deg,d,.4,.58,[lean,r()*6,0],.2)
  for(const f of [cookies,berries,sugar])f.build(scene)

  const s=new T.Shape();s.moveTo(-.11,-2.4);s.lineTo(.11,-2.4);s.quadraticCurveTo(.2,-1,.09,.6);s.quadraticCurveTo(.42,.9,.42,1.4);s.lineTo(.4,2.4)
  for(const x of [.3,.17,.04,-.09,-.22]){s.lineTo(x,2.4);s.lineTo(x,1.35);if(x>-.2){s.lineTo(x-.05,1.35);s.lineTo(x-.05,2.4)}}
  s.lineTo(-.3,1.35);s.lineTo(-.3,2.4);s.lineTo(-.4,2.4);s.lineTo(-.42,1.4);s.quadraticCurveTo(-.42,.9,-.09,.6);s.quadraticCurveTo(-.2,-1,-.11,-2.4)
  const fork=new T.ExtrudeGeometry(s,{depth:.04,bevelSize:.02,bevelThickness:.02,bevelSegments:1}).rotateX(-Math.PI/2),w=fork.getAttribute('position')
  for(let i=0;i<w.count;i++)w.setY(i,w.getY(i)+.1+.05*Math.sin(w.getZ(i)*1.4))
  fork.computeVertexNormals()
  put('fork',fork,clearView(new T.MeshStandardMaterial({color:'#cfc8ba',metalness:.55,roughness:.34})),21.3,.02,-18.7,.8,[0,-1.25,0],.4,.25)
}
const salad2=clearView(plant('leafy',.6,'c*=.75+.4*t;',{color:'#7fa63f',roughness:.5}))
