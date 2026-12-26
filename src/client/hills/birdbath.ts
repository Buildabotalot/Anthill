// Round stone tiers holding shallow water.
import * as T from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, Field, leafMat, leafShape, lump, pick, plant, sheet, solo, stony, stream, trio, wind } from '../kit.ts'
import { finer, heaped, pieces } from '../detail.ts'
import { fade, noise, pool, speckle, stone, trail } from '../terrain.ts'
import { shore } from './grounds.ts'
import { clear, note, polar, stoneTones } from './place.ts'
import { hills } from '../../sim/board.ts'

// Curb stones with rounded edges and the same photo as the rest, each showing a different part of it.
export const curbMat=clearView(stone.clone());curbMat.normalScale.setScalar(1.3)
const clear_=curbMat.onBeforeCompile
curbMat.customProgramCacheKey=()=>'curb'
curbMat.onBeforeCompile=(s,r)=>{
  clear_.call(curbMat,s,r)
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vSpot;')
    .replace('#include <uv_vertex>','#include <uv_vertex>\nvSpot=position;vec2 other=instanceMatrix[3].xz*vec2(.37,.71);vMapUv+=other;vNormalMapUv+=other;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vSpot;${finer}`)
    .replace('#include <map_fragment>',`#include <map_fragment>
      diffuseColor.rgb*=finer(map,vMapUv,dFdx(vMapUv),dFdy(vMapUv));
      diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.4)*mix(vec3(.42,.46,.38),vec3(1.),smoothstep(-.17,-.02,vSpot.y+.05*sin(vMapUv.x*31.)));`)
}
export const block=(()=>{
  const half=[.5,.18,.16],round=.05,g=mergeVertices(new T.BoxGeometry(1,1,1,12,5,5).deleteAttribute('uv').deleteAttribute('normal')),p=g.getAttribute('position'),v=new T.Vector3(),q=new T.Vector3()
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).multiply(q.set(2*half[0],2*half[1],2*half[2]))
    q.set(...half.map((h,k)=>Math.min(h-round,Math.max(round-h,v.getComponent(k)))) as [number,number,number])
    v.sub(q);if(v.length()>0)v.setLength(round)
    v.add(q).multiplyScalar(1-.09*noise(q.x*5+4,q.y*9+q.z*13)-.05*noise(q.x*17,q.z*21+q.y*17));p.setXYZ(i,v.x,v.y,v.z)
  }
  g.computeVertexNormals()
  // Lay the photo on from whichever side a face looks to.
  const f=g.toNonIndexed(),n=f.getAttribute('normal'),a=f.getAttribute('position'),uv=new Float32Array(a.count*2)
  for(let i=0;i<a.count;i+=3){
    const m=[0,1,2].map(k=>Math.abs(n.getComponent(i,k)+n.getComponent(i+1,k)+n.getComponent(i+2,k))),top=m.indexOf(Math.max(...m))
    for(let j=i;j<i+3;j++)uv.set(top===0?[a.getZ(j),a.getY(j)]:top===1?[a.getX(j),a.getZ(j)]:[a.getX(j),a.getY(j)],2*j)
  }
  return f.setAttribute('uv',new T.BufferAttribute(uv,2))
})()
// The water is a few millimeters deep, so an ant can wade it. It's clear: what you see is the stone under it,
// lines of light the ripples throw on the bottom, and the sky, more of it the lower you look.
function pond(size:number){
  const water=new T.MeshStandardMaterial({color:'#46553f',roughness:.04,metalness:0,transparent:true,premultipliedAlpha:true,envMapIntensity:.8,depthWrite:false})
  water.customProgramCacheKey=()=>'water'+size
  water.onBeforeCompile=s=>{
    s.uniforms.wind=wind;s.uniforms.pool=pool;s.uniforms.pieces=pieces
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;varying vec2 vSpot;')
      .replace('#include <begin_vertex>',`#include <begin_vertex>\nvSpot=position.xz;vAt=(modelMatrix*vec4(position,1.)).xyz/${size.toFixed(1)};`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vAt;varying vec2 vSpot;uniform float wind;uniform sampler2D pool;${heaped}${shore}
      float high=0.;
      float lines(vec2 p){vec2 q=p+.22*vec2(high,-high);
        float a=1.-abs(2.*swept(q*4.6+wind*.2).z-1.),b=1.-abs(2.*swept(q*5.3-wind*.17+30.).z-1.);return pow(a,11.)*b+pow(b,11.)*a;}`)
      .replace('#include <color_fragment>',`#include <color_fragment>
        float deep=shore(pool,vSpot);if(deep<0.)discard;
        // From across the yard it's the blue you'd expect of a pool.
        float bed=smoothstep(0.,.6,deep),far=smoothstep(4.,22.,vViewPosition.z/${size.toFixed(1)});
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.12,.36,.46),far);`)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        {vec3 one=swept(vAt.xz*2.1+wind*.22),two=swept(vAt.xz*4.7-wind*.31);high=one.z+.5*two.z;
        vec2 tip=-(one.xy*2.1+two.xy*2.35)*.004*smoothstep(0.,.25,deep);
        // It clings to the stone at its edge, and the curve there catches the light.
        if(deep<.16)tip+=(deep-vec2(shore(pool,vSpot+vec2(.02,0.)),shore(pool,vSpot+vec2(0.,.02))))/.02*.55*exp(-deep*28.);
        normal=normalize(normal+(viewMatrix*vec4(tip.x,0.,tip.y,0.)).xyz);}`)
      .replace('#include <opaque_fragment>',`
        float low=pow(1.-clamp(dot(normalize(vViewPosition),normal),0.,1.),5.),cover=mix(.03,.34,bed)+.42*far;
        gl_FragColor=vec4(totalDiffuse*cover+totalSpecular+dot(totalDiffuse,vec3(.4,.5,.1))*vec3(1.,.96,.8)*lines(vAt.xz)*1.1*bed*(1.-low),max(cover,.04+.96*low));`)
      .replace('#include <premultiplied_alpha_fragment>','')
  }
  return water
}
// In a duel everything is six times as big.
export const water=pond(1),wide=pond(6)
// A feather somebody dropped.
export const quill=sheet(90,10,(u,t)=>{
  // Loose down at the bottom, and a few places where the barbs have come apart.
  const split=1-.3*Math.max(0,1-9*Math.abs(((t*5.3+(u<0?.3:0))%1)-.5))*fade(.3,.5,t),down=.5+.5*Math.sin(t*170+u)
  const w=t<.14?.014:.31*Math.sin(Math.PI*Math.min(1,.1+(t-.14)*1.03))**.55*(u<0?.72:1)*split*(1-.35*down*fade(.4,.16,t))
  return [u*w+.16*Math.sin(t*2.6),.04+.16*(t-.45)**2+.07*u*u-.03*Math.abs(u),(t-.5)*3.2+Math.abs(u)*w*.7]
})
export const vane=clearView(plant('feather',.35,`
  float run=t*3.2-side*.2,barb=.5+.5*sin(run*260.),near=1.-smoothstep(.3,1.2,fwidth(run)*260.);
  // Gray, darker toward the end, with a pale tip.
  c*=mix(.95,.34,smoothstep(.45,.86,t+.1*side));c=mix(c,vec3(.62,.6,.55),smoothstep(.9,.97,t+.05*side));
  c*=.86+.28*speckle(vec2(run*22.,side*2.));c*=1.-.45*barb*near;
  c=mix(c,vec3(.72,.66,.54)*(1.1-side*4.),smoothstep(.075,.05,side));`,{color:'#7f8589',roughness:.55}))
export const gravel=[1,2,3].map(s=>lump(3,s+60,.35)),gravelMat=clearView(stony('pebble',2.2,1,.6,1.35,.02,{roughness:.45}))
export function birdbath(scene:T.Object3D){
  const r=stream(23),h=hills.b,curbs=new Field(block,curbMat)
  for(const [from,to,level] of [[2.38,3.96,2.45],[5.2,6.64,1.04]]){
    const g=new T.RingGeometry(from,to,170,1).rotateX(-Math.PI/2),m=new T.Mesh(g,water);m.position.set(h.x,level,h.z);m.receiveShadow=true;m.renderOrder=-1;scene.add(m)
    // A low curb keeps the water in, open wherever a path crosses.
    for(let deg=0;deg<360;){
      const len=.62+.3*r(),step=len/to*57.3,q=polar('b',deg+step/2,to+.07)
      if(trail(q.x,q.z)>len*.5)curbs.add(q.x,level+.02,q.z,len*1.02,1+.2*r(),1+.15*r(),.07*(r()-.5),q.a+.05*(r()-.5),.05*(r()-.5),pick(r,['#c9c8c0','#ffffff','#b3b5b0','#e8e2d2']))
      deg+=step
    }
  }
  curbs.build(scene)
  const pebbles=trio(gravel,gravelMat)
  for(let i=0;i<150;i++){
    const deg=360*r(),ring=r(),d=ring<.4?(r()<.5?5.45:6.42)+.1*r():ring<.6?2.6+1.2*r():8+1.5*r()**2,p=polar('b',deg,d),k=d>7.9?.12+.34*r()**2:d>5?.05+.06*r():.08+.16*r()
    // None under the feather or the leaf.
    if(d<4&&(Math.abs(deg-44)<34||Math.abs(deg-314)<16))continue
    if(clear(p.x,p.z)>k*.8&&note('b','pebble',p.x,p.z,k,p.y+k))pebbles.add(r,p.x,p.y+k*.25,p.z,k,k*.62,k*(.8+.4*r()),r()*.4,r()*6.3,r()*.4,pick(r,stoneTones))
  }
  pebbles.build(scene)
  // A feather and a leaf float on the upper ring, clear of the paths.
  const f=polar('b',44,3.2),q=solo(scene,quill,vane,f.x,f.y+.08,f.z);q.rotation.y=f.a+1.75
  note('b','feather',f.x,f.z,.5,f.y+.28)
  const l=polar('b',-46,3.22),leaf=new Field(leafShape(0,.35),leafMat);leaf.add(l.x,l.y+.1,l.z,1.25,.7,1.15,0,2,0,'#8a9a3c');leaf.build(scene)
  note('b','leaf',l.x,l.z,.6,l.y+.28)
}
