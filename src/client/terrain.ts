import * as T from 'three'
import { ground, profile, props, scale } from '../sim/walk.ts'
import { hills, links, spots } from '../sim/board.ts'
import { grounds } from './hills/grounds.ts'
import { finer, heaped, pieces } from './detail.ts'

const loader=new T.TextureLoader()
async function channel(name:string,kind:string,period:number){
  const t=await loader.loadAsync('/textures/'+name+'/'+kind+'.jpg')
  t.wrapS=t.wrapT=T.RepeatWrapping
  t.repeat.setScalar(scale/period);t.anisotropy=16
  if(kind==='color')t.colorSpace=T.SRGBColorSpace
  return t
}
async function surface(name:string,period:number) {
  const [map,normalMap,roughnessMap]=await Promise.all(['color','normal','roughness'].map(k=>channel(name,k,period)))
  return new T.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1})
}
async function plain(name:string,period:number,photo=name){
  const [map,normalMap]=await Promise.all([channel(photo,'color',period),channel(name,'normal',period)])
  return new T.MeshStandardMaterial({map,normalMap,roughness:.95})
}
const [soil,sandMat,bark,moss,worn,litter,stone,cloth,pine,plank]=await Promise.all([
  surface('soil',18),surface('sand',12),surface('bark',20),surface('moss',28),channel('path','color',16),
  plain('litter',22),plain('stone',26),plain('cloth',5,'path'),plain('pine',14),plain('plank',30)
])
export {soil,bark,pine,plank,stone}
const photos={soil,sand:sandMat,litter,stone,cloth}
export function planar(g:T.BufferGeometry,dx=0,dz=0){
  const vertices=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<vertices.count;i++)uv.setXY(i,vertices.getX(i)+dx,vertices.getZ(i)+dz)
  return g
}

// How far a point is from the crown if you walk there, up and down the ledges.
const walked=(r:number)=>{
  let s=0
  for(let i=1;i<profile.length&&profile[i-1][0]<r;i++){
    const [r0,y0]=profile[i-1],[r1,y1]=profile[i]
    s+=Math.hypot(r1-r0,y1-y0)*Math.min(1,(r-r0)/(r1-r0))
  }
  return s+Math.max(0,r-7.9)
}
// Photos follow the slope, so they don't smear down a steep face.
function draped(g:T.BufferGeometry,dx:number,dz:number){
  const v=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<v.count;i++){
    const x=v.getX(i),z=v.getZ(i),r=Math.hypot(x,z)||1e-6,k=walked(r)/r
    uv.setXY(i,x*k+dx,z*k+dz)
  }
  return g
}

const speck=(x:number,y:number)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)}
export const fade=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export function noise(x:number,y:number){
  const i=Math.floor(x),j=Math.floor(y),u=fade(0,1,x-i),v=fade(0,1,y-j)
  const a=speck(i,j),b=speck(i,j+1)
  return (a+(speck(i+1,j)-a)*u)*(1-v)+(b+(speck(i+1,j+1)-b)*u)*v
}
export const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale
export const width=104,depth=84
const runs=links.map(([i,j])=>{
  const a=spots[i],b=spots[j],across=a.hill!==b.hill
  return {a,b,across,half:across?.4:.17,bridge:across&&Math.abs(a.x-b.x)>6&&(a.x-b.x)*(a.z-b.z)>0}
})
// Where a bridge leaves one hill and reaches the next.
export const bridges=runs.filter(r=>r.bridge).map(({a,b})=>{
  const out=(p:typeof a,q:typeof a)=>{
    const h=hills[p.hill],d=Math.hypot(q.x-p.x,q.z-p.z)
    let t=0
    while(Math.hypot(p.x+(q.x-p.x)*t/d-h.x,p.z+(q.z-p.z)*t/d-h.z)<7.95)t+=.05
    return new T.Vector2(p.x+(q.x-p.x)*t/d,p.z+(q.z-p.z)*t/d)
  }
  return [out(a,b),out(b,a)]
})
const near=(x:number,z:number,ax:number,az:number,bx:number,bz:number)=>{
  const dx=bx-ax,dz=bz-az,u=Math.min(1,Math.max(0,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)))
  return Math.hypot(x-ax-dx*u,z-az-dz*u)
}
// Distance to the edge of the nearest path or spot. Negative means you're on it.
export function trail(x:number,z:number){
  let d=99
  for(const {a,b,half} of runs)d=Math.min(d,near(x,z,a.x,a.z,b.x,b.z)-half)
  for(const p of Object.values(spots))d=Math.min(d,Math.hypot(x-p.x,z-p.z)-.95)
  return d
}
// The lawn grows in patches. Grass, clover and the ground itself all read these.
export const lush=(x:number,z:number)=>.62*noise(x*.13+7,z*.13)+.38*noise(x*.42,z*.42+3)
export function bare(x:number,z:number){
  let v=fade(.6,.76,.68*noise(x*.17+40,z*.17+9)+.32*noise(x*.7,z*.7))
  for(const h of Object.values(hills)){
    const d=Math.hypot(x-h.x,z-h.z)-7.9
    v=Math.max(v,fade(1.5*noise(x*.9,z*.9)+.35,-.1,d))
  }
  return v
}
function shade(x:number,z:number){
  let v=0
  for(const p of props)v=Math.max(v,fade(1.5,-.2,Math.hypot(x-p.x,z-p.z)-p.r))
  for(const h of Object.values(hills))v=Math.max(v,.6*fade(.8,0,Math.abs(Math.hypot(x-h.x,z-h.z)-7.9)))
  return v
}
function patchwork(){
  const w=width*4,h=depth*4,data=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=(i+.5)/4-width/2,z=(j+.5)/4-depth/2
    data.set([lush(x,z)*255,bare(x,z)*255,shade(x,z)*255,255],4*(j*w+i))
  }
  const t=new T.DataTexture(data,w,h);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
// Feet wear the paths. They're painted as soft, wandering strokes and blended into whatever they cross.
function tracks(){
  const k=20,c=document.createElement('canvas'),g=c.getContext('2d')!
  c.width=width*k;c.height=depth*k
  g.fillRect(0,0,c.width,c.height);g.translate(c.width/2,c.height/2);g.scale(k,k)
  g.strokeStyle='#f00';g.fillStyle='#ff0';g.lineCap='round'
  for(const {a,b,half} of runs){
    const n=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)*3),px=(b.z-a.z)/n,pz=(a.x-b.x)/n
    for(let i=0;i<n;i++){
      const at=(j:number):[number,number]=>{
        const u=j/n,s=(noise(a.x+j*.35,a.z)-.5)*half*.9*Math.sin(u*Math.PI)
        return [a.x+(b.x-a.x)*u+px*3*s,a.z+(b.z-a.z)*u+pz*3*s]
      }
      g.lineWidth=2*half*(.72+.6*noise(b.x+i*.5,b.z))
      g.beginPath();g.moveTo(...at(i));g.lineTo(...at(i+1));g.stroke()
    }
  }
  for(const p of Object.values(spots)){g.beginPath();g.arc(p.x,p.z,.88,0,7);g.fill()}
  const soft=document.createElement('canvas'),s=soft.getContext('2d')!
  soft.width=c.width;soft.height=c.height;s.filter='blur(5px)';s.drawImage(c,0,0)
  const t=new T.CanvasTexture(soft);t.flipY=false;t.anisotropy=4
  return t
}
export const define=(m:T.Material,...names:string[])=>
  Object.assign((m as T.Material&{defines:Record<string,string>}).defines,Object.fromEntries(names.map(n=>[n,''])))
// Dry earth and wood never shine, not even with the sun low behind them.
export const matte=(s:{fragmentShader:string},left:number|string)=>s.fragmentShader=s.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
  reflectedLight.directSpecular*=${left};reflectedLight.indirectSpecular*=${left};`)
export const speckle=`
  float speck(vec2 p){p=fract(p*vec2(.1031,.1097));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
  float speckle(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
    return mix(mix(speck(i),speck(i+vec2(1,0)),f.x),mix(speck(i+vec2(0,1)),speck(i+vec2(1,1)),f.x),f.y);}`
export const bumpy=`
  vec3 bumpy(vec3 at,vec3 n,float h,float k){vec3 a=dFdx(at),b=dFdy(at),p=cross(b,n),q=cross(n,a);float d=dot(a,p);
    return normalize(abs(d)*n-k*sign(d)*(dFdx(h)*p+dFdy(h)*q));}`
// How far each point of a basin is from the paths across it. The water and the stone under it both read this.
function basin(h:{x:number;z:number}){
  const n=128,data=new Uint8Array(n*n*4)
  for(let i=0;i<n*n;i++){
    const d=trail(h.x+((i%n+.5)/n-.5)*14,h.z+((Math.floor(i/n)+.5)/n-.5)*14)
    data.set([255*Math.min(1,Math.max(0,(d+.5)/2)),0,0,255],4*i)
  }
  const t=new T.DataTexture(data,n,n);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true
  return t
}
export const pool={value:basin(hills.b)}
// Duels are fought over bare soil. x is how far the arena above it reaches, y how much light it keeps out.
export const cleared={value:new T.Vector2()}
const uniforms={pool,pieces,cleared,tracks:{value:tracks()},patchwork:{value:patchwork()},worn:{value:worn},dirt:{value:soil.map},
  bridges:{value:bridges.map(([a,b])=>new T.Vector4(a.x,a.y,b.x,b.y))}}
// Lawn and hills share one shader. A hill's own look comes from hills/grounds.ts.
function earth(from:T.MeshStandardMaterial,kind:string,part='WHOLE',middle=new T.Vector3()){
  const hill=grounds[kind]
  const material=from.clone()
  define(material,hill?'MOUND':kind,part)
  material.customProgramCacheKey=()=>kind+part
  material.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms,{middle:{value:middle}});matte(s,`mix(${hill?.shine??.08},1.,glint)`)
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGround,vLocal;uniform vec3 middle;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvLocal=position;vGround=(modelMatrix*vec4(position,1.)).xyz;\n#ifdef PLAIN\nvGround=position;\n#endif\n#ifdef STAGE\nvLocal=position-vec3(middle.x,0.,middle.z);vGround.y+=middle.y;\n#endif')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vGround,vLocal;
      uniform sampler2D tracks,patchwork,worn,dirt,pool;
      uniform vec4 bridges[${bridges.length}];uniform vec2 cleared;${speckle}${bumpy}${finer}${heaped}
      float relief=0.,glint=0.,fine=0.;vec2 lean=vec2(0.);vec3 push=vec3(0.);${hill?.tools??''}`)
    .replace('#include <map_fragment>',`
      #if defined(LAWN) && defined(WHOLE)
        for(int i=0;i<${bridges.length};i++){
          vec2 a=bridges[i].xy,d=bridges[i].zw-a,p=vGround.xz-a;
          float u=dot(p,d)/dot(d,d);
          if(u>0.&&u<1.&&length(p-d*u)<.66)discard;
        }
      #endif
      vec2 at=vGround.xz/vec2(${width}.,${depth}.)+.5;
      vec3 tone=mix(texture2D(map,vMapUv).rgb,texture2D(map,mat2(.39,.41,-.41,.39)*vMapUv).rgb,.45);
      // Where this is, in yards along the slope.
      vec2 here=vMapUv*${(1/material.map!.repeat.x).toFixed(3)};
      // How much of it one pixel covers, and how much of the surface is loose crumbs.
      vec2 hx=dFdx(here),hy=dFdy(here);float pixel=length(abs(hx)+abs(hy)),crumb=1.;
      float grit=dot(tone,vec3(.33)),big=speckle(vGround.xz*.8),small=speckle(vGround.xz*6.);
      #ifdef PLAIN
        float wear=0.;
      #else
        float wear=smoothstep(.3,.7,texture2D(tracks,at).r+(small-.5)*.3+(speckle(vGround.xz*2.3)-.5)*.42+(.24-grit)*.5);
      #endif
      float wet=0.,camp=0.;
      #ifndef PLAIN
        camp=texture2D(tracks,at).g*wear;
      #endif
      vec3 track=texture2D(worn,vMapUv*1.4).rgb;
      #ifdef LAWN
        vec3 land=texture2D(patchwork,at).rgb;
        #ifdef CLEARED
          float far=length(vGround.xz);
          land.g=max(land.g,smoothstep(13.5,10.,far+6.*(big-.5)+2.*(small-.5)));
          land.b=max(land.b,cleared.y*smoothstep(cleared.x+2.,cleared.x-3.,far));
        #endif
        vec3 under=texture2D(dirt,vMapUv*1.5).rgb;
        tone*=mix(vec3(1.2,1.02,.55),vec3(.5,.78,.26),land.r)*(.66+.46*big);
        crumb=smoothstep(.4,.72,land.g+(small-.5)*.3+(grit-.25)*.4);
        tone=mix(tone,under*(1.05+.4*big)*vec3(.92,.88,.78),crumb);crumb=max(crumb,wear);
        track=mix(track*vec3(1.05,.96,.8),under,.25);
        tone=mix(tone,track,wear)*(1.-.62*land.b);
      #else
        #ifdef SKIRT
          float steep=0.;
        #else
          float steep=1.-abs(normalize(cross(dFdx(vGround),dFdy(vGround))).y);
        #endif
        float row=length(vLocal.xz);
        vec2 way=normalize(vLocal.xz+.0001);
        float rill=.6*speckle(way*19.+row*.5)+.4*speckle(way*47.+row*1.1);
        ${hill?.look??''}
        tone=mix(tone,track,wear*.85)*mix(1.,.55,wet);
        #ifdef STAGE
          tone*=1.-.78*cleared.y*smoothstep(cleared.x+2.,cleared.x-3.,6.*length(vGround.xz));
        #endif
      #endif
      ${kind==='p'?'':`{
        // Up close, finer copies of the same photos keep the ground from going blurry.
        vec2 mx=dFdx(vMapUv),my=dFdy(vMapUv);
        fine=1.-smoothstep(.012,.024,pixel);
        ${'cw'.includes(kind)?'// Leaves and chips have their own grain.\n        fine*=max(crumb,wear);':''}
        if(fine>0.){
          if(wear<.97)tone*=mix(1.,finer(map,vMapUv,mx,my),fine*(1.-wear));
          if(wear>.03)tone*=mix(1.,finer(worn,vMapUv*1.4,mx*1.4,my*1.4),fine*wear);
        }
      }`}
      ${'psb'.includes(kind)?'':`
        // Closer still, soil breaks up into crumbs. Feet press them flat, but a few loose ones always lie about.
        float loose=crumb*mix(1.,.4,wear),near=1.-smoothstep(.004,.011,pixel),nearer=1.-smoothstep(.014,.032,pixel);
        if(nearer*loose>${'cw'.includes(kind)?'.13':'0.'}){
          vec4 g=heaped(here/.019,.3,hx/.019,hy/.019),G=heaped(here/.075+7.,.25,hx/.075,hy/.075);float some=near*loose;
          tone*=mix(1.,(.42+1.05*clamp(g.z,0.,1.))*(.75+.5*g.w),some);lean+=g.xy*some*.75;
          float big_=smoothstep(.3,.4,G.z)*step(G.w,mix(.42,.06,wear)*crumb)*nearer;
          tone=mix(tone,tone*(.55+.8*G.z)*(.85+1.1*G.w),big_);lean=mix(lean,lean*.7+G.xy*.85,big_);
        }`}
      diffuseColor.rgb*=tone*(1.-.3*camp);`)
    .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor*(1.-.3*wet),.22,glint);')
    .replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps
      .replace('mapN.xy *= normalScale;',`mapN.xy *= normalScale*(.8-.55*wear)*${(hill?.rough??1).toFixed(2)};
        ${kind==='p'?'':`vec2 mx=dFdx(vNormalMapUv),my=dFdy(vNormalMapUv);
        if(fine>0.)mapN.xy+=.55*fine*((textureGrad(normalMap,turn1*vNormalMapUv*4.3,turn1*mx*4.3,turn1*my*4.3).xy*2.-1.)*turn1+(textureGrad(normalMap,turn2*vNormalMapUv*17.,turn2*mx*17.,turn2*my*17.).xy*2.-1.)*turn2);`}
        mapN.xy+=lean;`)+(hill?'\nnormal=bumpy(-vViewPosition,normal,relief,1.);\npush=(viewMatrix*vec4(push,0.)).xyz;normal=normalize(normal-push+dot(push,normal)*normal);':''))
  }
  return material
}
const lawnMat=earth(moss,'LAWN'),ditchMat=earth(moss,'LAWN','DITCH'),plainMat=earth(moss,'LAWN','PLAIN'),clearMat=earth(moss,'LAWN','PLAIN')
define(clearMat,'CLEARED')
const covers=Object.fromEntries(Object.entries(grounds).map(([id,g])=>[id,earth(photos[g.photo],id)]))
ditchMat.side=T.DoubleSide

// Ledges and paths are exactly ground(). Only the steep faces between them bulge a little.
function mound(id:string,h:typeof hills.g){
  const points:T.Vector2[]=[],bulge:number[]=[]
  for(let j=1;j<profile.length;j++){
    const [r0,y0]=profile[j-1],[r1,y1]=profile[j],n=y0===y1?5:14
    for(let k=j===1?0:1;k<=n;k++){
      const u=k/n
      points.push(new T.Vector2(r0+(r1-r0)*u,y0+(y1-y0)*u))
      bulge.push(y0===y1?0:Math.sin(u*Math.PI))
    }
  }
  points.reverse();bulge.reverse()
  const g=new T.LatheGeometry(points,150,Math.PI),v=g.getAttribute('position')
  for(let i=0;i<v.count;i++){
    const b=bulge[i%points.length],x=v.getX(i)+h.x,z=v.getZ(i)+h.z
    if(b)v.setY(i,v.getY(i)+b*fade(0,.4,trail(x,z))*(.7*noise(x*1.7,z*1.7)+.3*noise(x*5,z*5)-.5)*grounds[id].bulge)
  }
  g.computeVertexNormals()
  const m=new T.Mesh(draped(g,h.x*1.37,h.z*1.73),covers[id])
  m.position.set(h.x,0,h.z);m.receiveShadow=m.castShadow=true
  return m
}
// A shallow ditch under each twig bridge, so the top of the twigs is level with the ground.
function ditch([a,b]:T.Vector2[]){
  const d=b.clone().sub(a),n=Math.ceil(d.length()*4),shape=[[-.68,0],[-.52,-.02],[-.4,-.13],[0,-.17],[.4,-.13],[.52,-.02],[.68,0]]
  const g=new T.PlaneGeometry(1,1,shape.length-1,n),v=g.getAttribute('position')
  for(let i=0;i<v.count;i++){
    const [s,y]=shape[i%shape.length],u=Math.floor(i/shape.length)/n
    const x=a.x+d.x*u+s*d.y/d.length(),z=a.y+d.y*u-s*d.x/d.length()
    v.setXYZ(i,x,y*(.75+.5*noise(x*3,z*3)),z)
  }
  g.computeVertexNormals()
  const m=new T.Mesh(planar(g),ditchMat);m.receiveShadow=true
  return m
}
export function lawn(w=140,d=110,wild=true,clear=false){
  const g=planar(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2))
  // Duels and the lobby are seen much closer, so there the photo is stretched to match.
  const uv=g.getAttribute('uv')
  if(!wild)for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.36,uv.getY(i)*.36)
  const m=new T.Mesh(g,wild?lawnMat:clear?clearMat:plainMat)
  m.receiveShadow=true
  return m
}
// Cloth or sand that carries on past the foot of a hill. at() gives a point's place, or nothing to leave a gap.
export function skirt(id:string,half:number,at:(x:number,z:number)=>[number,number,number]|undefined){
  const h=hills[id],n=90,g=new T.PlaneGeometry(2*half,2*half,n,n).rotateX(-Math.PI/2),v=g.getAttribute('position'),index:number[]=[],gone=new Set<number>()
  for(let i=0;i<v.count;i++){const p=at(v.getX(i),v.getZ(i));if(p)v.setXYZ(i,...p);else gone.add(i)}
  const old=g.index!
  for(let i=0;i<old.count;i+=3){const t=[0,1,2].map(k=>old.getX(i+k));if(!t.some(k=>gone.has(k)))index.push(...t)}
  g.setIndex(index);g.computeVertexNormals()
  const m=new T.Mesh(draped(g,h.x*1.37,h.z*1.73),earth(photos[grounds[id].photo],id,'SKIRT'))
  m.position.set(h.x,0,h.z);m.receiveShadow=true
  return m
}
// The same ground laid out behind a duel. height() shapes it, and middle is where the hill would be, y being how high up it is.
export function stage(id:string,middle:T.Vector3,height:(x:number,z:number)=>number){
  const g=new T.PlaneGeometry(17,12.5,170,125).rotateX(-Math.PI/2).translate(0,0,-2),v=g.getAttribute('position'),m=earth(photos[grounds[id].photo],id,'STAGE',middle)
  for(let i=0;i<v.count;i++)v.setY(i,height(v.getX(i),v.getZ(i)))
  define(m,'PLAIN');g.computeVertexNormals()
  const o=new T.Mesh(planar(g,middle.x,middle.z),m);o.receiveShadow=true
  return o
}
export function landscape(scene:T.Scene){
  scene.add(lawn(),...bridges.map(ditch),...Object.entries(hills).map(([id,h])=>mound(id,h)))
}
