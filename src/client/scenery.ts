import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { antAhead } from './follow.ts'
import { hills, links, spots } from '../sim/board.ts'
import { props, scale, stems } from '../sim/walk.ts'
import { random } from '../sim/random.ts'
import { bare, bark, bridges, define, depth, fade, floor, lawn, lush, matte, noise, speckle, trail, width } from './terrain.ts'

type Point=[number,number,number]
type Shader=T.WebGLProgramParametersWithUniforms
type Rand=()=>number
const stream=(seed:number):Rand=>{const s={seed};return ()=>random(s)}
const pick=<K>(r:Rand,list:K[])=>list[Math.floor(r()*list.length)]
const dummy=new T.Object3D(),tint=new T.Color();dummy.rotation.order='YXZ'
const wind={value:0},lane={value:new T.Vector4()},parting={value:0}

// ---- Shapes ----
// Every leaf, petal, stem and wall is a sheet. u runs -1 to 1 across it and t runs 0 to 1 along it.
function sheet(rows:number,cols:number,at:(u:number,t:number)=>Point){
  const g=new T.PlaneGeometry(2,1,cols,rows),p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),t=p.getY(i)+.5
    p.setXYZ(i,...at(u,t));uv.setXY(i,u/2+.5,t)
  }
  g.computeVertexNormals()
  return g
}
const tube=(rows:number,sides:number,at:(t:number)=>[number,number,number,number])=>sheet(rows,sides,(u,t)=>{
  const [x,y,z,r]=at(t)
  return [x+r*Math.cos(u*Math.PI),y,z-r*Math.sin(u*Math.PI)]
})
const dyed=(g:T.BufferGeometry,at:(i:number)=>T.Color)=>{
  const c=new Float32Array(g.getAttribute('position').count*3)
  for(let i=0;i<c.length/3;i++)at(i).toArray(c,3*i)
  g.setAttribute('color',new T.BufferAttribute(c,3))
  return g.index?g.toNonIndexed():g
}
// A lump of soil or a pebble: a ball pushed in and out until no two sides match, then chipped flat in places.
function lump(detail:number,seed:number,rough:number,chips=0){
  let g:T.BufferGeometry=new T.IcosahedronGeometry(1,detail)
  g.deleteAttribute('uv');g.deleteAttribute('normal');g=mergeVertices(g,.001)
  const p=g.getAttribute('position'),v=new T.Vector3(),r=stream(seed)
  const faces=Array.from({length:chips},()=>new T.Vector3(r()-.5,r()-.5,r()-.5).normalize())
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i)
    const n=(k:number)=>noise(v.x*k+seed*9.1+v.z*k*.7,v.y*k+v.z*k*.8+seed*3.7)-.5
    v.multiplyScalar(1+rough*(n(1.3)*1.3+n(3.1)*.6+(detail>2?n(7)*.16:0)))
    for(const f of faces)v.addScaledVector(f,-Math.max(0,v.dot(f)-.5))
    p.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals()
  return g
}
const reed=(rows:number)=>{
  const g=sheet(rows,1,(u,t)=>[u*.5*(.6+.4*Math.sin(Math.min(1,t*2.2)*Math.PI/2))*(1-t**2.4),t,0]),n=g.getAttribute('normal'),p=g.getAttribute('position')
  // Rounded across, so one flat strip catches light like a folded blade.
  for(let i=0;i<n.count;i++)n.setXYZ(i,Math.sign(p.getX(i))*.34,0,.94)
  return g
}
const blade=reed(7),far=reed(4)
const twigs=[1,2,3].map(s=>tube(9,6,q=>{
  const end=q<.01||q>.99,t=Math.min(1,Math.max(0,(q*9-1)/7)),knot=1+.35*Math.max(0,Math.sin(t*17+s*2)-.8)*5*.4
  return [1.8*(noise(t*3,s*9)-.5),t,1.8*(noise(t*3,s*5+40)-.5),end?0:(1-.42*t)*knot]
}))
const leafShape=(lobes:number,curl:number)=>sheet(14,6,(u,t)=>{
  const w=(Math.sin(Math.PI*t**.85)**.8+.02)*(.3+(lobes?.09*Math.sin(t*lobes*Math.PI*2):0))
  return [u*w,curl*(u*u*w*1.5+.35*(t-.45)**2+.09*Math.sin(t*7+u*2)),t-.5]
})
const leaves=[leafShape(0,.5),leafShape(4,.4),leafShape(0,1)].map(g=>g.scale(1,1,-1))
const spoon=sheet(7,2,(u,t)=>{
  const w=t<.35?.05:.05+.2*Math.sin(Math.PI*((t-.35)/.65)**.8)
  return [u*w,.3*Math.sin(t*2.6)-.12*t+u*u*.05,t]
})
const clover=(()=>{
  const parts:T.BufferGeometry[]=[]
  for(let j=0;j<3;j++)parts.push(sheet(4,2,(u,t)=>{
    const w=.5*Math.sin(Math.PI*(.06+.8*t))**.8
    return [u*w,1+.13*Math.abs(u)*w*2-.1*t*t,(t-.17*(1-Math.abs(u))*t**5)*.92+.03]
  }).rotateY(j*2.094+.3))
  const stem=tube(2,3,t=>[.1*Math.sin(t*2),t,0,.03]),uv=stem.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5,0)
  return mergeGeometries([...parts,stem])
})()
const daisy=(()=>{
  const parts:T.BufferGeometry[]=[],white=new T.Color('#fffaf0'),base=new T.Color('#dfe0b8'),r=stream(5)
  for(let j=0;j<38;j++){
    const a=j*2.39996,low=j%2,len=.93+.12*r(),wide=.075+.02*r(),droop=.1+.16*r()+low*.06,twist=(r()-.5)*.5
    const g=sheet(5,2,(u,t)=>{
      const w=wide*(.45+.55*Math.sin(Math.PI*Math.min(1,.12+t*.8))),tip=.05*(1-Math.abs(u))*t**8
      return [u*w,.05-low*.03+.12*Math.sin(t*2)-droop*t*t-u*u*.022+u*w*twist,.2+(len-.2)*(t-tip)]
    }).rotateY(a)
    parts.push(dyed(g,i=>tint.copy(base).lerp(white,fade(0,.4,g.getAttribute('uv').getY(i)))))
  }
  // The yellow middle is a spiral of tiny florets, still green and sunken at the center.
  for(let i=0;i<150;i++){
    const k=Math.sqrt((i+.5)/150),a=i*2.39996
    const y=.07+.13*Math.sqrt(1-.8*k*k)-.075*Math.exp(-((k/.34)**2)),s=.021+.008*k
    const g=new T.OctahedronGeometry(1).scale(s,s*1.7,s).translate(Math.cos(a)*k*.27,y,Math.sin(a)*k*.27)
    parts.push(dyed(g,()=>tint.set('#b9b13a').lerp(new T.Color('#f7ab0c'),fade(.1,.55,k))))
  }
  const cup=new T.SphereGeometry(.27,14,6,0,6.284,0,1.6).scale(1,.62,1).translate(0,.03,0)
  const sepals=new T.SphereGeometry(.3,12,5,0,6.284,1.5,1.64).scale(1,.5,1).translate(0,.05,0)
  parts.push(dyed(cup,()=>tint.set('#c98f10')),dyed(sepals,()=>tint.set('#5f7f35')))
  return mergeGeometries(parts)
})()
// A daisy still closed, for stems whose open flower would hide a path from above.
const bud=mergeGeometries([
  dyed(new T.SphereGeometry(.2,10,8).scale(.8,1.1,.8),()=>tint.set('#64843a')),
  ...Array.from({length:9},(_,j)=>dyed(sheet(3,2,(u,t)=>[u*.06*(1-t*.6),.1+t*.3,.1-.05*t]).rotateY(j*.7),()=>tint.set('#fff2ec')))
])
const stalk=tube(7,6,t=>[.05*Math.sin(t*Math.PI*2),t,.06*Math.sin(t*Math.PI),.05-.016*t])
const grains=[1,2,3].map(s=>lump(0,s,.8)),clods=[4,5,6].map(s=>lump(1,s,.55,7)),stones=[7,8,9].map(s=>lump(4,s,.45))

// ---- Materials ----
const solid=speckle+`
  float speckle3(vec3 p){float k=floor(p.z);vec2 o=vec2(37.,17.);
    return mix(speckle(p.xy+o*k),speckle(p.xy+o*(k+1.)),smoothstep(0.,1.,fract(p.z)));}
  vec3 bumpy(vec3 at,vec3 n,float h,float k){vec3 a=dFdx(at),b=dFdy(at),p=cross(b,n),q=cross(n,a);float d=dot(a,p);
    return normalize(abs(d)*n-k*sign(d)*(dFdx(h)*p+dFdy(h)*q));}`
// Thin things let light through, so a blade with the sun behind it glows.
const glow=(s:Shader,amount:number)=>s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_pars_fragment>',`
  #include <lights_physical_pars_fragment>
  void leafLight(const in IncidentLight sun,const in vec3 p,const in vec3 n,const in vec3 v,const in vec3 c,const in PhysicalMaterial m,inout ReflectedLight r){
    RE_Direct_Physical(sun,p,n,v,c,m,r);
    float through=.75*saturate(-dot(n,sun.direction))+.8*pow(saturate(-dot(v,sun.direction)),6.);
    r.directDiffuse+=${amount.toFixed(2)}*through*sun.color*BRDF_Lambert(m.diffuseColor*vec3(1.15,1.1,.45));
  }
  #undef RE_Direct
  #define RE_Direct leafLight`)
function bends(s:Shader){
  Object.assign(s.uniforms,{wind,lane,parting})
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    attribute vec2 curl;uniform float wind,parting;uniform vec4 lane;
    vec2 root(){return (modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz;}
    float arc(){return curl.x+.06*sin(wind*1.3+curl.y+root().x*.5)+.03*sin(wind*3.7+curl.y*3.);}
    float stand(){ // Grass between the camera and your ant lies down.
      vec2 p=root()-lane.xy,d=lane.zw-lane.xy;
      float near=length(p-d*clamp(dot(p,d)/max(.01,dot(d,d)),0.,1.));
      return mix(1.,smoothstep(.3,.85,near),parting);}`)
  .replace('#include <beginnormal_vertex>',`float bow=arc()*position.y;
    vec3 objectNormal=vec3(normal.x,-sin(bow)*normal.z,cos(bow)*normal.z);`)
  .replace('#include <begin_vertex>',`float lean=arc()*position.y;
    vec3 transformed=vec3(position.x,sin(lean)/arc(),(1.-cos(lean))/arc())*stand();`)
}
function plant(name:string,amount:number,paint:string,options:T.MeshStandardMaterialParameters={},bending=false){
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.55,...options})
  define(m,'USE_UV');m.customProgramCacheKey=()=>name
  m.onBeforeCompile=s=>{
    if(bending)bends(s)
    glow(s,amount)
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+speckle)
      .replace('#include <color_fragment>','#include <color_fragment>\nfloat t=vUv.y,side=abs(vUv.x-.5)*2.;vec3 c=diffuseColor.rgb;'+paint+'diffuseColor.rgb=c;')
  }
  return m
}
const grassMat=plant('grass',1.1,`
  float near=1.-smoothstep(.02,.09,fwidth(vUv.x));
  c*=mix(.26,1.12,smoothstep(0.,.6,t));
  c=mix(c,vec3(.42,.36,.12),.45*smoothstep(.86,1.,t));
  c*=1.+near*(.1*sin(vUv.x*50.)+.4*(1.-smoothstep(.03,.16,side)));`,{roughness:.72,envMapIntensity:.7},true)
const grassDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
grassDepth.onBeforeCompile=bends
const greenMat=plant('green',.8,`
  c*=1.+.45*smoothstep(.09,.02,abs(t-.36-.3*side))*step(.01,t);
  c*=.85+.3*t;`,{roughness:.7,envMapIntensity:.6})
const leafMat=plant('leaf',.5,`
  float rib=abs(fract(t*7.-side*2.2)-.5),near=1.-smoothstep(.02,.07,fwidth(t)*9.);
  c*=.62+.75*speckle(vUv*vec2(7.,12.)+c.r*90.);
  c=mix(c,c*1.7+.02,near*max(smoothstep(.07,.02,side),.6*smoothstep(.1,.02,rib)));`,{roughness:.9,envMapIntensity:.45})
const petalMat=plant('petal',.8,'c*=1.;',{vertexColors:true,roughness:.62})
function stony(name:string,freq:number,stretch:number,low:number,high:number,bump:number,options:T.MeshStandardMaterialParameters={},paint=''){
  const m=new T.MeshStandardMaterial({roughness:.93,...options});m.customProgramCacheKey=()=>name
  m.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vSpot=position*vec3(1.,${stretch.toFixed(3)},1.)*${freq.toFixed(2)};
        #ifdef USE_INSTANCING
          vSpot+=instanceMatrix[3].xyz*7.;
        #endif`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSpot;'+solid)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // Fine grain fades out before it gets smaller than a pixel.
        float px=length(fwidth(vSpot)),shape=.5*speckle3(vSpot)+.3*(1.-smoothstep(.1,.35,px))*(speckle3(vSpot*2.9)-.5),spot=.25+shape+.2*(1.-smoothstep(.03,.11,px))*(speckle3(vSpot*8.3)-.5);
        diffuseColor.rgb*=mix(${low.toFixed(2)},${high.toFixed(2)},spot);${paint}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=bumpy(-vViewPosition,normal,shape,${bump.toFixed(3)});`)
    if(!options.metalness&&!options.roughness)matte(s,.35)
  }
  return m
}
const soilMat=stony('crumb',2.4,1,.5,1.5,.02),stoneMat=stony('stone',2.2,1,.55,1.4,.03,{roughness:.8})
const twigMat=stony('twig',2.6,.9,.45,1.4,.007)
const stemMat=stony('stem',9,.3,.8,1.2,.004,{roughness:.6})

// ---- Placing thousands of things ----
// Each kind of thing is sorted into tiles, so tiles that are off screen aren't drawn.
class Field{
  tiles=new Map<string,{m:number[];c:number[];curl:number[]}>()
  geo:T.BufferGeometry;material:T.Material;size:number;shadow:boolean
  constructor(geo:T.BufferGeometry,material:T.Material,shadow=true,size=200){
    this.geo=geo;this.material=material;this.shadow=shadow;this.size=size
  }
  add(x:number,y:number,z:number,w:number,h:number,d:number,rx:number,ry:number,rz:number,color:T.Color|string,curl=0,phase=0){
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz);dummy.updateMatrix()
    const key=Math.round(x/this.size)+','+Math.round(z/this.size)
    let t=this.tiles.get(key)
    if(!t)this.tiles.set(key,t={m:[],c:[],curl:[]})
    t.m.push(...dummy.matrix.elements);tint.set(color);t.c.push(tint.r,tint.g,tint.b);t.curl.push(curl,phase)
  }
  build(parent:T.Object3D){
    const bending=this.material===grassMat
    for(const {m,c,curl} of this.tiles.values()){
      const g=bending?new T.BufferGeometry():this.geo
      if(bending){
        g.index=this.geo.index;g.attributes={...this.geo.attributes,curl:new T.InstancedBufferAttribute(new Float32Array(curl),2)}
        g.boundingSphere=new T.Sphere(new T.Vector3(0,.4,.2),1)
      }
      const mesh=new T.InstancedMesh(g,this.material,m.length/16)
      mesh.instanceMatrix.array.set(m);mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(c),3)
      mesh.castShadow=this.shadow;mesh.receiveShadow=true
      if(bending){mesh.customDepthMaterial=grassDepth;mesh.onBeforeRender=()=>{wind.value=performance.now()/1000}}
      parent.add(mesh)
    }
  }
}
const trio=(geos:T.BufferGeometry[],material:T.Material,shadow=true,size=200)=>{
  const fields=geos.map(g=>new Field(g,material,shadow,size))
  return {add:(r:Rand,...a:Parameters<Field['add']>)=>pick(r,fields).add(...a),build:(p:T.Object3D)=>fields.forEach(f=>f.build(p))}
}
const green=new T.Color('#4d8a22'),olive=new T.Color('#7f8f2e'),straw=new T.Color('#c4a865'),shoot=new T.Color()
function tuft(f:Field,r:Rand,x:number,y:number,z:number,n:number,h:number,w:number,wet:number,cap:(x:number,z:number)=>number=()=>99){
  for(let i=0;i<n;i++){
    const a=r()*6.283,out=Math.sqrt(r())*w*1.5,lean=.04+.3*r(),curl=.25+1.25*r()*r()+.2*r()
    const bx=x+Math.sin(a)*out,bz=z+Math.cos(a)*out,tilt=lean+curl/2
    let tall=h*(.45+.7*r())
    // Shorten a blade until it can't hide anything from the map's camera.
    for(let k=0;k<7&&(tall*Math.cos(tilt)>cap(bx+Math.sin(a)*tall*Math.sin(tilt),bz+Math.cos(a)*tall*Math.sin(tilt))||tall*.55>cap(bx,bz));k++)tall*=.7
    if(tall<.16)continue
    if(r()<.075)shoot.copy(straw).multiplyScalar(.7+.5*r())
    else shoot.copy(olive).lerp(green,Math.min(1,Math.max(0,wet*1.5-.3+.5*(r()-.5)))).multiplyScalar(.75+.55*r())
    f.add(bx,y-.03,bz,w*(.6+.7*r())*Math.min(1,.5+tall*.5),tall,tall,lean,a,(r()-.5)*.25,shoot,curl,r()*6.3)
  }
}
// The map's camera looks down from here. roof() is how tall something can be before it hides a path or a spot from it.
const eye=new T.Vector3(0,50,25),cell=4
const roofs=new Float32Array(width*cell*depth*cell).fill(99)
const slot=(x:number,z:number)=>Math.floor((z+depth/2)*cell)*width*cell+Math.floor((x+width/2)*cell)
{
  const guard=(x:number,z:number)=>{
    const y=floor(x,z)
    for(let k=0;k<7;k+=.2){
      const u=k/(eye.y-y),i=slot(x+(eye.x-x)*u,z+(eye.z-z)*u)
      if(i>=0&&i<roofs.length)roofs[i]=Math.min(roofs[i],y+k)
    }
  }
  for(const [i,j] of links){
    const a=spots[i],b=spots[j],d=Math.hypot(b.x-a.x,b.z-a.z),half=a.hill===b.hill?.22:.5
    for(let k=0;k<=d;k+=.2)for(let s=-half;s<=half;s+=.2)guard(a.x+(b.x-a.x)*k/d+s*(b.z-a.z)/d,a.z+(b.z-a.z)*k/d-s*(b.x-a.x)/d)
  }
  for(const p of Object.values(spots))for(let x=-1.2;x<=1.2;x+=.2)for(let z=-1.2;z<=1.2;z+=.2)if(x*x+z*z<1.45)guard(p.x+x,p.z+z)
}
const roof=(x:number,z:number)=>Math.abs(x)<width/2&&Math.abs(z)<depth/2?roofs[slot(x,z)]:99
const inHill=(x:number,z:number,gap=0)=>Object.values(hills).some(h=>Math.hypot(x-h.x,z-h.z)<7.9+gap)
const inProp=(x:number,z:number,gap=0)=>props.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+gap)
const outside=(x:number,z:number)=>Math.max(Math.abs(x)/28.5,Math.abs(z)/21.5)

// ---- The yard ----
export function wildYard(scene:T.Object3D){
  const r=stream(321),tall=new Field(blade,grassMat,true,13),edge=new Field(far,grassMat,false,26),low=new Field(far,grassMat,false,26)
  for(let x=-50;x<50;x+=.62)for(let z=-37;z<24;z+=.62){
    const px=x+.6*r(),pz=z+.6*r(),out=outside(px,pz),wet=lush(px,pz)
    if(inHill(px,pz,.1)||inProp(px,pz,.12)||r()<bare(px,pz)*.92)continue
    if(out>1){
      if(r()<.55)tuft(edge,r,px,0,pz,3,2.2+2.6*wet+Math.min(1.6,(out-1)*5),.16,wet)
    }else if(r()<.25+1.1*wet)tuft(tall,r,px,0,pz,2+Math.floor(r()*4),.7+3.6*wet*r(),.06+.055*r(),wet,roof)
  }
  // Moss shoots, and the dry thatch that lies under every lawn.
  for(let i=0;i<9500;i++){
    const x=(r()-.5)*58,z=(r()-.5)*44,wet=lush(x,z),d=trail(x,z)
    if(d<.08*r()||inHill(x,z,.05)||inProp(x,z)||r()<bare(x,z)*.7)continue
    if(r()<.3)low.add(x,.012,z,.012+.02*r(),.3+.7*r()**2,.3,1.52,r()*6.3,r()*3,shoot.copy(straw).multiplyScalar(.35+.55*r()),.1+.3*r(),0)
    else{
      const h=Math.min(.1+.34*r()*r(),roof(x,z));if(h>.07)low.add(x,-.01,z,.012+.02*r(),h,h,.1+.7*r(),r()*6.3,0,shoot.copy(olive).lerp(green,wet).multiplyScalar(.6+.5*r()),.3+r(),r()*6)
    }
  }
  for(const f of [tall,edge,low])f.build(scene)
}
const earthTones=['#5b412a','#7a583a','#4a3423','#8f6d4a','#6b4b30'],sandTones=['#cdb58a','#b89c6f','#e2d0aa','#93805f','#d6c3a2']
const barkTones=['#6b4a30','#83603f','#59402b','#97765a'],deadTones=['#855527','#a07035','#6a4221','#ab803e','#78411d']
const stoneTones=['#8f8a80','#a89c8a','#76716b','#b5a58c','#8b7d70']
// Loose soil, roots and twigs that ants have dug out and carried up. Paths and spots stay clear.
function rubble(scene:T.Object3D){
  const r=stream(809),fine=trio(grains.slice(1),soilMat,false,20),lumps=trio(clods.slice(1),soilMat,true,20),wood=trio(twigs,twigMat)
  const dead=trio(leaves,leafMat),sprigs=new Field(blade,grassMat,true,40)
  for(const [id,h] of Object.entries(hills)){
    const sand=id==='s',tones=sand?sandTones:earthTones
    const at=(d:number,a=r()*6.283)=>{
      const x=h.x+d*Math.sin(a),z=h.z+d*Math.cos(a)
      return {x,z,y:floor(x,z),clear:inProp(x,z,.1)?-1:trail(x,z),a}
    }
    const drop=(d:number,size:number,big=false)=>{
      const p=at(d)
      if(p.clear<size*1.5&&(big||r()<.8||p.clear< -.3))return
      const s=size*(p.clear<.1?.5:1),turn=[r()*6.3,r()*6.3,r()*6.3] as const
      ;(big&&size>.062?lumps:fine).add(r,p.x,p.y+s*(big?.08:.25),p.z,s,s*(.55+.35*r()),s*(.75+.5*r()),...turn,pick(r,tones))
    }
    for(let i=0;i<1000;i++)drop(8.3*Math.sqrt(r()),.012+.035*r()**2)
    // Steep faces carry the most, and crumbs pile up where a face meets a ledge.
    for(const [d,spread,n] of [[1.9,1,90],[4.7,1.1,150],[7.35,1,190],[2.5,.25,70],[5.4,.3,110],[8,.55,220]] as const)
      for(let i=0;i<n;i++)drop(d+(r()-.5)*spread,(sand?.02:.03)+(sand?.05:.11)*r()**2.6,true)
    // Broken rims.
    for(const [d,n] of [[1.33,50],[4.12,130],[6.82,200]] as const)
      for(let i=0;i<n;i++)drop(d+(r()-.5)*.13,(sand?.02:.03)+(sand?.03:.055)*r(),true)
    if(!sand)for(let i=0;i<26;i++){
      const p=at(pick(r,[1.9,4.7,7.3])+(r()-.5)*.8)
      if(p.clear>.4)wood.add(r,p.x,p.y-.08,p.z,.012+.012*r(),.35+.5*r(),.012+.012*r(),.9+.8*r(),p.a+(r()-.5)*2,0,'#a98660')
    }
    for(let i=0;i<9;i++){
      const p=at(pick(r,[4.7,7.4,8.2])+(r()-.5)*.6),len=.7+1.1*r()
      if(p.clear>len*.55)wood.add(r,p.x,p.y+.06,p.z,.025+.025*r(),len,.03+.02*r(),1.45+.2*r(),p.a+1.57+(r()-.5),0,pick(r,barkTones))
    }
    for(let i=0;i<5;i++){
      const p=at(pick(r,[4.7,7.3])+(r()-.5)*.5)
      if(p.clear>.5)dead.add(r,p.x,p.y+.05,p.z,.38,.3,.4+.25*r(),.62,p.a,(r()-.5)*.5,pick(r,deadTones))
    }
    for(let i=0;i<90;i++){
      const p=at(7.3+1.1*r())
      if(p.clear>.25)tuft(sprigs,r,p.x,p.y,p.z,3,.5+1*r(),.06+.03*r(),.7,roof)
    }
    burrow(scene,h,sand,r,fine,lumps,tones)
  }
  for(const f of [fine,lumps,wood,dead,sprigs])f.build(scene)
}
// The way in, dug into the face just under the crown. The shader follows your view down a round shaft, so it reads as a real hole.
const shaft=new T.ShaderMaterial({
  uniforms:{lit:{value:new T.Color()}},
  vertexShader:`varying vec3 vAt,vEye;void main(){vAt=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vAt,vEye;uniform vec3 lit;${speckle}
    void main(){
      float r=length(vAt.xy);vec2 way=normalize(vAt.xy);
      if(r>.84+.3*(speckle(way*2.3+9.)-.5)+.12*speckle(way*9.))discard;
      vec3 d=normalize(vAt-vEye);
      float a=dot(d.xy,d.xy),b=dot(vAt.xy,d.xy),k=(-b+sqrt(max(0.,b*b-a*(r*r-1.))))/max(a,.0001);
      vec3 hit=vAt+d*k;
      float grit=speckle(vec2(atan(hit.x,hit.y)*5.,hit.z*7.))*.6+.4*speckle(vec2(atan(hit.x,hit.y)*17.,hit.z*21.));
      gl_FragColor=vec4(lit*(.35+grit)*exp(hit.z*1.5)*(.55+.45*hit.y),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})
function burrow(scene:T.Object3D,h:{x:number;z:number},sand:boolean,r:Rand,fine:ReturnType<typeof trio>,lumps:ReturnType<typeof trio>,tones:string[]){
  const y=3.1,z=h.z+1.885,tilt=-Math.PI/2+Math.atan2(1.4,1.13)
  const m=shaft.clone();m.uniforms.lit.value.set(sand?'#8d744d':'#4a3017')
  const hole=new T.Mesh(new T.CircleGeometry(1.15,40),m)
  hole.position.set(h.x,y+.035,z+.045);hole.rotation.x=tilt;hole.scale.set(.42,.34,.42);scene.add(hole)
  const on=(u:number,v:number)=>new T.Vector3(u,v,0).applyEuler(hole.rotation).add(hole.position)
  for(let i=0;i<110;i++){
    const a=r()*6.283,k=1+.45*r()**2,p=on(Math.cos(a)*.42*k,Math.sin(a)*.34*k),s=.03+.05*r()
    ;(s>.06?lumps:fine).add(r,p.x,p.y-.02,p.z-.02,s,s*.8,s,r()*6,r()*6,0,pick(r,tones))
  }
  // Fresh spoil fans out below the mouth.
  for(let i=0;i<120;i++){
    const d=2.15+1.2*r()**1.5,x=h.x+(r()-.5)*(d-1.3)*.9,s=.015+.035*r()**2
    ;fine.add(r,x,floor(x,h.z+d)+s*.3,h.z+d,s,s*.8,s,r()*6,r()*6,0,pick(r,tones))
  }
}
function flowers(scene:T.Object3D){
  const r=stream(77),stems_=new Field(stalk,stemMat),heads=new Field(daisy,petalMat),buds=new Field(bud,petalMat),base=new Field(spoon,greenMat)
  for(const s of stems){
    const x=s.x/scale,z=s.z/scale,y=s.h/scale,size=.56+.16*r()
    let open=!inProp(x,z,size)
    for(let j=0;j<8;j++)if(y>roof(x+Math.sin(j*.785)*size,z+Math.cos(j*.785)*size))open=false
    stems_.add(x,0,z,1,y,1,0,r()*6.3,0,'#6c8c3a')
    if(open)heads.add(x,y-.03,z,size,size,size,.12+.3*r(),1.1+(r()-.5)*1.5,0,'#ffffff')
    else buds.add(x,y-.05,z,.8,.8,.8,.2*r(),r()*6.3,0,'#ffffff')
    for(let j=0,n=5+Math.floor(r()*4);j<n;j++){
      const k=.55+.45*r(),a=j*6.283/n+r()*.5
      base.add(x+.05*Math.sin(a),.01,z+.05*Math.cos(a),k*1.1,k,k,1.3+.2*r(),a,0,pick(r,['#4f7a2c','#5f8a35','#446b28']))
    }
  }
  for(const f of [stems_,heads,buds,base])f.build(scene)
}
// Clover in loose colonies, fallen leaves, twigs and pebbles in the lawn.
function litter(scene:T.Object3D){
  const r=stream(1234),patch=new Field(clover,greenMat),wood=trio(twigs,twigMat),dead=trio(leaves,leafMat),rocks=trio(stones,stoneMat),fine=trio(grains,soilMat,false)
  const free=(x:number,z:number,gap:number)=>!inHill(x,z,gap)&&!inProp(x,z,gap)&&trail(x,z)>gap
  for(let i=0;i<46;i++){
    const x=(r()-.5)*70,z=-15+(r()-.5)*42
    for(let j=0;j<46;j++){
      const a=r()*6.283,d=2.1*Math.sqrt(r()),px=x+d*Math.sin(a),pz=z+d*Math.cos(a),h=.18+.5*r()*(1-d/3)
      if(!free(px,pz,.12)||h>roof(px,pz))continue
      const w=.13+.1*r()
      patch.add(px,-.02,pz,w,h,w,.12*r(),r()*6.3,.1*(r()-.5),pick(r,['#3f7527','#4c8430','#5b9138','#38691f']))
    }
  }
  for(let i=0;i<150;i++){
    const x=(r()-.5)*84,z=-7+(r()-.5)*56,out=outside(x,z)>1,k=(out?1.2:.55)+(out?1.2:.6)*r()
    if(free(x,z,k*.5)&&k*.3<roof(x,z-k*.4)&&Math.hypot(x+8,z+6)>4)dead.add(r,x,.05+(out?.9*r():.02),z,k,k*.8,k,(r()-.5)*.35,r()*6.3,(r()-.5)*.35,pick(r,deadTones))
  }
  for(let i=0;i<130;i++){
    const x=(r()-.5)*66,z=(r()-.5)*46,len=.5+1.8*r()**2,a=r()*6.283
    if(free(x+Math.sin(a)*len/2,z+Math.cos(a)*len/2,len*.52))wood.add(r,x,.03,z,.018+.03*r(),len,.018+.03*r(),1.5+.05*r(),a,0,pick(r,barkTones))
  }
  for(let i=0;i<90;i++){
    const x=(r()-.5)*70,z=(r()-.5)*46,k=.05+.2*r()**3+(outside(x,z)>1?.5*r():0)
    if(free(x,z,k+.12)&&k<roof(x,z)&&Math.hypot(x+9.5,z+4.8)>2)rocks.add(r,x,k*.2,z,k,k*.68,k*(.8+.4*r()),r()*.5,r()*6.3,r()*.5,pick(r,stoneTones))
  }
  // Grit thrown to the sides of the paths.
  for(let i=0;i<6500;i++){
    const x=(r()-.5)*56,z=(r()-.5)*42,d=trail(x,z)
    if(d>-.05&&d<.45*r()+.05&&!inHill(x,z)&&!inProp(x,z)){const k=.012+.05*r()**3;fine.add(r,x,k*.3,z,k,k*.7,k,r()*6,r()*6,0,pick(r,[...earthTones,'#a08a6c']))}
  }
  for(const f of [patch,wood,dead,rocks,fine])f.build(scene)
}
// Twigs laid side by side over a ditch, bound along both edges with dry grass. Their tops are level with the ground.
function crossing(scene:T.Object3D){
  const r=stream(42),logs=trio(twigs.map(g=>g.clone().translate(0,-.5,0)),twigMat),cords=new Field(tube(1,5,t=>[0,t,0,1]),stemMat)
  for(const [a,b] of bridges){
    const d=b.clone().sub(a),len=d.length(),yaw=Math.atan2(d.x,d.y)
    let tops:{x:number;z:number;s:number}[]=[]
    for(let s=.08;s<len;){
      const k=.026+.022*r(),long=.98+.4*r(),u=s/len,off=(r()-.5)*.14
      logs.add(r,a.x+d.x*u+Math.cos(yaw)*off,-k+.004,a.y+d.y*u-Math.sin(yaw)*off,k,long,k,Math.PI/2,yaw+Math.PI/2+(r()-.5)*.1,0,pick(r,barkTones))
      tops.push({x:a.x+d.x*u,z:a.y+d.y*u,s:k});s+=k*1.9+.006
    }
    for(const side of [-.36,.36])tops.forEach((p,i)=>{
      const x=p.x+Math.cos(yaw)*side,z=p.z-Math.sin(yaw)*side
      // One turn over each twig and a crossed one between.
      cords.add(x-Math.sin(yaw)*p.s*1.1,-.012,z-Math.cos(yaw)*p.s*1.1,.011,p.s*2.3,.011,Math.PI/2,yaw+(i%2?.5:-.5),0,'#c9b176')
    })
  }
  logs.build(scene);cords.build(scene)
}

// ---- The can, the bucket and the stump ----
function paper(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d')!)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}
const solo=(scene:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
  return mesh
}
const tin=stony('tin',3,.4,.75,1.1,.002,{color:'#cfd2d3',metalness:.95,roughness:.34})
function can(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  const label=paper(2048,1024,g=>{
    const c=stream(3),berry=(bx:number,by:number,k:number)=>{
      for(let i=0;i<26;i++){
        const a=i*2.4,d=Math.sqrt(i/26)*k
        g.fillStyle=pick(c,['#3b1140','#4d1550','#2b0c33']);g.beginPath();g.arc(bx+d*Math.cos(a),by+d*1.1*Math.sin(a),k*.27,0,7);g.fill()
        g.fillStyle='#c9a0cf';g.beginPath();g.arc(bx+d*Math.cos(a)-k*.08,by+d*1.1*Math.sin(a)-k*.1,k*.06,0,7);g.fill()
      }
      g.fillStyle='#5e8f32'
      for(let i=-2;i<3;i++){g.beginPath();g.ellipse(bx+i*k*.3,by-k*1.2,k*.13,k*.42,i*.5,0,7);g.fill()}
    }
    const back=g.createLinearGradient(0,0,0,1024);back.addColorStop(0,'#c81d2a');back.addColorStop(1,'#8d0f1f')
    g.fillStyle=back;g.fillRect(0,0,2048,1024)
    g.fillStyle='#f6e7c6';g.beginPath();g.moveTo(0,690)
    for(let i=0;i<=2048;i+=16)g.lineTo(i,690+46*Math.sin(i/2048*Math.PI*4))
    for(let i=2048;i>=0;i-=16)g.lineTo(i,800+46*Math.sin(i/2048*Math.PI*4+.5))
    g.fill()
    for(const side of [0,1024]){
      g.save();g.translate(side+430,430);g.rotate(-.12)
      g.textAlign='center';g.lineJoin='round';g.fillStyle='#fff3d6';g.strokeStyle='#5d0a18';g.lineWidth=26
      g.font='italic 700 190px Georgia, serif'
      for(const [word,y] of [['Bramble',-40],['Fizz',130]] as const){g.strokeText(word,0,y);g.fillText(word,0,y)}
      g.restore()
      berry(side+850,430,78);berry(side+930,560,58)
      g.fillStyle='#5d0a18';g.font='600 40px Georgia, serif';g.textAlign='center';g.fillText('blackberry soda',side+430,752+46*Math.sin((side+430)/2048*Math.PI*4+.25))
    }
    g.fillStyle='#fff';g.fillRect(1900,120,110,190);g.fillStyle='#111'
    for(let i=0;i<30;i++)g.fillRect(1908+i*3.2,130,1+2*c(),165)
    // Scuffs, then splashed mud around the bottom.
    for(let i=0;i<260;i++){
      g.strokeStyle=c()<.6?'#d8cfc8':'#5d1018';g.globalAlpha=.1+.35*c();g.lineWidth=.6+1.8*c()
      const sx=c()*2048,sy=c()*1024;g.beginPath();g.moveTo(sx,sy);g.lineTo(sx+(c()-.5)*130,sy+(c()-.5)*60);g.stroke()
    }
    for(let i=0;i<1500;i++){
      g.globalAlpha=.05+.3*c();g.fillStyle=pick(c,['#4a3522','#6b5136','#3a2a1b'])
      g.beginPath();g.ellipse(c()*2048,1024-230*c()**3,1+4*c()**3,1+4*c()**3,0,0,7);g.fill()
    }
  })
  // Dents press in. None push out, so the can never grows past its size in walk.ts.
  const dents=[[-.5,.62,.3,.95,.24],[.45,.35,.42,.6,.2],[2.4,.55,.34,1.2,.22],[-2.3,.25,.4,.7,.2],[1.5,.78,.3,.45,.13]]
  const wall=sheet(90,120,(u,t)=>{
    const y=t*h*.955,a=u*Math.PI
    let d=r-.28*y/h-(t<.03?.12*(1-t/.03)**2:0)-(t>.93?.12*fade(.93,1,t):0)
    for(const [at,up,wide,tall,deep] of dents){
      const across=Math.atan2(Math.sin(a-at),Math.cos(a-at))/wide,q=across*across+((t-up)*h/tall)**2
      d-=deep*Math.exp(-q)*(1+.25*Math.cos(6*Math.sqrt(q)+across*2))
    }
    return [d*Math.cos(a),y,-d*Math.sin(a)]
  })
  const skin=stony('label',4,.4,.88,1.08,.0015,{map:label,metalness:.55,roughness:.36})
  solo(scene,wall,skin,x,0,z).rotation.y=-.2
  const top=r-.28,line=(p:number[][])=>new T.LatheGeometry(p.map(q=>new T.Vector2(...q as [number,number])),72)
  const lid=line([[top-.125,h*.955],[top-.09,h*.97],[top-.1,h+.02],[top-.07,h+.065],[top-.11,h+.075],[top-.14,h+.03],[top-.17,h-.05],[top-.25,h-.05],[top-.28,h],[0,h]])
  const tab=new T.Shape();tab.absellipse(0,0,.19,.33,0,6.284,false,0)
  const eyelet=new T.Path();eyelet.absellipse(0,.13,.1,.12,0,6.284,true,0);tab.holes.push(eyelet)
  const pull=new T.ExtrudeGeometry(tab,{depth:.03,bevelSize:.02,bevelThickness:.015,bevelSegments:2,curveSegments:18}).rotateX(-Math.PI/2-.06).translate(0,h+.03,.02)
  const rivet=new T.SphereGeometry(.06,12,6).scale(1,.6,1).translate(0,h+.06,.2)
  const rim=new T.TorusGeometry(.31,.018,6,30).rotateX(Math.PI/2).scale(1,1,.82).translate(0,h+.005,.55)
  const metal=mergeGeometries([lid,pull,rivet,rim].map(g=>g.index?g.toNonIndexed():g))
  solo(scene,metal,tin,x,0,z).rotation.y=.5
  const mouth=solo(scene,new T.CircleGeometry(.3,30).rotateX(-Math.PI/2).scale(1,1,.82).translate(0,h+.006,.55),new T.MeshStandardMaterial({color:'#120a0a',roughness:.3}),x,0,z)
  mouth.rotation.y=.5;mouth.castShadow=false
}
function bucket(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  // Left upside down by the sandbox, so its wide lip sits on the ground.
  const p=[[r-.06,0],[r,.05],[r,.26],[r-.04,.32],[r-.13,.33],[r-.14,.62],[r-.07,.66],[r-.07,.76],[r-.15,.8]]
  for(let i=1;i<=10;i++)p.push([r-.15-.13*i/10,.8+(h-.95)*i/10])
  p.push([r-.33,h-.04],[r-.42,h],[r-.52,h+.004],[r-.56,h-.04],[r-.66,h-.04],[r-.7,h],[.3,h],[.27,h+.03],[0,h+.03])
  const plastic=stony('plastic',5,1,.86,1.06,.003,{color:'#1f6fb8',roughness:.42},`
    float dust=smoothstep(.3,1.,speckle3(vSpot*.2))*.35+.6*smoothstep(5.,0.,vSpot.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.2),dust*.6);`)
  solo(scene,new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),96),plastic,x,0,z)
  const arc=(k:number,thick:number,span:number)=>{
    const g=new T.TorusGeometry(k,thick,10,60,span),v=g.getAttribute('position')
    g.rotateZ((Math.PI-span)/2)
    for(let i=0;i<v.count;i++){const s=v.getY(i)/k;v.setY(i,v.getY(i));v.setZ(i,v.getZ(i)-(.42*(1-fade(0,.75,s))+thick))}
    return g.rotateX(Math.PI/2)
  }
  const wire=solo(scene,arc(r+.13,.032,Math.PI),tin,x,0,z),grip=solo(scene,arc(r+.13,.1,.62),new T.MeshStandardMaterial({color:'#e9e4d6',roughness:.5}),x,0,z)
  wire.rotation.y=grip.rotation.y=2.5
  for(const s of [-1,1])solo(scene,new T.CylinderGeometry(.09,.11,.3,16).rotateZ(Math.PI/2),plastic,x+s*Math.cos(2.5)*(r-.03),.45,z-s*Math.sin(2.5)*(r-.03)).rotation.y=2.5
}
function stump(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  const edge=(a:number,y:number)=>{
    const c=Math.cos(a),s=Math.sin(a),plates=Math.abs(noise(c*9+20,s*9+y*.35+20)-.5)*2,fine=noise(c*26+40,s*26+y*1.4)
    return r-.28*y/h-.02-.17*(1-Math.min(1,plates*3.2))-.05*fine+.16*(1-y/h)**7*noise(c*2+5,s*2)
  }
  const wall=sheet(44,260,(u,t)=>{const a=u*Math.PI,d=edge(a,t*h);return [d*Math.cos(a),t*h,-d*Math.sin(a)]}),uv=wall.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.round(2*r)*Math.PI*.955,uv.getY(i)*h)
  const skin=bark.clone();skin.color.set('#ab8a68')
  solo(scene,wall,skin,x,0,z)
  const face=paper(1024,1024,g=>{
    const c=stream(8),path=(k:number,wob:number)=>{
      g.beginPath()
      for(let i=0;i<=120;i++){
        const a=i/120*6.283,d=k*(1+wob*(noise(Math.cos(a)*1.6+k*.002,Math.sin(a)*1.6+5)-.5))
        g.lineTo(490+d*Math.cos(a)+(512-490)*k/512,530+d*Math.sin(a)-(530-512)*k/512)
      }
    }
    g.fillStyle='#3a2819';g.fillRect(0,0,1024,1024)
    const wood=g.createRadialGradient(490,530,10,512,512,500)
    for(const [o,k] of [[0,'#8a5a32'],[.4,'#a8763f'],[.62,'#c79a5f'],[.93,'#c9a873'],[1,'#8b6a45']] as const)wood.addColorStop(o,k)
    g.fillStyle=wood;path(492,.05);g.fill()
    for(let k=7;k<488;k+=4+9*c()){g.strokeStyle='#5a371c';g.globalAlpha=.25+.5*c();g.lineWidth=.8+2.6*c()**2;path(k,.1);g.stroke()}
    // Saw marks run straight across, then the wood dried, split and went gray.
    for(let i=0;i<230;i++){g.strokeStyle=c()<.5?'#f0d9ac':'#4b2f1a';g.globalAlpha=.05+.12*c();g.lineWidth=1+2*c();const y=c()*1024;g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(512,y+46,1024,y+18);g.stroke()}
    g.fillStyle='#8f8a7c';for(let i=0;i<90;i++){g.globalAlpha=.03+.07*c();g.beginPath();g.ellipse(c()*1024,c()*1024,30+120*c(),20+60*c(),c()*3,0,7);g.fill()}
    g.globalAlpha=1;g.fillStyle='#1d120a'
    for(let i=0;i<15;i++){
      const a=i*.419+c()*.3,from=i%4?150+220*c():8,to=300+180*c(),wide=2+(i%4?5:9)*c()
      g.beginPath();g.moveTo(490+from*Math.cos(a),530+from*Math.sin(a))
      for(const s of [1,-1])for(let k=0;k<=8;k++){
        const u=s>0?k/8:1-k/8,d=from+(to-from)*u,w=s*wide*(i%4?u:1-u)+(noise(u*9+i,i)-.5)*9
        g.lineTo(490+d*Math.cos(a)-w*Math.sin(a),530+d*Math.sin(a)+w*Math.cos(a))
      }
      g.fill()
    }
  })
  const top=new T.CircleGeometry(1,130).rotateX(-Math.PI/2),v=top.getAttribute('position'),k=top.getAttribute('uv')
  for(let i=0;i<v.count;i++){
    const a=Math.atan2(-v.getZ(i),v.getX(i)),d=Math.hypot(v.getX(i),v.getZ(i))*(edge(a,h)+.012)
    v.setXYZ(i,d*Math.cos(a),h,-d*Math.sin(a));k.setXY(i,.5+d*Math.cos(a)/r/1.84,.5+d*Math.sin(a)/r/1.84)
  }
  solo(scene,top,new T.MeshStandardMaterial({map:face,bumpMap:face,bumpScale:3,roughness:.88}),x,0,z)
}
export function furnish(scene:T.Object3D){
  rubble(scene);flowers(scene);litter(scene);crossing(scene)
  for(const p of props)(p.kind==='can'?can:p.kind==='bucket'?bucket:stump)(scene,p)
}
// Draw everything once while the page loads, even what the camera can't see, so nothing stalls the first time it comes into view.
export function warmUp(scene:T.Scene,camera:T.Camera,renderer:T.WebGLRenderer){
  const hidden:T.Object3D[]=[]
  scene.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;hidden.push(o)}})
  renderer.render(scene,camera)
  for(const o of hidden)o.frustumCulled=true
}
// Your ant is always this far ahead of the walking camera, so the grass in between can lie down.
export function partGrass(scene:T.Scene){
  const update=scene.onBeforeRender,ahead=new T.Vector3()
  scene.onBeforeRender=(...a)=>{
    update.apply(scene,a)
    const camera=a[2],reach=antAhead();camera.getWorldDirection(ahead).setY(0).normalize()
    lane.value.set(camera.position.x,camera.position.z,camera.position.x+ahead.x*reach,camera.position.z+ahead.z*reach)
    parting.value=1-fade(3,9,camera.position.y-floor(camera.position.x,camera.position.z))
  }
  scene.onAfterRender=()=>{parting.value=0}
}

// ---- Behind the duels and the lobby ----
export function thicket(parent:T.Object3D){
  const g=new T.Group(),r=stream(321),place=g.updateMatrixWorld
  // Duels stretch this group upward. Undo that, so petals keep their shape.
  g.updateMatrixWorld=function(force){g.scale.y=1/parent.scale.y;place.call(g,force)}
  parent.add(g);g.add(lawn(90,90,false))
  const tall=new Field(blade,grassMat),stems_=new Field(stalk,stemMat),heads=new Field(daisy,petalMat),patch=new Field(clover,greenMat),dead=trio(leaves,leafMat)
  for(let i=0;i<620;i++){
    const x=(r()-.5)*52,z=-4.6-17*r()
    if(Math.hypot(x,z)<9.6)continue
    tuft(tall,r,x,0,z,3,6+5*r(),.34+.2*r(),.35+.5*r())
    if(i%22===0){
      const y=5+2.6*r(),k=1.5+.5*r()
      stems_.add(x,0,z,2.4,y,2.4,0,r()*6,0,'#6c8c3a');heads.add(x,y-.05,z,k,k,k,.35+.3*r(),(r()-.5)*1.4,0,'#ffffff')
    }
  }
  for(let i=0;i<420;i++){
    const x=(r()-.5)*40,z=9-20*r(),w=.4+.3*r()
    if((z<-1||x>4)&&noise(x*.3+9,z*.3)>.55)patch.add(x,-.02,z,w,.4+.8*r(),w,.1,r()*6,0,pick(r,['#3f7527','#4c8430','#5b9138']))
  }
  for(let i=0;i<30;i++)dead.add(r,(r()-.5)*36,.1,-1-13*r(),1.6,1.4,1.6+1.2*r(),(r()-.5)*.3,r()*6,(r()-.5)*.3,pick(r,deadTones))
  for(const f of [tall,stems_,heads,patch,dead])f.build(g)
}
