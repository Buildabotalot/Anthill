// Shapes, materials and instancing that every part of the yard is built from.
import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { random } from '../sim/random.ts'
import { pieces } from './detail.ts'
import { bumpy, define, fade, matte, noise, speckle } from './terrain.ts'
import { pressing, springy, trodden } from './press.ts'

export type Point=[number,number,number]
type Shader=T.WebGLProgramParametersWithUniforms
export type Rand=()=>number
export const stream=(seed:number):Rand=>{const s={seed};return ()=>random(s)}
export const pick=<K>(r:Rand,list:K[])=>list[Math.floor(r()*list.length)]
export const dummy=new T.Object3D(),tint=new T.Color();dummy.rotation.order='YXZ'
export const wind={value:0},lane={value:new T.Vector4()},parting={value:0},girth={value:1}

// ---- Shapes ----
// Every leaf, petal, stem and wall is a sheet. u runs -1 to 1 across it and t runs 0 to 1 along it.
export function sheet(rows:number,cols:number,at:(u:number,t:number)=>Point){
  const g=new T.PlaneGeometry(2,1,cols,rows),p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    const u=p.getX(i),t=p.getY(i)+.5
    p.setXYZ(i,...at(u,t));uv.setXY(i,u/2+.5,t)
  }
  g.computeVertexNormals()
  return g
}
// A leaf or a peel growing out from the middle. It leans by from at its base and by to at its tip, in radians from upright.
// wide() is half its width at t, and lift() raises a point off the flat of the leaf.
export function frond(rows:number,cols:number,long:number,from:number,to:number,wide:(t:number)=>number,lift:(u:number,t:number)=>number){
  const q=Math.abs(to-from)<.01?.01:to-from
  return sheet(rows,cols,(u,t)=>{
    const a=from+q*t,up=lift(u,t)
    return [u*wide(t),long*(Math.sin(a)-Math.sin(from))/q+up*Math.sin(a),long*(Math.cos(from)-Math.cos(a))/q-up*Math.cos(a)]
  })
}
export const tube=(rows:number,sides:number,at:(t:number)=>[number,number,number,number])=>sheet(rows,sides,(u,t)=>{
  const [x,y,z,r]=at(t)
  return [x+r*Math.cos(u*Math.PI),y,z-r*Math.sin(u*Math.PI)]
})
export const dyed=(g:T.BufferGeometry,at:(i:number)=>T.Color)=>{
  const c=new Float32Array(g.getAttribute('position').count*3)
  for(let i=0;i<c.length/3;i++)at(i).toArray(c,3*i)
  g.setAttribute('color',new T.BufferAttribute(c,3))
  return g.index?g.toNonIndexed():g
}
// A lump of soil or a pebble: a ball pushed in and out until no two sides match, then chipped flat in places.
export function lump(detail:number,seed:number,rough:number,chips=0){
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
export const reed=(rows:number)=>{
  const g=sheet(rows,1,(u,t)=>[u*.5*(.6+.4*Math.sin(Math.min(1,t*2.2)*Math.PI/2))*(1-t**2.4),t,0]),n=g.getAttribute('normal'),p=g.getAttribute('position')
  // Rounded across, so one flat strip catches light like a folded blade.
  for(let i=0;i<n.count;i++)n.setXYZ(i,Math.sign(p.getX(i))*.34,0,.94)
  return g
}
export const blade=reed(7),far=reed(4)
export const twigs=[1,2,3].map(s=>tube(9,6,q=>{
  const end=q<.01||q>.99,t=Math.min(1,Math.max(0,(q*9-1)/7)),knot=1+.35*Math.max(0,Math.sin(t*17+s*2)-.8)*5*.4
  return [1.8*(noise(t*3,s*9)-.5),t,1.8*(noise(t*3,s*5+40)-.5),end?0:(1-.42*t)*knot]
}))
export const leafShape=(lobes:number,curl:number)=>sheet(14,6,(u,t)=>{
  const w=(Math.sin(Math.PI*t**.85)**.8+.02)*(.3+(lobes?.09*Math.sin(t*lobes*Math.PI*2):0))
  return [u*w,curl*(u*u*w*1.5+.35*(t-.45)**2+.09*Math.sin(t*7+u*2)),t-.5]
})
export const leaves=[leafShape(0,.5),leafShape(4,.4),leafShape(0,1)].map(g=>g.scale(1,1,-1))
export const spoon=sheet(7,2,(u,t)=>{
  const w=t<.35?.05:.05+.2*Math.sin(Math.PI*((t-.35)/.65)**.8)
  return [u*w,.3*Math.sin(t*2.6)-.12*t+u*u*.05,t]
})
export const clover=(()=>{
  const parts:T.BufferGeometry[]=[]
  for(let j=0;j<3;j++)parts.push(sheet(4,2,(u,t)=>{
    const w=.5*Math.sin(Math.PI*(.06+.8*t))**.8
    return [u*w,1+.13*Math.abs(u)*w*2-.1*t*t,(t-.17*(1-Math.abs(u))*t**5)*.92+.03]
  }).rotateY(j*2.094+.3))
  const stem=tube(2,3,t=>[.1*Math.sin(t*2),t,0,.03]),uv=stem.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,.5,0)
  return mergeGeometries([...parts,stem])
})()
export const daisy=(()=>{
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
export const bud=mergeGeometries([
  dyed(new T.SphereGeometry(.2,10,8).scale(.8,1.1,.8),()=>tint.set('#64843a')),
  ...Array.from({length:9},(_,j)=>dyed(sheet(3,2,(u,t)=>[u*.06*(1-t*.6),.1+t*.3,.1-.05*t]).rotateY(j*.7),()=>tint.set('#fff2ec')))
])
export const stalk=tube(7,6,t=>[.05*Math.sin(t*Math.PI*2),t,.06*Math.sin(t*Math.PI),.05-.016*t])
export const grains=[1,2,3].map(s=>lump(1,s,.75,4)),clods=[4,5,6].map(s=>lump(2,s,.5,7)),stones=[7,8,9].map(s=>lump(4,s,.45))

// ---- Materials ----
export const solid=speckle+bumpy+`
  float speckle3(vec3 p){float k=floor(p.z);vec2 o=vec2(37.,17.);
    return mix(speckle(p.xy+o*k),speckle(p.xy+o*(k+1.)),smoothstep(0.,1.,fract(p.z)));}`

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
  Object.assign(s.uniforms,{wind,lane,parting,girth},pressing)
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    attribute vec2 curl;uniform float wind,parting,girth;uniform vec4 lane;${trodden}
    vec2 root(){return (modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz;}
    float arc(){return curl.x+.06*sin(wind*1.3+curl.y+root().x*.5)+.03*sin(wind*3.7+curl.y*3.);}
    float stand(){ // Grass between the camera and your ant lies down.
      vec2 p=root()-lane.xy,d=lane.zw-lane.xy;
      float near=length(p-d*clamp(dot(p,d)/max(.01,dot(d,d)),0.,1.));
      return mix(1.,smoothstep(.3,.85,near/girth),parting);}`)
  .replace('#include <beginnormal_vertex>',`float bow=arc()*position.y;
    vec3 objectNormal=vec3(normal.x,-sin(bow)*normal.z,cos(bow)*normal.z);`)
  .replace('#include <begin_vertex>',`float lean=arc()*position.y;
    vec3 transformed=vec3(position.x,sin(lean)/arc(),(1.-cos(lean))/arc())*stand();
    transformed=trodden(transformed,instanceMatrix[3].y,length(instanceMatrix[1].xyz),1.);`)
}
export function plant(name:string,amount:number,paint:string,options:T.MeshStandardMaterialParameters={},bending=false){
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
export const grassMat=plant('grass',1.1,`
  float near=1.-smoothstep(.02,.09,fwidth(vUv.x));
  c*=mix(.26,1.12,smoothstep(0.,.6,t));
  c=mix(c,vec3(.42,.36,.12),.45*smoothstep(.86,1.,t));
  c*=1.+near*(.1*sin(vUv.x*50.)+.4*(1.-smoothstep(.03,.16,side)));`,{roughness:.72,envMapIntensity:.7},true)
const grassDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
grassDepth.onBeforeCompile=bends
export const greenMat=springy(plant('green',.8,`
  c*=1.+.45*smoothstep(.09,.02,abs(t-.36-.3*side))*step(.01,t);
  c*=.85+.3*t;`,{roughness:.7,envMapIntensity:.6}),.9)
export const leafMat=clearView(plant('leaf',.5,`
  float rib=abs(fract(t*7.-side*2.2)-.5),near=1.-smoothstep(.02,.07,fwidth(t)*9.);
  c*=.62+.75*speckle(vUv*vec2(7.,12.)+c.r*90.);
  c=mix(c,c*1.7+.02,near*max(smoothstep(.07,.02,side),.6*smoothstep(.1,.02,rib)));`,{roughness:.9,envMapIntensity:.45}))
export const petalMat=springy(plant('petal',.8,'c*=1.;',{vertexColors:true,roughness:.62}),.2,true)
export function stony(name:string,freq:number,stretch:number,low:number,high:number,bump:number,options:T.MeshStandardMaterialParameters={},paint='',tools=''){
  const m=new T.MeshStandardMaterial({roughness:.93,...options});m.customProgramCacheKey=()=>name
  m.onBeforeCompile=s=>{
    s.uniforms.pieces=pieces
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSpot;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        vSpot=position*vec3(1.,${stretch.toFixed(3)},1.)*${freq.toFixed(2)};
        #ifdef USE_INSTANCING
          // Each one shows a different bit of the pattern, and keeps it when it gets pushed.
          vSpot+=fract(float(gl_InstanceID)*vec3(.137,.271,.419))*90.;
        #endif`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vSpot;'+solid+tools)
      .replace('#include <color_fragment>',`#include <color_fragment>
        // Fine grain fades out before it gets smaller than a pixel.
        float px=length(fwidth(vSpot)),shape=.5*speckle3(vSpot)+.3*(1.-smoothstep(.1,.35,px))*(speckle3(vSpot*2.9)-.5);
        float spot=.25+shape+.2*(1.-smoothstep(.03,.11,px))*(speckle3(vSpot*8.3)-.5);
        ${tools?'':`if(px<.035)spot+=.22*(1.-smoothstep(.01,.035,px))*(speckle3(vSpot*26.)-.5);
        if(px<.011)spot+=.2*(1.-smoothstep(.003,.011,px))*(speckle3(vSpot*81.)-.5);`}
        shape+=.35*(spot-.25-shape);
        diffuseColor.rgb*=mix(${low.toFixed(2)},${high.toFixed(2)},spot);${paint}`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        normal=bumpy(-vViewPosition,normal,shape,${bump.toFixed(3)});`)
    if(!options.metalness&&!options.roughness)matte(s,.35)
  }
  return m
}
export const soilMat=stony('crumb',2.4,1,.5,1.5,.02),stoneMat=stony('stone',2.2,1,.55,1.4,.03,{roughness:.8})
export const twigMat=stony('twig',2.6,.9,.45,1.4,.007)
export const stemMat=springy(stony('stem',9,.3,.8,1.2,.004,{roughness:.6}),.2)

// Big things melt away where they'd come between the walking camera and your ant.
export const hero={value:new T.Vector3()}
export function clearView<M extends T.Material>(m:M){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'clear'
  m.onBeforeCompile=(s,r)=>{
    before.call(m,s,r);Object.assign(s.uniforms,{hero,parting,girth})
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vWhere;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vec4 where=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          where=instanceMatrix*where;
        #endif
        vWhere=(modelMatrix*where).xyz;`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vWhere;uniform vec3 hero;uniform float parting,girth;')
      .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
        if(parting>.5){
          // Ants can't leave the yard but the camera can. Whatever stands on the edge there isn't drawn.
          if(vWhere.x>28.&&cameraPosition.x>28.||vWhere.z>21.&&cameraPosition.z>21.)discard;
          vec3 line=hero-cameraPosition,away=vWhere-cameraPosition;
          float k=dot(away,line)/dot(line,line);
          // Seen from low behind, only what's near the lens has to go. What the ant is pushing stays whole.
          float low=1.-smoothstep(.4,.65,-line.y/length(line)),t=clamp(k,0.,1.),wide=girth*mix(1.,.4,low*t);
          if(k<1.08&&max(smoothstep(.4,.8,length(away-line*t)/wide),low*smoothstep(.45,.85,k))<fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))discard;
        }`)
  }
  return m
}

// ---- Placing thousands of things ----
// Each kind of thing is sorted into tiles, so tiles that are off screen aren't drawn.
export class Field{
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
export const trio=(geos:T.BufferGeometry[],material:T.Material,shadow=true,size=200)=>{
  const fields=geos.map(g=>new Field(g,material,shadow,size))
  return {add:(r:Rand,...a:Parameters<Field['add']>)=>pick(r,fields).add(...a),build:(p:T.Object3D)=>fields.forEach(f=>f.build(p))}
}

// ---- One-off things ----
export function paper(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void){
  const c=document.createElement('canvas');c.width=w;c.height=h
  draw(c.getContext('2d')!)
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8
  return t
}
export const solo=(scene:T.Object3D,g:T.BufferGeometry,m:T.Material,x=0,y=0,z=0)=>{
  const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);mesh.castShadow=mesh.receiveShadow=true;scene.add(mesh)
  return mesh
}
