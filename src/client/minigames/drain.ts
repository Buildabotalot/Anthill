// A painted downspout with its front cut away. It's clogged at the bottom, so the rain backs up.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { heaped, pieces } from '../detail.ts'
import { clods, dyed, Field, leafMat, leaves, lump, paper, pick, sheet, solo, soilMat, spoon, greenMat, stones, stoneMat, stony, stream, tint, trio, twigMat, twigs, type Rand } from '../kit.ts'
import { look } from '../light.ts'
import { bark, bumpy, define, fade, noise, soil, speckle } from '../terrain.ts'
import { barkTones, deadTones, stoneTones } from '../hills/place.ts'
import type { Arena } from '../../sim/mini.ts'
import { flooded,leaf,leafWidth,rim,stranded,width as half,type Drain } from '../../sim/minigames/drain.ts'

const top=2*rim
// The pipe seen from above: a flat back, round corners and two sides that stop where the front is cut away.
const wide=9.7,back=-4.4,front=2.3,round=1.5,flat=wide-round,corner=round*Math.PI/2,around=flat+corner+front-back-round
function pipe(s:number,inset:number):[number,number]{
  const d=Math.abs(s),q=Math.sign(s)
  const rib=.26*(.5+.5*Math.cos(s*Math.PI*2/3.28))**3*fade(flat,flat-.9,d)+inset
  if(d<flat)return [s,back+rib]
  if(d<flat+corner){const a=(d-flat)/round,r=round-inset;return [q*(flat+r*Math.sin(a)),back+round-r*Math.cos(a)]}
  return [q*(wide-inset),back+round+d-flat-corner]
}
const stretch=(from:number,to:number,inset:(s:number,y:number)=>number)=>{
  const g=sheet(Math.ceil((to-from)*5),260,(u,t)=>{const y=from+(to-from)*t,s=u*around,[x,z]=pipe(s,inset(s,y));return [x,y,z]}),uv=g.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,(uv.getX(i)*2-1)*around,from+(to-from)*uv.getY(i))
  return g
}
// The upper length slides into the lower one, with its end crimped to fit.
const joint=7.3
const lower=stretch(-6,joint+1.7,()=>0),upper=stretch(joint,top+.7,(s,y)=>.2+.1*Math.cos(s*8.4)*fade(joint+1.5,joint+.4,y))

const level={value:0},clock={value:0}
// Old cream paint: chipped to bare metal, streaked by rain, green where it stays wet.
function enamel(){
  const m=new T.MeshStandardMaterial({color:'#b9a884',roughness:.5,side:T.DoubleSide})
  m.customProgramCacheKey=()=>'downspout'
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{level,clock,pieces})
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;varying vec2 vRun;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=position;vRun=uv;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vAt;varying vec2 vRun;uniform float level,clock;${speckle}${bumpy}${heaped}
      float drift(vec2 p){return .6*swept(p).z+.4*swept(mat2(.8,.6,-.6,.8)*p*3.1+7.).z;}
      float high=0.,gloss=.5,bare=0.;`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=vRun;float blot=drift(p*.55),fine=drift(p*2.6),grain=swept(p*13.).z;
      // Rain runs down in streaks and leaves dirt behind.
      float run=.6*speckle(vec2(p.x*2.1,p.y*.09+3.))+.4*speckle(vec2(p.x*6.3,p.y*.16+blot));
      vec3 c=diffuseColor.rgb*(.8+.34*blot)*(.94+.12*grain);
      c=mix(c,vec3(.17,.125,.07),.62*smoothstep(.5,.86,run+.16*(fine-.5)));
      // Paint chips off where it was bent: at the crimped end, the lip and the cut.
      float bend=max(smoothstep(.55,.0,abs(p.y-${joint.toFixed(2)})),max(smoothstep(.5,.0,${(top+.7).toFixed(2)}-p.y),smoothstep(.8,.0,${around.toFixed(2)}-abs(p.x))));
      float worn=.45*blot+.35*fine+.2*grain+.17*bend,chip=smoothstep(.655,.668,worn),edge=smoothstep(.635,.655,worn)*(1.-chip);
      c=mix(c,mix(vec3(.30,.29,.27),vec3(.21,.085,.03),smoothstep(.4,.65,swept(p*1.7+30.).z))*(.7+.6*grain),chip);c*=1.+.3*edge;bare=chip;
      // Each flood left a line.
      for(int i=0;i<3;i++){float h=2.6+3.9*float(i)+.5*float(i*i)-1.6*float(i==1)+.22*(swept(vec2(p.x*.8,float(i)*9.)).z-.5);
        c=mix(c,vec3(.16,.11,.055),.5*smoothstep(.075,.0,abs(p.y-h))*(.4+fine));c=mix(c,c*vec3(.86,.8,.66),.5*smoothstep(.9,.0,h-p.y)*step(p.y,h));}
      // Green grows upward from the wet end, first in the grooves and corners and under the joint.
      float damp=smoothstep(9.,-1.,p.y)*.42+.24*smoothstep(1.6,.2,abs(abs(p.x)-${(flat+corner/2).toFixed(2)}))+.4*smoothstep(1.5,.0,${joint.toFixed(2)}-p.y)*step(p.y,${joint.toFixed(2)});
      float slime=smoothstep(.62,.95,damp+.62*blot+.25*(fine-.5)+.18*run);
      c=mix(c,vec3(.085,.125,.03)*(.6+.9*fine),.8*slime);
      high=.022*(1.-chip)+.012*slime*grain+.05*swept(p*.4+9.).z;
      // Trickles keep running down the back.
      float wet=smoothstep(level+.5,level+.05,p.y+.3*(fine-.5));
      for(int i=0;i<4;i++){
        float x=-7.1+4.55*float(i)+.5*sin(float(i)*3.1)+.35*(speckle(vec2(p.y*.35,float(i)*5.))-.5)+.1*(speckle(vec2(p.y*1.4,float(i)))-.5);
        float w=.1+.1*speckle(vec2(p.y*.6+clock*2.6,float(i)*7.)),in_=smoothstep(w,w*.4,abs(p.x-x));
        high+=.05*in_*(.6+.8*speckle(vec2(p.y*2.2+clock*7.,float(i)*3.)));wet=max(wet,max(in_,.55*smoothstep(.55,.1,abs(p.x-x))));
      }
      c*=1.-.42*wet;gloss=mix(mix(.62,.38,chip),.13,wet*.9);
      diffuseColor.rgb=c;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=.25*bare;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpy(-vViewPosition,normal,high,1.);')
  }
  return m
}
// The same material in another color, so there's no second shader to wait for.
const again=(m:T.MeshStandardMaterial,options:T.MeshStandardMaterialParameters)=>{
  const c=m.clone();define(c,...Object.keys((m as {defines?:object}).defines??{}));c.onBeforeCompile=m.onBeforeCompile;c.customProgramCacheKey=m.customProgramCacheKey;c.setValues(options)
  return c
}
const metal=stony('raw edge',2.4,.5,.72,1.22,.012,{color:'#c3baa2',metalness:.12,roughness:.5},`
  float run=speckle(vec2(vSpot.x*1.3+vSpot.z,vSpot.y*.5)),rust=smoothstep(.66,.78,.75*speckle3(vSpot*.38+7.)+.25*run+.2*(spot-.5));
  diffuseColor.rgb*=.72+.42*run;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.082,.03)*(.6+spot),rust);`)
const strap=again(metal,{color:'#b3a27d'}),rusty=again(metal,{color:'#7d4a2a',roughness:.75})
// Bricks as big as they'd look to an ant, set in crumbling mortar. The eaves keep them in the shade, so the ants stand out.
const brick=stony('brick wall',.9,1,.7,1.25,.05,{color:'#ffffff'},`
  const mat2 turn=mat2(.8,.6,-.6,.8);vec2 w=vSpot.xy/.9+vec2(6.4,2.6),size=vec2(23.,7.6),laid=w+vec2(mod(floor(w.y/size.y),2.)*size.x*.5,0.);
  vec2 q=(fract(laid/size)-.5)*size,id=floor(laid/size);
  float rag=.6*swept(w*1.3).z+.4*swept(turn*w*3.7).z,in_=min(size.x*.5-abs(q.x),size.y*.5-abs(q.y))-.95+.9*rag,face=smoothstep(-.12,.2,in_);
  float own=speck(id+3.),burnt=smoothstep(.4,.8,swept(turn*w*.23+own*9.).z);
  vec3 clay=mix(mix(vec3(.105,.060,.044),vec3(.125,.086,.062),own),vec3(.064,.048,.043),.7*burnt),lime=vec3(.125,.115,.097);
  // Sandy, with a few holes where grit has fallen out.
  float grit=swept(turn*w*9.).z;vec4 coarse=heaped(turn*w*.9,.3);float pit=smoothstep(.5,.75,coarse.z)*step(coarse.w,.09)*face;
  diffuseColor.rgb*=mix(lime*(.6+.8*rag),clay*(.6+.8*rag),face)*(.8+.4*grit)*(1.-.6*pit)*mix(.62,1.,smoothstep(-.4,.35,abs(in_)+.1));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.143,.125),.4*smoothstep(.55,.9,swept(turn*w*.31+17.).z+.2*(rag-.5)));
  shape=1.1*face+.35*rag+.09*grit-.5*pit;`,heaped)
// Moss grows in cushions of tiny pointed shoots.
const moss=stony('gutter moss',3,1,.55,1.4,.02,{color:'#6d8230',roughness:.9},'  diffuseColor.rgb*=.5+.75*smoothstep(-.2,2.6,vSpot.y);')
const cushion=(()=>{
  const r=stream(17),parts=[lump(2,5,.3).scale(.9,.62,.9)]
  for(let i=0;i<90;i++){
    const a=i*2.4,out=Math.sqrt((i+.5)/90)*1.5,s=.12+.05*r()
    parts.push(new T.ConeGeometry(s,.34+.22*r(),3,1,true).translate(0,.1,0).rotateX(out*.8+(r()-.5)*.5).rotateY(a).translate(Math.sin(a)*Math.sin(out)*.9,Math.cos(out)*.6,Math.cos(a)*Math.sin(out)*.9))
  }
  return mergeGeometries(parts.map(g=>{const p=g.index?g.toNonIndexed():g;p.deleteAttribute('uv');return p}))
})()
// ---- Ledges ----
// They end level with the ants' middles, so an ant jumping past one is seen in front of it.
// Whatever the rain washed in and wedged across the pipe. Each one is flat on top and exactly as wide as the simulation says.
const lip_=.3
function slab(thick:number,ragged:number,seed:number,bevel=.05){
  const s=new T.Shape(),n=26,side=9,nick=(k:number)=>ragged*(noise(k*.7+seed*5.3,seed*3.3)+.5*noise(k*2.3,seed*7.1))
  s.moveTo(-half,-back)
  for(let i=0;i<=side;i++)s.lineTo(-half+.1*nick(i+70),-back+(-lip_+.14+back)*i/side)
  for(let i=0;i<=n;i++)s.lineTo(-half+.14+(2*half-.28)*i/n,-lip_+2*nick(i))
  for(let i=side;i>=0;i--)s.lineTo(half-.1*nick(i+40),-back+(-lip_+.14+back)*i/side)
  s.lineTo(half,-back)
  return new T.ExtrudeGeometry(s,{depth:thick-2*bevel,bevelSize:bevel,bevelOffset:-bevel,bevelThickness:bevel,bevelSegments:2}).rotateX(-Math.PI/2).translate(0,bevel-thick,0)
}
const grained=(g:T.BufferGeometry,along:number,across:number,shift:number)=>{
  const uv=g.getAttribute('uv');for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getY(i)*across+shift,uv.getX(i)*along+shift)
  return g
}
// An ice lolly stick: pale birch, a little stained.
const birch=stony('birch',1,1,.85,1.12,.006,{color:'#cda56c',roughness:.62},`
  float fiber=.6*speckle(vec2(vSpot.x*.35+3.*speckle(vSpot.xz*.3),vSpot.z*7.+vSpot.y*9.))+.4*speckle(vec2(vSpot.x*.9,vSpot.z*23.+vSpot.y*17.));
  diffuseColor.rgb*=.72+.5*fiber;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.085,.05),.55*smoothstep(.55,.95,speckle(vSpot.xz*vec2(.5,.9)+7.)+.2*fiber));shape+=.4*fiber;`)
const rind=bark.clone();rind.color.set('#b79b7c')
const slate=stony('slate',1.6,1,.62,1.35,.045,{color:'#59606a',roughness:.6},`
  // Split in thin layers, with pale lichen and a rusty nail stain.
  float layer=speckle(vec2(vSpot.x*.25+vSpot.z*.3,vSpot.y*9.+.8*speckle(vSpot.xz*.6)));diffuseColor.rgb*=.72+.5*layer;shape+=.5*layer;
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.32,.25),.6*smoothstep(.71,.80,.8*speckle3(vSpot*vec3(.8,1.4,.8)+4.)+.34*(spot-.3)));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.10,.035),.6*smoothstep(1.7,.2,length(vSpot.xz-vec2(3.1,1.2))));`)
const silt=again(soilMat,{color:'#4b3a26'})
const checks=paper(1024,64,g=>{for(let i=0;i<32;i++)for(let j=0;j<2;j++){g.fillStyle=(i+j)%2?'#fbf3dc':'#25211d';g.fillRect(i*32,j*32,32,32)}})
const twig=new T.CylinderGeometry(1,1,1,9,14)
{
  const p=twig.getAttribute('position')
  for(let i=0;i<p.count;i++){const y=p.getY(i),a=Math.atan2(p.getZ(i),p.getX(i)),k=1+.12*(noise(y*9+4,a*1.3)-.5)+.1*Math.max(0,Math.sin(y*21)-.8)*5;p.setXYZ(i,p.getX(i)*k,y,p.getZ(i)*k)}
  twig.computeVertexNormals()
}
function ledge(scene:T.Object3D,kind:string,seed:number){
  const g=new T.Group(),r=stream(seed*97),dead=trio(leaves,leafMat),clumps=new Field(cushion,moss,false),crumbs=trio(clods,soilMat),pebbles=trio(stones,stoneMat);scene.add(g)
  // Muck settles behind and hangs below, where it holds on to the wall.
  const muck=(n:number,green:number)=>{
    for(let i=0;i<n;i++){
      const x=(r()-.5)*2*(half-.6),k=.2+.34*r()
      crumbs.add(r,x,-.4-.3*r(),back+.3+.4*r(),k*1.6,k,k,r()*6,r()*6,0,pick(r,['#6b5136','#7d6142','#57412b']))
    }
    for(let i=0;i<green*2;i++){const x=(r()-.5)*2*(half-.4),k=.16+.3*r()**2;clumps.add(x,0,back+.3+.4*r(),k*1.3,k,k,0,r()*6,0,pick(r,['#ffffff','#d7e0b0','#b8c48a']))}
  }
  if(kind==='stick')solo(g,slab(.36,.03,seed,.09),birch)
  if(kind==='bark'){solo(g,grained(slab(.62,.2,seed),.5,.5,seed*.31),rind);solo(g,grained(slab(.3,.12,seed+1),.5,.5,seed*.11),rind,0,-.6).scale.set(.93,1,.94)}
  if(kind==='slate'){solo(g,slab(.24,.22,seed,.03),slate);solo(g,slab(.22,.24,seed+2,.03),slate,0,-.24).scale.set(.96,1,.95)}
  if(kind==='raft'){
    solo(g,slab(.35,.1,seed),silt,0,-.24)
    const sticks=new Field(twig,twigMat);for(let i=0;i<6;i++){const k=.4+.1*r();sticks.add(0,-k*1.04,lip_-.5-i*.84,k,2*half,k,0,0,Math.PI/2,pick(r,barkTones))}
    sticks.build(g)
  }
  if(kind==='rim'){
    solo(g,slab(.4,0,seed,.06),again(metal,{color:'#f0b040'}))
    solo(g,new T.BoxGeometry(2*half-.1,.3,.03),new T.MeshStandardMaterial({map:checks,roughness:.6}),0,-.2,lip_+.01)
  }
  muck(kind==='rim'?0:7,kind==='rim'?0:kind==='stick'?3:7)
  if(kind==='bark'||kind==='raft')for(let i=0;i<3;i++)dead.add(r,(r()-.5)*4.4,-.62-.2*r(),lip_-1-r(),1.7,1.3,1.8,.3+.5*r(),r()*6,(r()-.5)*.6,pick(r,deadTones))
  if(kind==='slate')for(let i=0;i<3;i++)pebbles.add(r,(r()-.5)*5,.12,back+1+.4*r(),.22,.18,.2,r(),r()*6,0,pick(r,stoneTones))
  for(const f of [dead,clumps,crumbs,pebbles])f.build(g)
  return g
}
// The broad end catches the feet. The stalk disappears into a joint
// in the pipe, and two pale chevrons on the lip point up the shortcut.
function springLeaf(scene:T.Object3D,k:number){
  const g=new T.Group()
  scene.add(g)
  const blade=sheet(18,16,(u,t)=>{
    const w=leafWidth*Math.sin(Math.PI*t*.78)**.56
    return [w*u,-.07*u*u-.31*(1-t)**2+.035*Math.sin(t*13),back+t*(lip_-back)]
  })
  const green=stony('springLeaf',3,.9,.76,1.28,.012,{color:'#a3cf36',side:T.DoubleSide})
  solo(g,blade,green)
  const vein=new T.MeshStandardMaterial({color:'#e1eb6c'})
  const tip=new T.MeshBasicMaterial({color:'#ffef94'})
  const edge=solo(g,new RoundedBoxGeometry(leafWidth*1.48,.26,.14,2,.06),green,0,-.13,lip_)
  const ribs=new Field(new T.BoxGeometry(1,1,1),vein)
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const t=(i+1)/7
      ribs.add(.34*side,-.04-.31*(1-t)**2,back+t*(lip_-back),.028,.04,.91,0,side*.94,0,'#f9ffc8')
    }
    for(let i=0;i<2;i++){
      solo(g,new T.BoxGeometry(.43,.085,.08),tip,side*.175,-.03-i*.22,lip_+.12).rotation.z=-side*.47
    }
  }
  ribs.build(g)
  edge.receiveShadow=false
  g.position.y=k*2
  return g
}
const kinds=['stick','bark','slate','raft','stick','slate','bark']

// ---- The water ----
const flood=(front_:boolean)=>{
  const m=new T.MeshStandardMaterial({color:'#2f6f78',roughness:.06,transparent:true,depthWrite:false,side:T.DoubleSide,envMapIntensity:front_?.35:1})
  m.customProgramCacheKey=()=>'flood'+front_
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,{level,clock,pieces})
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=(modelMatrix*vec4(position,1.)).xyz;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vAt;uniform float level,clock;${speckle}${heaped}`)
    .replace('#include <color_fragment>',front_?`#include <color_fragment>
      float swell=.05*sin(vAt.x*1.7+clock*2.1)+.03*sin(vAt.x*4.1-clock*3.);
      float down=level+swell-vAt.y;if(down<0.)discard;
      // Murkier further down, with light wandering through it and a bright line where it meets the air.
      float murk=1.-exp(-down*.33),ray=swept(vec2(vAt.x*.8+vAt.y*.35+clock*.25,vAt.y*.09)).z*swept(vec2(vAt.x*1.9+vAt.y*.6-clock*.35,3.)).z;
      diffuseColor.rgb=mix(vec3(.10,.36,.40),vec3(.02,.115,.125),murk)*(.8+1.1*ray*(1.-murk));
      diffuseColor.a=mix(.34,.80,murk);
      float skin=smoothstep(.13,.03,down);diffuseColor=mix(diffuseColor,vec4(.78,.86,.80,.92),skin);`:`#include <color_fragment>
      vec3 one=swept(vAt.xz*vec2(1.1,1.5)+clock*.3),two=swept(vAt.xz*2.7-clock*.4);
      float scum=smoothstep(.8,.92,swept(vAt.xz*.9+vec2(clock*.05,0.)).z+.3*(swept(vAt.xz*7.).z-.5));
      diffuseColor.rgb=mix(vec3(.05,.20,.215),vec3(.45,.47,.37),.6*scum);diffuseColor.a=mix(.62,.85,scum);`)
    .replace('#include <normal_fragment_maps>',front_?'#include <normal_fragment_maps>':'#include <normal_fragment_maps>\nnormal=normalize(normal-(viewMatrix*vec4(one.x+.6*two.x,0.,one.y+.6*two.y,0.)).xyz*.16);')
  }
  return m
}
const wet=new T.MeshStandardMaterial({color:'#8fc3cf',roughness:.03,transparent:true,opacity:.64,envMapIntensity:2.2})
const drop=new T.LatheGeometry([[0,-.5],[.2,-.46],[.36,-.33],[.44,-.12],[.42,.08],[.32,.27],[.19,.44],[.09,.6],[.03,.74],[0,.8]].map(q=>new T.Vector2(q[0],q[1])),22)

function create(scene:T.Scene){
  // The sun stands behind you here, so everything wedged in the pipe throws a shadow on its back.
  const sun=scene.children.find(o=>o instanceof T.DirectionalLight) as T.DirectionalLight,c=sun.shadow.camera
  sun.position.set(-13,20,28);sun.target.position.set(0,8,-2);scene.add(sun.target)
  c.left=c.bottom=-18;c.right=c.top=18;c.far=80;c.updateProjectionMatrix()
  look(scene,0);scene.environmentIntensity=.62
  const r=stream(40),paint=enamel()
  solo(scene,lower,paint);solo(scene,upper,paint)
  for(const q of [-1,1]){
    const edge=(from:number,to:number,k:number)=>solo(scene,sheet(60,8,(u,t)=>{const y=from+(to-from)*t,b=.07*(noise(y*.9+q*5,3)-.5);return [q*(wide-k)+b+.17*Math.cos(u*Math.PI),y,front+.17*Math.sin(u*Math.PI)]}),metal)
    edge(-6,joint+1.7,0);edge(joint,top+.7,.2)
  }
  solo(scene,sheet(8,260,(u,t)=>{const [x,z]=pipe(u*around,.2+.13*Math.cos(t*2*Math.PI));return [x,top+.7+.13*Math.sin(t*2*Math.PI),z]}),metal)
  // Two screws hold the lengths together, and they've rusted.
  const screw=mergeGeometries([new T.CylinderGeometry(.42,.42,.1,24),new T.CylinderGeometry(.25,.27,.26,6).translate(0,.14,0)]).rotateX(Math.PI/2)
  for(const x of [-4.92,4.92])solo(scene,screw,rusty,x,joint+1.05,back+.32)

  // The house wall, and the straps that hold the pipe to it.
  const wall=new T.Mesh(new T.PlaneGeometry(170,60),brick);wall.position.set(0,8,back-1.3);wall.receiveShadow=true;scene.add(wall)
  const ear=new RoundedBoxGeometry(6.4,1.8,.24,3,.1)
  for(const y of [2.7,13.1])for(const q of [-1,1]){
    solo(scene,ear,strap,q*(wide+3),y,back-1.1)
    solo(scene,screw,rusty,q*(wide+5),y,back-.95)
  }
  // The gutter overhead, where the drips come from.
  // Water beads along its lip and lets go.
  solo(scene,new T.BoxGeometry(170,8,10.4,1,1,1),again(metal,{color:'#8d7a58',emissive:'#1d160c'}),0,top+6.55,.6).castShadow=false
  const beads=new Field(new T.SphereGeometry(1,12,9),wet,false)
  for(let i=0;i<34;i++){const k=.07+.13*r()**2;beads.add((r()-.5)*22,top+2.55-k*.3,-4+8*r(),k,k*1.3,k,0,0,0,'#ffffff')}
  beads.build(scene)

  // Years of leaves and grit have packed solid at the bottom.
  const plug=new T.Shape();plug.moveTo(-wide,-front);for(let i=0;i<=60;i++){const [x,z]=pipe((i/30-1)*around,0);plug.lineTo(x,-z)}
  const earth=soil.clone();earth.color.setRGB(.62,.5,.38)
  solo(scene,new T.ExtrudeGeometry(plug,{depth:8,bevelEnabled:false}).rotateX(-Math.PI/2).translate(0,-8,0),earth)
  const dead=trio(leaves,leafMat),bits=trio(clods,soilMat),pebbles=trio(stones,stoneMat),wood_=trio(twigs,twigMat),clumps=new Field(cushion,moss,false),sprouts=new Field(spoon,greenMat)
  for(let i=0;i<90;i++){const k=.1+.3*r()**2;bits.add(r,(r()-.5)*18.6,-.15-3*r(),front-.05,k,k,k*.6,r()*6,r()*6,0,pick(r,['#5a452c','#3c2c1b','#6e5638','#2b2015']))}
  for(let i=0;i<26;i++){const k=.16+.36*r()**2;pebbles.add(r,(r()-.5)*18,-.5-2.4*r(),front-.1,k,k*.8,k*.7,r()*6,r()*6,0,pick(r,['#6b6358','#7d7263','#57514a']))}
  for(let i=0;i<46;i++)dead.add(r,(r()-.5)*17.5,-.3-2.6*r(),front-.5,2+1.2*r(),1.4,1.6+r(),.25*(r()-.5),r()*6,.25*(r()-.5),pick(r,deadTones))
  for(let i=0;i<11;i++)wood_.add(r,(r()-.5)*15,-.6-1.9*r(),front-.1,.09+.09*r(),1.6+2.4*r(),.09+.09*r(),0,(r()-.5)*.4,1.57+(r()-.5)*.7,pick(r,barkTones))
  // Flat on top, where ants stand.
  for(let i=0;i<9;i++)dead.add(r,(r()-.5)*15,.03,back+1+4*r(),1.5,.12,1.6,(r()-.5)*.03,r()*6,0,pick(r,deadTones))
  for(let i=0;i<150;i++){const k=.03+.07*r()**2;bits.add(r,(r()-.5)*18,k*.2,back+.5+6*r(),k,k*.6,k,r()*6,r()*6,0,pick(r,['#5a452c','#8a7350','#3c2c1b']))}
  // Moss and a seedling have taken hold where the two lengths meet.
  for(let i=0;i<52;i++){const s=(r()+r()-1)*around*.98,[x,z]=pipe(s,.42),k=.12+.26*r()**2;clumps.add(x,joint-.1-.2*r(),z,k*1.4,k,k,0,r()*6,0,pick(r,['#ffffff','#d7e0b0','#b8c48a']))}
  for(const [x,n] of [[8.1,6],[-8.7,4]])for(let i=0;i<n;i++)sprouts.add(x,joint+.05,back+1.3,.8,.9+.5*r(),1.1+.5*r(),-.9+.5*r(),i*6.283/n+r()*.4,0,pick(r,['#5f8a35','#6f9c40','#4f7a2c']))
  for(const f of [dead,bits,pebbles,wood_,clumps,sprouts])f.build(scene)

  const ledges=Array.from({length:rim},(_,i)=>{const g=ledge(scene,i+1===rim?'rim':kinds[i%kinds.length],i+1);g.position.y=2*(i+1);return g})

  const springs=Array.from({length:rim/2},(_,i)=>springLeaf(scene,2*i+1))
  const drops=Array.from({length:4},()=>solo(scene,drop,wet))
  const surface=new T.Mesh(new T.ShapeGeometry(plug).rotateX(-Math.PI/2),flood(false)),face=new T.Mesh(new T.PlaneGeometry(2*wide,1).translate(0,-.5,0),flood(true))
  face.position.z=front+.02;surface.renderOrder=3;face.renderOrder=4;scene.add(surface,face)
  // Things that float up with it.
  const rafts=Array.from({length:7},(_,i)=>{const m=solo(scene,i%3?leaves[i%3]:twigs[0],again(i%3?leafMat:twigMat,{color:i%3?['#c58a3e','#a8662a','#d3a852'][i%3]:'#6b4a30'}));return {m,x:(r()-.5)*16,z:.9+1.1*r(),k:i%3?1+.5*r():0,a:r()*6}})
  const bubbles=new T.InstancedMesh(new T.SphereGeometry(1,10,8),new T.MeshStandardMaterial({color:'#d5efe9',roughness:.08,transparent:true,opacity:.5}),26),spot=new T.Object3D()
  bubbles.frustumCulled=false;bubbles.renderOrder=5;scene.add(bubbles)
  return (state:Arena)=>{
    const s=state as Drain,t=s.tick/60
    ledges.forEach((g,i)=>g.position.x=s.ledges[i+1])
    springs.forEach((g,i)=>{
      const k=2*i+1
      g.position.x=leaf(s,k)!
      const hit=s.effects.find(e=>e.kind==='crumb'&&e.layer===k)
      const age=hit?s.tick-hit.tick:0
      g.rotation.z=.07*Math.sin(age*.64)*Math.exp(-age*.13)
    })
    drops.forEach((m,i)=>{
      const d=s.drops[i]
      m.visible=!!d
      if(d)m.position.set(d.x,d.h,1.4)
    })
    level.value=s.water;clock.value=t
    surface.visible=face.visible=bubbles.visible=s.water>-.1
    surface.position.y=s.water;face.position.y=s.water+.2;face.scale.y=Math.max(.01,s.water+.25)
    for(const [i,{m,x,z,k,a}] of rafts.entries()){
      m.visible=s.water>0
      m.position.set(x+.5*Math.sin(t*.3+i),s.water+.03+.03*Math.sin(t*1.7+i*2),z)
      if(k){m.scale.set(k,.7,k);m.rotation.set(.05*Math.sin(t*1.3+i),a+.12*t*(i%2?1:-1),.05*Math.sin(t*1.9+i*3))}
      else{m.scale.set(.07,1.8,.07);m.rotation.set(1.57,a+.1*t,0)}
    }
    for(let i=0;i<26;i++){
      const u=(t*(.35+.02*(i%7))+i*.37)%1,y=u*Math.max(0,s.water-.1)
      spot.position.set(((i*5.7)%17.6)-8.8+.16*Math.sin(t*3+i),y,front-.1);spot.scale.setScalar((.035+.012*(i%5))*(.6+.6*u));spot.updateMatrix();bubbles.setMatrixAt(i,spot.matrix)
    }
    bubbles.instanceMatrix.needsUpdate=true
  }
}
function status(s:Arena,id:string){
  const p=s.ants.find(p=>p.id===id)!
  if(flooded(s as Drain))return 'Flooded, best height counts'
  if(stranded(s as Drain,p))return 'Underwater'
  return p.cooldown?'Start in '+(p.cooldown/60).toFixed(1):'of '+rim*2
}
export default {create,status,wins:'Highest ledge wins',verb:'Jump',move:'Run left and right',fixed:true,side:true,distance:31,at:rim+1.2,elevation:0,levels:Array.from({length:rim+1},(_,i)=>i*2)}
