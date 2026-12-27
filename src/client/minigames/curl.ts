// A hand-painted kitchen tile on top of a pile of spares. Its glaze is flat right to where crumbs drop off.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch,color } from '../art.ts'
import { heaped,pieces } from '../detail.ts'
import { lump,paper,solo,stony,stream } from '../kit.ts'
import { bumpy,cleared,noise,speckle } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import { landing,type Curl } from '../../sim/minigames/curl.ts'

function closest(s:Curl){
  const distance=(p:Curl['stones'][number])=>Math.hypot(p.x,p.y+1.8)
  let best:Curl['stones'][number]|undefined
  for(const stone of s.stones)if(distance(stone)<(best?distance(best):2.25))best=stone
  return best
}
const wide=9,deep=7.6,turn=.25,thick=1.04
const blue='#27467c',russet='#b9502c',leaf='#66804f',cream='#eadcb8'
const print=paper(2048,Math.round(2048*(deep+turn)/(wide+turn)),g=>{
  const k=1024/(wide+turn);g.setTransform(k,0,0,k,1024,k*(deep+turn))
  g.fillStyle=cream;g.fillRect(-10,-10,20,20);g.lineCap='round';g.lineJoin='round'
  const line=(w:number,tone=blue)=>{g.lineWidth=w;g.strokeStyle=tone;g.stroke()}
  const ring=(r:number,tone:string)=>{g.beginPath();g.arc(0,-1.8,r,0,7);g.fillStyle=tone;g.fill()}
  // One stroke of a loaded brush.
  const petal=(x:number,y:number,a:number,l:number,w:number,tone:string)=>{
    g.save();g.translate(x,y);g.rotate(a);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(l*.35,-w,l,0);g.quadraticCurveTo(l*.35,w,0,0);g.fillStyle=tone;g.fill();g.restore()
  }
  g.beginPath();g.rect(-wide+.28,-deep+.28,2*wide-.56,2*deep-.56);line(.13)
  g.beginPath();g.rect(-wide+1.32,-deep+1.32,2*wide-2.64,2*deep-2.64);line(.06)
  // A vine runs around the edge, with a flower in every corner.
  const vine=(x:number,y:number,a:number,length:number,waves:number)=>{
    g.save();g.translate(x,y);g.rotate(a);g.beginPath()
    for(let i=0;i<=120;i++){const u=i/120;g.lineTo((u-.5)*length,.17*Math.sin(u*waves*Math.PI*2))}
    line(.05,leaf)
    for(let i=0;i<waves*2;i++){
      const at=((i+.5)/waves/2-.5)*length,q=i%2?-1:1
      petal(at,q*.17,q*-.95,.46,.13,leaf);petal(at,q*.17,q*-2.1,.42,.12,leaf)
      for(let j=0;j<5;j++)petal(at,-q*.16,j*1.257+i,.17,.085,blue)
      g.beginPath();g.arc(at,-q*.16,.05,0,7);g.fillStyle=russet;g.fill()
    }
    g.restore()
  }
  vine(0,-deep+.8,0,2*wide-3.4,8);vine(0,deep-.8,Math.PI,2*wide-3.4,8)
  vine(-wide+.8,0,-Math.PI/2,2*deep-3.4,6);vine(wide-.8,0,Math.PI/2,2*deep-3.4,6)
  for(const x of [-1,1])for(const y of [-1,1]){
    const X=x*(wide-.8),Y=y*(deep-.8)
    for(let i=0;i<8;i++)petal(X,Y,i*Math.PI/4,.46,.16,blue)
    g.beginPath();g.arc(X,Y,.12,0,7);g.fillStyle=russet;g.fill()
    // A spray of leaves fills the corner inside the border.
    for(let i=-2;i<=2;i++)petal(X-x*.75,Y-y*.75,Math.atan2(-y,-x)+i*.42,1.15-.18*Math.abs(i),.15,i%2?leaf:blue)
  }
  // Three rings, worth one, two and three.
  ring(2.25,blue);ring(1.45,cream);ring(.7,russet)
  g.beginPath();g.arc(0,-1.8,1.3,0,7);line(.035);g.beginPath();g.arc(0,-1.8,.8,0,7);line(.035,russet)
  g.beginPath();g.arc(0,-1.8,1.85,0,7);line(.035,cream)
  for(let i=0;i<24;i++){const a=i*Math.PI/12;petal(2.4*Math.cos(a),-1.8+2.4*Math.sin(a),a,i%2?.32:.55,.1,i%2?leaf:blue)}
  // The glaze has a net of hairline cracks, stained with tea, and a few specks from the kiln.
  const r=stream(61),n=.62,corner=(i:number,j:number)=>[(i+.5*Math.sin(i*127.1+j*311.7))*n,(j+.5*Math.sin(i*269.5+j*183.3))*n] as const
  for(let i=-17;i<17;i++)for(let j=-14;j<14;j++)for(const [a,b] of (i+j)%2?[[1,0]]:[[1,0],[0,1]]){
    const [x,y]=corner(i,j),[X,Y]=corner(i+a,j+b),fresh=noise(i*.21+9,j*.21)
    if(r()<.12)continue
    g.globalAlpha=.05+.4*fresh**2;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo((x+X)/2+.09*(r()-.5),(y+Y)/2+.09*(r()-.5),X,Y);line(.014+.012*r(),'#7a5426')
  }
  for(let i=0;i<46;i++){g.globalAlpha=.3+.4*r();g.beginPath();g.arc((r()-.5)*18,(r()-.5)*15,.014+.03*r()**2,0,7);g.fillStyle='#4a3420';g.fill()}
  g.globalAlpha=1
})
function glazed(){
  const m=new T.MeshStandardMaterial({map:print,roughness:.1,envMapIntensity:1.9})
  m.customProgramCacheKey=()=>'glazed tile'
  m.onBeforeCompile=s=>{
    s.uniforms.pieces=pieces
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vAt;float high,gloss;${speckle}${bumpy}${heaped}`)
    .replace('#include <map_fragment>',`
      vec2 p=vAt.xz;float px=length(fwidth(vAt)),blot=swept(p*.7).z,fine=swept(p*3.1+vAt.y*4.).z,grain=swept(p*17.+vAt.y*23.).z;
      // Painted by hand: no line is quite straight, and the brush ran dry here and there.
      vec2 at=p+.035*(vec2(swept(p*.9+3.).z,swept(p*.9+11.).z)-.5)+.012*(vec2(swept(p*5.).z,swept(p*5.+8.).z)-.5);
      vec3 clean=vec3(.80,.70,.50),paint=texture2D(map,vec2(at.x/${(2*(wide+turn)).toFixed(2)}+.5,.5-at.y/${(2*(deep+turn)).toFixed(2)})).rgb;
      vec3 c=mix(clean,paint,clamp(.72+.36*blot+.3*(fine-.4),0.,1.))*(.9+.16*blot);
      // The clay shows below the glaze and where the rim is chipped.
      float side=max(abs(p.x)-${wide.toFixed(1)},abs(p.y)-${deep.toFixed(1)}),rim=smoothstep(.0,.05,side);
      float bare=max(smoothstep(-.08,-.13,vAt.y+.3*(blot-.5)+.1*fine),rim*smoothstep(.62,.68,.6*blot+.5*fine));
      float edge=rim*(1.-bare)*smoothstep(.02,.16,side);
      vec3 clay=vec3(.33,.135,.065)*(.55+.55*grain+.45*fine);
      c=mix(mix(c,c*vec3(.86,.78,.62),edge),clay,bare);
      high=.03*swept(p*.45+2.).z+.006*fine*(1.-bare)+.012*grain*bare+.02*(1.-bare)*rim;gloss=mix(.07+.08*blot,.9,bare);
      diffuseColor.rgb=c;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpy(-vViewPosition,normal,high,1.);')
  }
  return m
}
const toast=stony('toast',9,1,.45,1.5,.035,{color:'#c98a42',roughness:.85},`
  // Bread is full of holes, and brown where it was cut.
  float hole=smoothstep(.62,.74,speckle3(vSpot*.62+3.));diffuseColor.rgb*=1.-.6*hole;shape-=1.2*hole;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.045,.012),.7*smoothstep(1.2,-1.6,vSpot.y+speckle3(vSpot*.4)));`)
const icing=stony('icing',5,1,.9,1.08,.004,{roughness:.22})
// A blob of icing that ran a little way down the sides before it set.
const dollop=(()=>{
  const g=new T.SphereGeometry(1,40,16,0,Math.PI*2,0,Math.PI*.56),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),out=Math.hypot(x,z),run=.5+.5*Math.sin(a*5+1.3*Math.sin(a*2))
    const k=1+out**4*(.05+.1*run);p.setXYZ(i,x*k,y-out**6*(.1+.55*run)+.12*Math.max(0,1-out*3.4)**2,z*k)
  }
  g.computeVertexNormals();return g.scale(.355,.2,.355)
})()
function create(scene:T.Scene){
  const tile=new RoundedBoxGeometry(2*(wide+turn),thick,2*(deep+turn),6,turn),glaze=glazed()
  for(const [i,[x,z,a]] of [[0,0,0],[.35,.2,.045],[-.3,.1,-.06],[.2,-.2,.03]].entries()){const m=solo(scene,tile,glaze,x,-thick*(i+.5),z);m.rotation.y=a}
  // Bread, with icing in the colony's color on top.
  const many=(g:T.BufferGeometry,m:T.Material)=>{const o=new T.InstancedMesh(g,m,64);o.castShadow=o.receiveShadow=true;o.frustumCulled=false;o.setColorAt(0,new T.Color());scene.add(o);return o}
  const bread=many(lump(3,5,.22).scale(.45,.25,.45),toast),tops=many(dollop,icing),at=new T.Object3D(),tint=new T.Color()
  const pieces=new Batch(scene,100)
  const aim=new T.RingGeometry(.39,.48,40).rotateX(-Math.PI/2)
  const highlight=new T.TorusGeometry(.5,.035,8,48).rotateX(Math.PI/2)
  const shade=new T.CircleGeometry(.47,24).rotateX(-Math.PI/2)
  return (state:Arena)=>{
    const s=state as Curl
    cleared.value.set(12,1)
    pieces.clear();bread.count=tops.count=0
    const crumb=(id:string,x:number,z:number,spin:number)=>{
      at.rotation.y=spin;at.position.set(x,.25,z);at.updateMatrix();bread.setMatrixAt(bread.count++,at.matrix)
      at.position.y=.4;at.updateMatrix();tops.setColorAt(tops.count,tint.set(color(id)));tops.setMatrixAt(tops.count++,at.matrix)
      pieces.add(shade,'#8d7c60',x,.012,z,1)
    }
    const nearest=closest(s)
    s.stones.forEach((c,i)=>{
      // It turns as it slides, like a curling stone.
      crumb(c.id,c.x,c.y,i*2.4+.5*(c.x-c.y))
      if(c===nearest)pieces.add(highlight,'#fff8b0',c.x,.05,c.y,1)
    })
    s.sliders.forEach((n,i)=>{
      if(!n.held)return
      const p=s.ants[i],dest=landing(s,i)
      pieces.add(aim,color(p.id),dest.x,.03,dest.y,1)
      crumb(p.id,p.x+Math.sin(n.angle),p.y-Math.cos(n.angle),i)
    })
    bread.instanceMatrix.needsUpdate=tops.instanceMatrix.needsUpdate=true;tops.instanceColor!.needsUpdate=true
    pieces.flush()
  }
}
function status(state:Arena,id:string){
  const s=state as Curl
  const {left}=s.sliders[s.ants.findIndex(a=>a.id===id)]
  return left+(left===1?' crumb':' crumbs')+' left'+(closest(s)?.id===id?', closest':'')
}
export default {create,status,wins:'Most points when the crumbs stop wins',
  tries:(s:Arena,id:string)=>[(s as Curl).sliders[s.ants.findIndex(a=>a.id===id)].left,'crumbs'],
  move:'Aim',fixed:true,flick:true,verb:'Hold and release',distance:21,at:0,elevation:.7,levels:[0],backdropZ:-5}
