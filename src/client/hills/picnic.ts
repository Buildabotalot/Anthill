// A gingham cloth pulled over the mound, with lunch still on it.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, grains, leafShape, lump, pick, plant, sheet, soilMat, solo, stony, stream, tint, trio } from '../kit.ts'
import { heaped } from '../detail.ts'
import { floor, noise, skirt, speckle } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

export const berry=(()=>{
  const g=new T.LatheGeometry([[0,-1],[.22,-.93],[.5,-.6],[.72,-.12],[.78,.25],[.66,.52],[.35,.64],[0,.6]].map(q=>new T.Vector2(q[0],q[1])),20),parts=[dyed(g,()=>tint.set('#ffffff'))]
  for(let i=0;i<8;i++)parts.push(dyed(sheet(3,2,(u,t)=>[u*.13*(1-t),.62+.12*Math.sin(t*3),.08+.55*t]).rotateY(i*.785),()=>tint.set('#6f9a3c')))
  return mergeGeometries(parts)
})()
export const berryMat=clearView(plant('berry',.2,`
  vec2 seat=vec2(vUv.x*15.+.5*mod(floor(vUv.y*11.),2.),vUv.y*11.);float pip=length((fract(seat)-.5)*vec2(1.,1.5));
  if(c.r>.9)c=mix(vec3(.52,.055,.045),vec3(.66,.42,.12),smoothstep(.2,.1,pip));`,{vertexColors:true,roughness:.35}))
export const cookieGeo=(()=>{
  const g=lump(4,31,.16).scale(1,.2,1),parts=[dyed(g,()=>tint.set('#b8844a'))],r=stream(9),dough=g.getAttribute('position')
  // Chips sit in the dough, with only their tops showing.
  const top=(x:number,z:number)=>{let y=0,near=9;for(let i=0;i<dough.count;i++){const d=Math.hypot(dough.getX(i)-x,dough.getZ(i)-z);if(dough.getY(i)>0&&d<near){near=d;y=dough.getY(i)}}return y}
  for(let i=0;i<11;i++){
    const a=i*2.4,d=.82*Math.sqrt((i+.5)/11),x=d*Math.cos(a),z=d*Math.sin(a)
    parts.push(dyed(lump(3,40+i,.35).scale(.11,.075,.1).rotateY(r()*6).translate(x,top(x,z)+.02*r(),z),()=>tint.set('#3a2114')))
  }
  return mergeGeometries(parts.map(p=>{p.deleteAttribute('uv');return p}))
})()
export const cookieMat=clearView(stony('cookie',6,1,.55,1.3,.035,{vertexColors:true,roughness:.9}))
export const cube=new RoundedBoxGeometry(1,1,1,2,.07),sugarMat=clearView(stony('sugar',15,1,.72,1.1,.012,{color:'#e6e1d6',roughness:.55}))
export const steel=clearView(new T.MeshStandardMaterial({color:'#cfc8ba',metalness:.55,roughness:.34}))
export function fork(){
  const s=new T.Shape();s.moveTo(-.11,-2.4);s.lineTo(.11,-2.4);s.quadraticCurveTo(.2,-1,.09,.6);s.quadraticCurveTo(.42,.9,.42,1.4);s.lineTo(.4,2.4)
  for(const x of [.3,.17,.04,-.09,-.22]){s.lineTo(x,2.4);s.lineTo(x,1.35);if(x>-.2){s.lineTo(x-.05,1.35);s.lineTo(x-.05,2.4)}}
  s.lineTo(-.3,1.35);s.lineTo(-.3,2.4);s.lineTo(-.4,2.4);s.lineTo(-.42,1.4);s.quadraticCurveTo(-.42,.9,-.09,.6);s.quadraticCurveTo(-.2,-1,-.11,-2.4)
  const g=new T.ExtrudeGeometry(s,{depth:.04,bevelSize:.02,bevelThickness:.02,bevelSegments:1}).rotateX(-Math.PI/2),w=g.getAttribute('position')
  for(let i=0;i<w.count;i++)w.setY(i,w.getY(i)+.1+.05*Math.sin(w.getZ(i)*1.4))
  g.computeVertexNormals()
  return g
}
// Someone has had a bite. It leaves the marks of teeth, and the softer a layer is, the further it was pulled out.
const mouth=new T.Vector2(24.36,-16.5),lunch=new T.Vector2(24.75,-17.75)
const spot2=(v:T.Vector2)=>`vec2(${v.x.toFixed(3)},${v.y.toFixed(3)})`
const bite=`
  float bite(vec2 d,float y){
    float a=atan(-d.x,-d.y),bread=y<.62||y>1.2?1.:0.;
    return .86-.05*abs(sin(a*7.+.5*speckle(vec2(a*2.,3.))))-.05*(1.-bread)+.06*(speckle(vec2(a*7.,y*6.))-.5)+.03*(speckle(vec2(a*23.,y*19.))-.5)-(y>.9&&y<1.?.05:0.);
  }`
export function bitten<M extends T.Material>(m:M){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'bite'
  m.onBeforeCompile=(s,r)=>{
    before.call(m,s,r)
    s.fragmentShader=s.fragmentShader.replace('void main() {',(s.fragmentShader.includes('float speckle(')?'':speckle)+bite+'void main() {')
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      {vec2 d=vWhere.xz-${spot2(mouth)};if(length(d)<1.2&&length(d)<bite(d,vWhere.y))discard;}`)
  }
  return m
}
// What the bite shows, painted by height: airy bread, coarse meat, smooth cheese, wet tomato and thin lettuce.
const inside=clearView(stony('inside',9,1,.9,1.1,.012,{side:T.BackSide,roughness:.9},`
  float y=vWhere.y+.05*(speckle(vWhere.xz*3.)-.5);vec2 from=vWhere.xz-${spot2(mouth)};
  vec2 face=vec2(atan(-from.x,-from.y)*.86,vWhere.y);vec2 fx=dFdx(face),fy=dFdy(face);float pixel=length(fwidth(vWhere)),close=1.-smoothstep(.01,.03,pixel);
  bool bread=y<.62||y>1.2;
  // How far in from the crust.
  float rim=(y<.62?1.13*pow(max(0.,1.-pow(abs(vWhere.y-.33)/.32,2.6)),.5):vWhere.y<1.2?1.05:1.15*sqrt(max(0.,1.-pow((vWhere.y-1.5)/.95,2.))))-length(vWhere.xz-${spot2(lunch)});
  if(rim<0.)discard;
  vec3 c;
  if(bread){
    // Bubbles, stretched sideways, bigger in the middle. The walls between them catch the light.
    vec4 b=heaped(face*vec2(12.,19.),0.,fx*vec2(12.,19.),fy*vec2(12.,19.)),fine_=heaped(face*vec2(34.,48.)+5.,0.,fx*vec2(34.,48.),fy*vec2(34.,48.));
    float hole=smoothstep(.25,.75,b.z)*step(b.w,.55),pit=smoothstep(.2,.7,fine_.z)*step(fine_.w,.6)*close;
    c=mix(vec3(1.05,.80,.46),vec3(.52,.33,.15),.75*hole)*(1.-.25*pit)*(.88+.24*speckle(face*7.));shape-=hole*.9+pit*.35;
    c=mix(c,vec3(.36,.17,.055),smoothstep(.055,.015,rim+.02*speckle(face*20.)));
  }else if(y<.885){
    vec4 g=heaped(face*vec2(20.,24.),.2,fx*vec2(20.,24.),fy*vec2(20.,24.)),f=heaped(face*vec2(52.,60.)+3.,.2,fx*vec2(52.,60.),fy*vec2(52.,60.));
    c=mix(vec3(.17,.075,.045),vec3(.30,.14,.09),g.w)*(.55+.6*clamp(g.z,0.,1.))*(1.-.35*close*(1.-clamp(f.z*1.4,0.,1.)));shape+=g.z*.8+f.z*.25*close;
    c=mix(c,vec3(.085,.04,.024),smoothstep(.09,.02,min(rim,min(y-.62,.885-y)*1.6)));
    wet_=.55*step(.55,speckle(face*16.));
  }else if(y<1.){c=vec3(.78,.40,.055)*(.84+.3*speckle(face*vec2(3.,9.)));shape+=.3*speckle(face*vec2(9.,30.));wet_=.35;}
  else if(y<1.14){
    // Seeds sit in jelly between the paler walls.
    float wall=smoothstep(.3,.42,abs(fract(face.x*1.7+.35*speckle(face*3.))-.5)),skin=smoothstep(.035,.01,min(y-1.,1.14-y));vec4 seed=heaped(face*vec2(24.,20.)+.4*speckle(face*30.),0.,fx*vec2(24.,20.),fy*vec2(24.,20.));
    c=mix(vec3(.34,.022,.008),vec3(.50,.085,.04),max(wall,skin))*(.75+.5*speckle(face*vec2(11.,17.)));
    float pip=(1.-wall)*(1.-skin)*smoothstep(.45,.62,seed.z)*step(seed.w,.24);c=mix(c,vec3(.50,.27,.09)*(.7+.5*seed.z),pip*.85);shape+=pip*.6+.4*speckle(face*21.);wet_=.8;
  }else{float leaf=.5+.5*sin((y+.03*sin(face.x*22.))*170.);c=mix(vec3(.10,.17,.03),vec3(.42,.52,.16),leaf);shape+=leaf;wet_=.4;}
  diffuseColor.rgb=c*(.7+.3*smoothstep(0.,.05,abs(y-.62))*smoothstep(0.,.05,abs(y-1.2)));`,heaped+bite+'float wet_=0.;'))
{
  const before=inside.onBeforeCompile
  inside.onBeforeCompile=(s,r)=>{
    before.call(inside,s,r)
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+speckle+bite)
      .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.xz=normalize(position.xz)*(bite(position.xz,position.y+modelMatrix[3].y)-.006);')
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12,wet_);')
  }
}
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
  put('plate',rim,clearView(stony('plate',4,1,.94,1.02,.001,{color:'#cfc9bb',side:T.DoubleSide,roughness:.85})),px,.03,pz,1,[0,0,0],1.7,.3)
  solo(scene,new T.CylinderGeometry(1,1,2.3,150,70,true),inside,mouth.x,1.25,mouth.y).castShadow=false
  const bun=scan('bun'),roll=scan('roll'),slab=bitten(clearView(stony('filling',5,1,.85,1.1,.012,{roughness:.5,vertexColors:true},`
    // The meat is coarse and seared. Cheese and tomato are smooth.
    if(vColor.r<.3){vec2 at=vec2(atan(vSpot.x,vSpot.z)*5.4,vSpot.y);vec4 g=heaped(at/.42,.2),f=heaped(at/.15,.2);diffuseColor.rgb*=(.35+.8*g.z)*(.6+.6*f.z)*(.7+.6*g.w);shape+=g.z*1.2+f.z*.3;}`,heaped)));bitten(bun.material);bitten(roll.material)
  put('sandwich',roll.geometry,roll.material,px,.1,pz,.86,[0,.4,0],1.1,1.4).scale.y=.42
  const cheese=new T.BoxGeometry(2.1,.09,2.1,8,1,8),q=cheese.getAttribute('position')
  for(let i=0;i<q.count;i++)q.setY(i,q.getY(i)-.28*Math.max(0,Math.hypot(q.getX(i),q.getZ(i))-.95))
  put('sandwich',mergeGeometries([dyed(cheese,()=>tint.set('#d9a33c')),dyed(new T.CylinderGeometry(1.08,1.12,.24,28).translate(.05,-.2,0),()=>tint.set('#6b4128')),dyed(new T.CylinderGeometry(.62,.62,.12,24).translate(-.45,.13,.3),()=>tint.set('#a8392a')),dyed(new T.CylinderGeometry(.6,.6,.12,24).translate(.5,.14,-.25),()=>tint.set('#a8392a'))]),slab,px,.95,pz,1,[0,.6,0],1.1,1)
  for(let i=0;i<7;i++){const a=i*.9;put('lettuce',leafShape(0,.5),salad2,px+.85*Math.sin(a),1.12,pz+.85*Math.cos(a),.95,[.35,a,0],.4,.3)}
  put('sandwich',bun.geometry,bun.material,px+.1,1.12,pz+.02,.88,[.1,1,-.09],1.1,1.4)

  // Crumbs lie around everything that has been eaten.
  const crumbs=trio(grains,soilMat,false)
  for(const [x,z,n,wide] of [[px,pz,46,1.7],[11.6,-17,34,1.5],[18.6,-17.1,26,.9]])for(let i=0;i<n;i++){
    const a=r()*6.283,d=wide*(.5+.9*r()),k=.015+.03*r()**2,cx=x+d*Math.sin(a),cz=z+d*Math.cos(a)
    crumbs.add(r,cx,floor(cx,cz)+.05,cz,k,k*.8,k,r()*6,r()*6,0,pick(r,['#c79350','#dcb277','#a8743a']))
  }
  crumbs.build(scene)
  const croissant=scan('croissant');put('croissant',croissant.geometry,croissant.material,11.3,.02,-17.6,.78,[0,.7,0],1.5,1.2)
  const cookies=new Field(cookieGeo,cookieMat)
  const berries=new Field(berry,berryMat),sugar=new Field(cube,sugarMat)
  const add=(kind:string,f:Field,deg:number,d:number,k:number,lift:number,turn:[number,number,number],top:number,color='#ffffff')=>{
    const p=polar('p',deg,d);if(note('p',kind,p.x,p.z,k,p.y+lift+top))f.add(p.x,p.y+lift,p.z,k,k,k,...turn,color)
  }
  add('cookie',cookies,172,6.05,.78,.16,[0,1,0],.2);add('cookie',cookies,184,5.75,.78,.62,[.95,3.2,0],.7);add('cookie',cookies,128,3.4,.6,.12,[0,2,0],.2);add('cookie',cookies,60,6.05,.72,.15,[0,0,0],.2)
  for(const [deg,d] of [[108,6],[117,6.2],[112,5.6],[205,6],[212,6.3],[232,3.35],[158,3.3],[86,6.2]])add('strawberry',berries,deg,d,.42,.33,[1.3+.5*r(),r()*6.3,0],.5)
  // Sugar cubes spill in two loose heaps, none inside another.
  const cubes:number[][]=[]
  for(let i=0;i<90;i++){
    const far=i%3===0,deg=(far?238:148)+(far?28:22)*(r()+r()-1),d=5.75+1.05*r(),p=polar('p',deg,d),k=.4
    if(cubes.some(c=>Math.hypot(c[0]-p.x,c[1]-p.z)<k*1.25))continue
    cubes.push([p.x,p.z]);add('sugar cube',sugar,deg,d,k,k*.5,[0,r()*6,0],.2)
  }
  for(const [deg,d] of [[146,6.2],[143,6.4],[150,6.3]])add('sugar cube',sugar,deg,d,.4,.6,[0,r()*6,0],.2)
  for(const f of [cookies,berries,sugar])f.build(scene)

  put('fork',fork(),steel,21.3,.02,-18.7,.8,[0,-1.25,0],.4,.25)
}
const salad2=bitten(clearView(plant('leafy',.6,'c*=.75+.4*t;',{color:'#7fa63f',roughness:.5})))
