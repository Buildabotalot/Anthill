// Drape a soft colony-colored patch over each occupied spot, light up the ones you can use and ring your pick.
import { ease, progress, reduced } from './motion.ts'
import * as T from 'three'
import { ids, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import type { World } from '../sim/world.ts'
import { color } from './art.ts'
import { software } from './arena.ts'
import { landing } from './flags.ts'
import { lines, point, styleOf } from './lines.ts'
import { between } from './zoom.ts'

// What the player can act on right now. With something in hand, every other spot steps back.
export const lights={on:[] as string[],aim:'',carrying:false,dim:0}
const drape=(x:number,z:number)=>ground(x*scale,z*scale)/scale
// Painted on the ground: drawn after the ground and before the ants. From far out a circle lies flat and shows through
// slopes, so it's a clean circle everywhere. Up close it follows the ground.
export const painted={transparent:false,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,toneMapped:false,depthWrite:false,polygonOffset:true} as const
const near={value:0}
const flat=(s:T.WebGLProgramParametersWithUniforms)=>{
  s.uniforms.near=near
  s.vertexShader='uniform float near;attribute float level;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.y=mix(level,transformed.y,near);')
}
// A ring of light lying on the ground. fade says how bright it is from its inner edge, 0, to its outer edge, 1.
function band(x:number,z:number,inner:number,outer:number,parts:number,fade:(r:number)=>number){
  const shape=new T.RingGeometry(inner,outer,56,parts).rotateX(-Math.PI/2).translate(x,0,z)
  const p=shape.getAttribute('position'),tint=new Float32Array(p.count*4)
  for(let i=0;i<p.count;i++){
    const r=(Math.hypot(p.getX(i)-x,p.getZ(i)-z)-inner)/(outer-inner)
    p.setY(i,drape(p.getX(i),p.getZ(i))+.06)
    tint.set([1,1,1,fade(Math.min(1,Math.max(0,r)))],i*4)
  }
  return leveled(shape.setAttribute('color',new T.BufferAttribute(tint,4)),x,z)
}
const leveled=(shape:T.BufferGeometry,x:number,z:number)=>
  shape.setAttribute('level',new T.BufferAttribute(new Float32Array(shape.getAttribute('position').count).fill(drape(x,z)+.06),1))
const light=(tint:string)=>new T.MeshBasicMaterial({...painted,color:tint,vertexColors:true,side:T.DoubleSide,opacity:0,polygonOffsetFactor:-5})
// A light wash and a thin ring. Up close the wash drains away, so you see what it's lying on.
// When a spot changes hands the new color spreads out over the old one.
const looks=()=>({style:{value:0},before:{value:0},old:{value:new T.Color()},held:{value:0},grown:{value:1}})
function thins(m:T.MeshBasicMaterial,look:ReturnType<typeof looks>){
  m.onBeforeCompile=s=>{
    flat(s)
    Object.assign(s.uniforms,look,{point})
    s.vertexShader='varying vec2 across;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nacross=uv*2.-1.;')
    s.fragmentShader='varying vec2 across;uniform float near,style,before,held,grown;uniform vec3 old;\n'+lines+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float r=length(across),px=length(vec2(dFdx(r),dFdy(r))),fresh=smoothstep(r-px,r+px,grown*1.03),here=mix(held,1.,fresh);
      vec2 ink=inked(mix(before,style,step(.5,fresh)),r-.76,atan(across.x,across.y)/6.2832+.5,4.775,px*point);
      // The wash, then the dark edge over it, then the line.
      float wash=.4*(1.-near)*vColor.a,edge=.68*ink.y,under=edge+wash*(1.-edge),all=ink.x+under*(1.-ink.x);
      vec3 own=mix(old,diffuse,fresh);
      diffuseColor=vec4((own*(ink.x+wash*(1.-edge)*(1.-ink.x))+vec3(.012,.006,.003)*edge*(1.-ink.x))/max(all,.001),opacity*all*here);`)
  }
  return m
}
export function territory(scene:T.Scene){
  const group=new T.Group()
  scene.add(group)
  let then=0
  const patches=ids.map(id=>{
    const {x,z}=spots[id]
    const shape=new T.RingGeometry(0,1.65,40,12).rotateX(-Math.PI/2).translate(x,0,z)
    const p=shape.getAttribute('position')
    const tint=new Float32Array(p.count*4)
    for(let i=0;i<p.count;i++){
      const a=p.getX(i),b=p.getZ(i)
      p.setY(i,drape(a,b)+.02)
      const r=Math.hypot(a-x,b-z)
      tint.set([1,1,1,1-T.MathUtils.smoothstep(r,.65,1.65)],i*4)
    }
    shape.setAttribute('color',new T.BufferAttribute(tint,4))
    const look=looks(),mesh=new T.Mesh(shape,thins(new T.MeshBasicMaterial({
      ...painted,vertexColors:true,side:T.DoubleSide,opacity:.85,polygonOffsetFactor:-4
    }),look))
    const halo=new T.Mesh(band(x,z,.95,2.2,14,r=>Math.min(1,r*5)*(1-r)**1.6),light('#fff3bd'))
    leveled(shape,x,z)
    halo.material.onBeforeCompile=flat
    mesh.renderOrder=halo.renderOrder=1
    group.add(mesh,halo)
    let last:string|undefined,changed=-1,lit=0,pulse=0
    const mine=new T.Color(),gold=new T.Color('#ffd24a')
    return (s:World,time:number,dt:number)=>{
      const owner=s.posts[id].owner,whose=owner&&color(owner),on=Number(lights.on.includes(id))
      if(last!==whose){
        // On a crown the color waits for the new flag to go in.
        changed=last===undefined?-1:Math.max(time,landing(id))
        look.old.value.copy(mine);look.before.value=look.style.value;look.held.value=last?1:0
        last=whose
        mine.set(color(owner||'4'));look.style.value=styleOf(owner)
      }
      // Up close the thin ring turns gold when it's your pick.
      const chosen=lights.aim===id?near.value:0
      mesh.material.color.copy(mine).lerp(gold,chosen)
      mesh.visible=!!owner||chosen>0
      const t=changed<0?1:progress(time-changed,'land')
      look.grown.value=t
      const was=lit
      if(on&&!lit)pulse=time
      lit=toward(lit,on,dt/.2)
      halo.visible=lit>0
      mesh.material.depthTest=halo.material.depthTest=near.value>.95
      // Pulse once when the choice appears, then settle at the steady highlight.
      const wave=software||reduced()?0:1-progress(time-pulse-1.5,'screen')
      halo.material.opacity=ease(lit)*(.9+wave*(.18*Math.sin(3.4*time)-.08))*(1-.7*near.value)
      mesh.material.opacity=.85*(1-.62*ease(lights.dim)*(1-lit))*(owner?1:chosen)
      return mesh.visible&&t<1||lit!==was||on>0&&wave>0
    }
  })
  const ring=new T.Mesh(band(0,0,1.42,1.8,6,r=>Math.min(1,3*r,3-3*r)),light('#ffd24a'))
  // It lies flat and shows through a slope, so it's a clean circle everywhere.
  ring.geometry.getAttribute('position').array.forEach((_,i,p)=>{if(i%3===1)p[i]=0})
  ring.material.depthTest=false;ring.renderOrder=2
  group.add(ring)
  let aim='',shown=0,since=0
  const from=new T.Vector3()
  // The ring slides from pick to pick.
  function pick(time:number,dt:number){
    if(aim!==lights.aim){
      if(lights.aim){
        const {x,y,z}=spots[lights.aim]
        from.copy(shown?ring.position:ring.position.set(x,y,z));since=time
      }
      aim=lights.aim
    }
    const was=shown,u=progress(time-since,'pick'),to=spots[aim]
    shown=toward(shown,Number(!!aim),dt/.12)
    ring.visible=shown>0
    if(to)ring.position.lerpVectors(from,ring.position.set(to.x,to.y+.13,to.z),u)
    ring.material.opacity=shown*(1-near.value)
    return shown!==was||u<1&&!!aim
  }
  return (s:World,visible:boolean,time:number)=>{
    group.visible=visible
    if(!visible)return false
    near.value=between(36,14)
    const dt=Math.min(.1,Math.max(0,time-then)),was=lights.dim
    then=time
    lights.dim=toward(was,Number(lights.carrying),dt/.15)
    let moving=lights.dim!==was
    for(const update of patches)if(update(s,time,dt))moving=true
    return pick(time,dt)||moving
  }
}
const toward=(v:number,to:number,step:number)=>v<to?Math.min(to,v+step):Math.max(to,v-step)
