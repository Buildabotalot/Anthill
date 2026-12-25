// Grass and flowers lean away from ants, then swing back past upright and settle.
// A square of small cells follows your ant. Each one knows which way it's pushed and how fast it's swinging.
import * as T from 'three'

const n=128,cell=.125,span=n*cell,stiff=95,slow=6.2
// Someone on the ground: where, how fast, half as wide as their legs reach, and how far up in the air.
export interface Foot {id:string;x:number;y:number;z:number;vx:number;vz:number;heading:number;size:number;up:number}
const push=new Float32Array(n*n*2),speed=new Float32Array(n*n*2),held=new Float32Array(n*n*2)
const where=new Int32Array(n*n*2),awake=new Uint8Array(n*n),texels=new Uint16Array(n*n*2)
let live:number[]=[],left=0
const map=new T.DataTexture(texels,n,n,T.RGFormat,T.HalfFloatType)
map.wrapS=map.wrapT=T.RepeatWrapping;map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true
export const pressing={press:{value:map},pressed:{value:new T.Vector3()}}
const slot=(i:number,j:number)=>(j&n-1)*n+(i&n-1)
function each(x:number,z:number,r:number,act:(k:number,dx:number,dz:number,d:number)=>void){
  for(let j=Math.floor((z-r)/cell);j<=(z+r)/cell;j++)for(let i=Math.floor((x-r)/cell);i<=(x+r)/cell;i++){
    const dx=(i+.5)*cell-x,dz=(j+.5)*cell-z,d=Math.hypot(dx,dz),k=slot(i,j)
    if(d>=r)continue
    if(!awake[k]){awake[k]=1;where[2*k]=i;where[2*k+1]=j;live.push(k)}
    act(k,dx,dz,d)
  }
}
const rest=(k:number)=>{awake[k]=0;push[2*k]=push[2*k+1]=speed[2*k]=speed[2*k+1]=texels[2*k]=texels[2*k+1]=0}
export function clearPress(){
  if(live.length)map.needsUpdate=true
  live.forEach(rest);live=[];left=0;pressing.pressed.value.z=0
}
// x and z are the middle of the square. Returns whether anything is still swinging.
export function pressGrass(feet:Foot[],x:number,z:number,dt:number){
  pressing.pressed.value.set(x,z,1)
  for(left=Math.min(.05,left+dt);left>=1/60;left-=1/60)step(feet,x,z,1/60)
  return live.length>0
}
function step(feet:Foot[],x:number,z:number,dt:number){
  const inside=(a:number,b:number,gap:number)=>Math.max(Math.abs(a-x),Math.abs(b-z))<span/2-gap
  for(const f of feet)if(f.up<.2&&inside(f.x,f.z,1)){
    const fast=Math.hypot(f.vx,f.vz),r=f.size*(1.8+Math.min(.5,fast*.09)),ahead=.7*Math.min(1,fast/2)/Math.max(.01,fast)
    each(f.x,f.z,r,(k,dx,dz,d)=>{
      // Out to the sides, and forward where the ant is walking into it.
      const a=1.1*Math.min(1,2.2*(1-d/r)),x=dx/Math.max(.02,d)+f.vx*ahead,z=dz/Math.max(.02,d)+f.vz*ahead,o=Math.max(.3,Math.hypot(x,z))
      if(a>Math.hypot(held[2*k],held[2*k+1])){held[2*k]=x*a/o;held[2*k+1]=z*a/o}
    })
  }
  if(live.length)map.needsUpdate=true
  live=live.filter(k=>{
    const touched=held[2*k]||held[2*k+1]
    let still=!touched
    for(const i of [2*k,2*k+1]){
      speed[i]+=(touched?(held[i]-push[i])*420-speed[i]*34:-push[i]*stiff-speed[i]*slow)*dt
      push[i]+=speed[i]*dt;held[i]=0
      texels[i]=T.DataUtils.toHalfFloat(push[i])
      if(Math.abs(push[i])>.004||Math.abs(speed[i])>.03)still=false
    }
    if(!still&&inside(where[2*k]*cell,where[2*k+1]*cell,.2))return true
    rest(k);return false
  })
}
// How far plants at a point lean, east and south. 1 is nearly flat.
export function leaning(x:number,z:number){
  const k=slot(Math.floor(x/cell),Math.floor(z/cell))
  return [push[2*k],push[2*k+1]]
}
// Turns the push into a bend that grows from the root up. base is the ground it stands on and tall is its full height.
export const trodden=`
  uniform sampler2D press;uniform vec3 pressed;
  vec3 trodden(vec3 p,float base,float tall,float give){
    vec2 at=(modelMatrix*vec4(instanceMatrix[3].xyz,1.)).xz,edge=abs(at-pressed.xy);
    if(pressed.z<.5||max(edge.x,edge.y)>${(span/2-.5).toFixed(1)})return p;
    vec2 way=texture2D(press,at/${span.toFixed(1)}).xy*give;
    float much=length(way);
    if(much<.003)return p;
    float h=max(0.,(mat3(instanceMatrix)*p).y+instanceMatrix[3].y-base),lean=1.25*min(much,1.3)*min(1.,h/tall);
    vec3 move=vec3(way.x/much*h*sin(lean),h*(cos(lean)-1.),way.y/much*h*sin(lean));
    vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
    return p+vec3(dot(move,a)/dot(a,a),dot(move,b)/dot(b,b),dot(move,c)/dot(c,c));}`
// For plants without a wind of their own. give is how easily they bend. head is for a flower on top of a stem.
export function springy<M extends T.Material>(m:M,give:number,head=false){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'springy'
  m.onBeforeCompile=(s,r)=>{
    before.call(m,s,r);Object.assign(s.uniforms,pressing)
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n#ifdef USE_INSTANCING'+trodden+'\n#endif')
      .replace('#include <project_vertex>',`#ifdef USE_INSTANCING
        transformed=trodden(transformed,${head?'0.,instanceMatrix[3].y':'instanceMatrix[3].y,length(instanceMatrix[1].xyz)'},${give.toFixed(2)});
        #endif
        #include <project_vertex>`)
  }
  return m
}
