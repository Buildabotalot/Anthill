// A flag on every crown somebody holds: a piece of petal in the colony's color, tied to a toothpick, waving in a light
// wind. When a crown changes hands the old one is knocked down and the new one goes in with a puff of dust and petals.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { crowns, spots } from '../sim/board.ts'
import type { World } from '../sim/world.ts'
import { color } from './art.ts'
import { side } from './crowd.ts'
import { clamp, height as floor, mix, smooth } from './grip.ts'
import { clearView, plant, sheet, stream, tube, type Rand } from './kit.ts'
import { ease, reduced } from './motion.ts'
import { grains, kinds, puffs, room, surface } from './scuff.ts'
import { trail } from './terrain.ts'
import { away, grow } from './zoom.ts'

const tall=1,long=.78,most=28
// Seconds after a crown is taken: the new flag starts down, goes in, and everything has settled.
const reach=.34,plantAt=.52,over=1.5
const hits:Record<string,number>={}
// When the new flag goes into the ground, so the color can spread from there.
export const landing=(id:string)=>hits[id]??0

// ---- Shapes ----
// part says what a point belongs to: 0 the toothpick, 1 the petal and 2 the grass it's tied with.
const mark=(g:T.BufferGeometry,part:number)=>g.setAttribute('part',new T.BufferAttribute(new Float32Array(g.getAttribute('position').count).fill(part),1))
const nibble=(v:number)=>Math.sin(v*23)*.5+Math.sin(v*41+2)*.3+Math.sin(v*67+4)*.2
// Cut from a petal: straight where it's tied, wider further out, with a notch in the end and an edge left by jaws.
const cloth=sheet(20,10,(u,t)=>{
  const half=.215*(.86+.3*Math.sin(Math.PI*Math.min(1,.1+t*.86)))+.008*nibble(t+u*.3)
  return [-long*t*(1-.2*(1-Math.abs(u))**1.5*t**3-.14*u**4*t**5)-.008*t*nibble(u+3),half*u+.735,0]
})
// Pointed at the bottom, with the grooves a lathe leaves at the top.
const pick=tube(24,8,t=>[0,-.14+(tall+.14)*t,0,t>.99?.004:.02*Math.min(1,.2+t*7)*(t>.86&&t<.97?1-.22*Math.max(0,Math.sin((t-.86)*171)):1)])
const tie=(y:number,lean:number)=>mergeGeometries([0,1,2].map(i=>new T.TorusGeometry(.0235,.006,5,12).rotateX(Math.PI/2+lean*(i-1)).translate(0,y+i*.011,0)))
const shape=mergeGeometries([mark(pick,0),mark(cloth,1),mark(tie(.565,.3),2),mark(tie(.895,.25),2)])
const petal=sheet(4,2,(u,t)=>[u*.3*Math.sin(Math.PI*(.12+.8*t))**.7,.16*Math.sin(t*2.6)+.1*u*u,t-.5])

// ---- The wind ----
// state is what sets one flag apart: when it waves, how far it's unrolled and how much of it can be seen.
const breeze={value:0},afar={value:0}
const waving=(s:{uniforms:Record<string,T.IUniform>;vertexShader:string})=>{
  s.uniforms.breeze=breeze
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    attribute float part;attribute vec3 state;uniform float breeze;varying float vPart,vSeen;
    vec3 blown(vec2 q){
      // Waves run out from the toothpick and grow as they go. In a lull it hangs a little.
      float s=-q.x,t=s/${long.toFixed(2)},a=breeze+state.x,gust=.72+.2*sin(a*.53)+.16*sin(a*1.27+1.),shut=1.-state.y;
      float off=smoothstep(0.,.85,t)*gust*(.082*sin(8.5*s-4.2*a+1.7*q.y)+.025*sin(16.*s-6.9*a+4.4*q.y))+s*.15*sin(a*.61)+shut*.04*sin(s*44.);
      return vec3(-s*mix(1.,.1,shut),q.y-t*t*(.14*(1.15-gust)+.14*shut),off);
    }`)
    .replace('#include <beginnormal_vertex>',`vec3 objectNormal=normal;bool soft=part>.5&&part<1.5;
      if(soft){vec2 q=position.xy;vec3 o=blown(q);objectNormal=normalize(cross(blown(q+vec2(.01,0.))-o,blown(q+vec2(0.,.01))-o));}`)
    .replace('#include <begin_vertex>','vec3 transformed=part>.5&&part<1.5?blown(position.xy):position;vPart=part;vSeen=state.z;')
}
const skin=plant('flag',.22,`
  if(vPart<.5)c=vec3(.62,.42,.21)*(.8+.35*speckle(vec2(vUv.x*14.,vUv.y*5.)));
  else if(vPart>1.5)c=vec3(.3,.34,.1);
  else{
    // Veins fan out from the toothpick, and light comes through the thin edges.
    float v=(vUv.x-.5)*2.,q=v*mix(5.5,8.5,t*t)+.5*sin(t*4.+v*3.)+.12*sin(t*21.+v*9.),near=1.-smoothstep(.1,.3,fwidth(q));
    c=pow(c,vec3(1.15))*mix(.5,.82,smoothstep(0.,.4,t))*(1.-.22*near*(1.-.6*t)*smoothstep(.2,0.,abs(fract(q)-.5)))*(.9+.2*speckle(vUv*vec2(26.,44.)));
    c=mix(c,c*1.2+.02,.6*max(smoothstep(.8,1.,side),smoothstep(.86,1.,t)));
  }`,{roughness:.82,envMapIntensity:.6})
const lit=skin.onBeforeCompile
skin.onBeforeCompile=(s,r)=>{
  lit.call(skin,s,r);waving(s);s.uniforms.afar=afar
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying float vPart,vSeen;uniform float afar;')
    .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      if(vSeen<fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))discard;`)
    // Sun comes through a petal in the petal's color, not a leaf's.
    .replace('vec3(1.15,1.1,.45)','vec3(1.)')
    // Enough of its own color to read in the shade from above. Up close the light does it.
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nif(vPart>.5&&vPart<1.5)totalEmissiveRadiance+=diffuseColor.rgb*mix(.05,.3,afar);')
}
const shadow=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
shadow.onBeforeCompile=waving

// ---- Planting ----
// Behind the spot as you see it from above, clear of its ants, its number and the path up to it.
const foot=(id:string)=>{const {x,z}=spots[id];return side(id)>0?[x+.15,z-1.22]:[x+1.05,z-.66]}
interface Petal { x:number; y:number; z:number; way:number; out:number; up:number; size:number; spin:number; at:number; tint:string }
const r:Rand=stream(5),loose:Petal[]=[]
function burst(id:string,k:number,time:number,tint:string){
  const [x,z]=foot(id),y=floor(x,z),kind=kinds[surface(x,z,trail)],wide=k**1.5,big=k**2.2
  // Cloth and stone have little to throw up, so there it's the dust off everyone's feet.
  const dust=kind.haze>.3?kind:kinds.path
  for(let i=0;i<10&&puffs.length<room.puffs;i++){
    const a=6.283*(i+r())/10,s=Math.sin(a),c=Math.cos(a),push=(.5+.4*r())*wide,size=.1*big
    puffs.push({x:x+s*.1*wide,y:y+size*.5,z:z+c*.1*wide,vx:s*push,vy:.25*wide,vz:c*push,size,grow:size*(3.2+1.5*r()),low:y,haze:dust.haze*(1.1+.6*r()),color:dust.dust,age:0,life:.6+.35*r(),seed:9*r()})
  }
  for(let i=0;i<22&&grains.length<room.grains;i++){
    const a=6.283*r(),w=(.25+.5*r())*wide
    grains.push({x,y:y+.02,z,vx:Math.sin(a)*w,vy:(.7+.8*r())*Math.sqrt(wide),vz:Math.cos(a)*w,size:dust.size*(.7+r())*wide,color:dust.colors[Math.floor(r()*dust.colors.length)],age:0,life:.1+.2*r(),turn:6.3*r(),spin:(r()-.5)*30,wet:false,down:false})
  }
  for(let i=0;i<14;i++)loose.push({x,y,z,way:6.283*(i+r())/14,out:(.55+.75*r())*k,up:(1.5+1.1*r())*k,size:(.095+.06*r())*wide,spin:4+7*r(),at:time,tint})
}
export function flags(scene:T.Scene){
  // Two for each crown: the one that stands there, and the one that's falling.
  const n=crowns.length*2,state=new T.InstancedBufferAttribute(new Float32Array(n*3),3),many=new T.InstancedMesh(shape,clearView(skin),n)
  shape.setAttribute('state',state);many.customDepthMaterial=shadow
  const bits=new T.InstancedMesh(petal,plant('shreds',.7,'c*=.85+.2*t;'),most)
  for(const mesh of [many,bits]){
    mesh.setColorAt(0,new T.Color());mesh.count=0;mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
    // After the washes of color, which would show through it.
    mesh.renderOrder=3;scene.add(mesh)
  }
  const each=crowns.map(id=>({id,whose:'',was:'',at:-9,thrown:true})),at=new T.Object3D(),tint=new T.Color()
  let then=0,turn=0,fresh=true
  function put(tone:string,phase:number,open:number,seen:number){
    at.updateMatrix();many.setMatrixAt(many.count,at.matrix);many.setColorAt(many.count,tint.set(tone))
    state.setXYZ(many.count++,phase,open,seen)
  }
  // Says whether a flag is going up, so the yard has to keep drawing.
  return (s:World,time:number)=>{
    const dt=clamp(time-then,0,.1),calm=reduced(),far=away(),k=grow(tall,2.5)
    then=time;afar.value=far;if(!calm)breeze.value+=dt
    const moved=each.filter(c=>c.whose!==(s.posts[c.id].owner&&color(s.posts[c.id].owner)))
    // Only one crown falls at a time. Anything else is a new match, and its flags are already up.
    const taken=!fresh&&s.turn>=turn&&moved.length===1&&!!s.posts[moved[0].id].owner
    fresh=false;turn=s.turn
    for(const c of moved){
      c.was=c.whose;c.whose=s.posts[c.id].owner&&color(s.posts[c.id].owner)
      c.at=taken?time:-9;c.thrown=!taken||calm
      if(taken)hits[c.id]=time+(calm?0:plantAt)
    }
    many.count=bits.count=0
    let busy=false
    each.forEach((c,i)=>{
      const [x,z]=foot(c.id),y=floor(x,z),age=time-c.at,since=age-plantAt,turned=mix(.42,.2,far)+.08*Math.sin(i*2.1),lean=-mix(.1,.3,far)
      if(age<over)busy=true
      at.scale.setScalar(k);at.rotation.order='XYZ'
      if(c.whose&&(calm||age>reach)){
        // It comes down fast, goes in a little deep, and shakes until it's still.
        const down=calm?1:clamp((age-reach)/(plantAt-reach),0,1),after=Math.max(0,since),shake=since>0&&!calm?.13*Math.exp(-5.5*after)*Math.sin(34*after):0
        at.position.set(x,y+k*(1.25*(1-down*down)-.07*Math.exp(-9*after)*Number(age<over)),z)
        at.rotation.set(lean+shake,turned,shake*.6)
        put(c.whose,i*7.3,calm?1:mix(.06,1,smooth(since/.6)),calm?ease(age/.25):clamp((age-reach)/.08,0,1))
      }
      if(c.was&&age<(calm?.25:.7)){
        // Knocked off the hill, away from the spot.
        at.position.set(x,y,z)
        at.rotation.set(lean-(calm?0:1.75*Math.min(1,(age/.42)**2)),turned,calm?0:.5*Math.min(1,(age/.42)**2))
        put(c.was,i*7.3,1,calm?1-ease(age/.25):1-smooth((age-.42)/.24))
      }
      if(since>=0&&!c.thrown){c.thrown=true;burst(c.id,k,time,c.whose)}
    })
    for(let i=loose.length;i--;)if(time-loose[i].at>.98)loose.splice(i,1)
    for(const p of loose.slice(-most)){
      const t=time-p.at,d=p.out*(1-Math.exp(-3.4*t)),px=p.x+Math.sin(p.way)*d,pz=p.z+Math.cos(p.way)*d
      at.position.set(px,Math.max(floor(px,pz)+.03,p.y+k*.2+p.up*t-2.5*k*t*t),pz)
      at.rotation.set(p.spin*t,p.way+2*t,p.spin*.7*t);at.scale.setScalar(p.size*Math.min(1,t*14)*Math.min(1,(.98-t)*6));at.updateMatrix()
      bits.setMatrixAt(bits.count,at.matrix);bits.setColorAt(bits.count++,tint.set(p.tint))
    }
    for(const mesh of [many,bits])mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
    state.needsUpdate=true
    return busy
  }
}
