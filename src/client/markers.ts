// Ground cues for the walking player. Eligibility always comes from the rules.
import * as T from 'three'
import { spots } from '../sim/board.ts'
import { ground, scale, type Champion } from '../sim/walk.ts'
import { heaped, pieces } from './detail.ts'
import { reduced } from './motion.ts'
import { yardScene } from './yard.ts'

// Scent the scouts laid down: golden pollen dusted on the ground, glowing. Each patch lies along the slope it's on.
const glow=new T.ShaderMaterial({uniforms:{pieces},transparent:true,premultipliedAlpha:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  vertexShader:`varying vec2 vFrom,vAt;varying float vLit;void main(){
    vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vFrom=position.xz;vAt=position.xz*length(instanceMatrix[0])/.0125+floor(instanceMatrix[3].xz*50.);vLit=instanceColor.r;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader:`varying vec2 vFrom,vAt;varying float vLit;${heaped}
    void main(){
      float d=length(vFrom),soft=1.-smoothstep(0.,1.,d);if(d>1.)discard;
      // Thick in the middle and thinning out. From far off they blend into a glow.
      vec2 at=vAt,dx=dFdx(at),dy=dFdy(at);vec4 g=heaped(at,0.,dx,dy);
      float near=1.-smoothstep(.3,.7,length(abs(dx)+abs(dy))),there=step(g.w,soft*1.05-.08)*step(.12,g.z);
      vec3 pollen=mix(vec3(.52,.25,.02),vec3(.95,.62,.14),clamp(.25+.6*g.z+.3*(g.x-g.y),0.,1.))*(.85+.5*vLit);
      float cover=mix(.42*soft,there*.96,near);
      gl_FragColor=vec4(pollen*cover+vec3(1.,.62,.16)*soft*soft*(.07+.21*vLit),cover);
      #include <colorspace_fragment>
    }`})
const dots=new T.InstancedMesh(new T.CircleGeometry(1,20).rotateX(-Math.PI/2),glow,1200)
dots.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3600),3)
dots.frustumCulled=false
dots.count=0
yardScene.add(dots)
const turn=new T.Quaternion(),up=new T.Vector3(0,1,0),slope=new T.Vector3(),at=new T.Vector3(),size=new T.Vector3(),lit=new T.Color()
const high=(x:number,z:number)=>ground(x*scale,z*scale)/scale
function patch(x:number,z:number,wide:number){
  const e=.06
  slope.set(high(x-e,z)-high(x+e,z),2*e,high(x,z-e)-high(x,z+e)).normalize()
  return new T.Matrix4().compose(at.set(x,high(x,z)+.02,z),turn.setFromUnitVectors(up,slope),size.setScalar(wide))
}
// The patches around a spot never move, so they're worked out once.
const around=new Map<string,T.Matrix4[]>()
const circle=(id:string)=>{
  let c=around.get(id)
  if(!c)around.set(id,c=Array.from({length:40},(_,j)=>patch(spots[id].x+Math.sin(j*.15708)*1.03,spots[id].z+Math.cos(j*.15708)*1.03,.125+.02*Math.sin(j*2.7))))
  return c
}

// The trail leads to the best spot, or to the nearest one if there's no best.
export function guideTrail(a:Champion,legal:string[],time:number,best=''){
  dots.count=0
  if(!legal.length)return ''
  const x=a.x/scale,z=a.z/scale,beat=reduced()?0:time
  const dist=(i:string)=>Math.hypot(x-spots[i].x,z-spots[i].z)
  const nearest=legal.includes(best)?best:legal.reduce((near,i)=>dist(i)<dist(near)?i:near)
  const mark=(m:T.Matrix4,bright:number)=>{dots.setColorAt(dots.count,lit.setScalar(bright));dots.setMatrixAt(dots.count++,m)}
  for(const id of legal)if(dist(id)<=16)circle(id).forEach((m,j)=>mark(m,.55+.45*Math.cos(3*beat-j*.4712)))
  // Measured from the far end, so the patches stay where they are as you walk. The light runs toward the spot.
  const p=spots[nearest],d=dist(nearest)
  for(let k=1.35;k<d-.4;k+=.3)if(d-k<11){
    const w=.105+.025*Math.sin(k*9)
    mark(patch(p.x+(x-p.x)*k/d+.03*Math.sin(k*13),p.z+(z-p.z)*k/d+.03*Math.cos(k*11),w),.5+.5*Math.cos(3.2*beat+k*1.6))
  }
  dots.instanceMatrix.needsUpdate=dots.instanceColor!.needsUpdate=true
  return nearest
}

// Keep both labels legible by stopping the arrow short of each post.
export function orderArrow(from:string,to:string|{x:number;y:number},camera:T.Camera,moving=false){
  if(!spots[from]||typeof to==='string'&&(!spots[to]||from===to))return ''
  function center(id:string){
    const p=spots[id]
    const v=new T.Vector3(p.x,p.y+.13,p.z).project(camera)
    return new T.Vector2((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2)
  }
  const start=center(from),end=typeof to==='string'?center(to):new T.Vector2(to.x,to.y)
  const dir=end.clone().sub(start)
  const pad=innerWidth*.018
  const tip=typeof to==='string'?pad:8
  if(dir.length()<=pad+tip+4)return ''
  dir.normalize()
  // High enough to pass over the spots in between, so it comes down on the one it means.
  const arc=start.clone().lerp(end,.5)
  arc.y-=Math.min(innerHeight*.16,start.distanceTo(end)*.34)
  start.addScaledVector(arc.clone().sub(start).normalize(),pad)
  end.addScaledVector(arc.clone().sub(end).normalize(),tip)
  const curve='M'+start.x+' '+start.y+' Q'+arc.x+' '+arc.y+' '+end.x+' '+end.y
  const trail=moving?Array.from({length:4},(_,i)=>
    `<g fill="#472211"><ellipse rx="4" ry="3"/><circle cx="5" r="2.5"/><circle cx="9" r="3"/>
      <animateMotion path="${curve}" begin="${i*.09}s" dur=".55s" rotate="auto" fill="freeze"/></g>`).join(''):''
  return `<svg width="100%" height="100%" aria-hidden="true"><defs>
    <marker id="point" markerWidth="5" markerHeight="5" refX="4" refY="2.5" orient="auto">
      <path d="M0 0 L5 2.5 L0 5 L1 2.5 Z" fill="#ffe29c"/></marker></defs>
    <path class="path" d="${curve}" fill="none" stroke="#ffe29c" stroke-width="5" marker-end="url(#point)"/>${trail}</svg>`
}
