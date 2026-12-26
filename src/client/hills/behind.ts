// What stands behind a duel on the board: a corner of the hill it's fought over, made of that hill's own pieces.
// Sizes are the yard's. A duel is six times as big, so the whole corner is scaled up at the end.
// The arena is at 0,0. The view only reaches from about z 1.7 in front to z -4 behind, and the sun comes from behind on
// the left. So nothing is much taller than 1, or it would be cut off and its shadow would fall on the ants.
import * as T from 'three'
import { fade, noise, pine, stage } from '../terrain.ts'
import { clearView, Field, grains, clods, leafMat, leafShape, leaves, pick, solo, soilMat, stones, stoneMat, stream, trio, tube, twigMat, twigs, type Rand } from '../kit.ts'
import { block, curbMat, gravel, gravelMat, quill, vane, wide } from './birdbath.ts'
import { brownEgg, cap, capMat, carrot, core, egg, hayMat, orange, peel, straw, strips } from './compost.ts'
import { lettuce, marker, radish, salad } from './garden.ts'
import { berry, berryMat, cookieGeo, cookieMat, cube, fork, steel, sugarMat } from './picnic.ts'
import { deadTones, earthTones, sandTones, stoneTones } from './place.ts'
import { packed, plastic, spade, tower } from './sandbox.ts'
import { scan } from './scans.ts'
import { chipMat, mossy, sawn, shelf, shelfMat, splinter, trunks } from './woodpile.ts'

type Lay=(x:number,z:number)=>number
type Corner={middle:[number,number,number];height:Lay;fill:(g:T.Object3D,y:Lay,r:Rand)=>void}
// Bumps stay low near the arena: things fall there, and Twig Duel's pond has to cover them.
const bumps=(x:number,z:number)=>.2+.8*fade(2.3,3,Math.hypot(x,z-.4))
// One step up behind the arena and another further back, like the ledges.
const ledges=(tall:number,rough:number):Lay=>(x,z)=>{
  const back=-z+.35*(noise(x*.55+3,1)-.5),face=(a:number,b:number)=>{const u=fade(a,b,back);return tall*u+rough*Math.sin(u*Math.PI)*(.7*noise(x*1.7,z*1.7)+.3*noise(x*5,z*5)-.5)}
  return face(1.95,2.3)+face(3.2,3.6)+.04*noise(x*1.9,z*1.9)*bumps(x,z)
}
// Small things lie anywhere but under the arena, or in Twig Duel's pond.
let pond=false
const strew=(r:Rand,n:number,near:number,add:(x:number,z:number)=>void)=>{
  for(let i=0;i<n;i++){const x=(r()-.5)*11.5,z=1.9-7*r();if(Math.hypot(x,z)>near&&!(pond&&Math.hypot(x,z-.67)<2.4))add(x,z)}
}
const put=(g:T.Object3D,geometry:T.BufferGeometry,m:T.Material,x:number,y:number,z:number,k:number,turn:[number,number,number])=>{
  const o=solo(g,geometry,m,x,y,z);o.scale.setScalar(k);o.rotation.set(...turn,'YXZ');return o
}
const corners:Record<string,Corner>={
  g:{middle:[0,1,-7.6],height:ledges(.3,.16),fill(g,y,r){
    const heads=new Field(lettuce,salad),young=new Field(radish,salad),lumps=trio(clods,soilMat),fine=trio(grains,soilMat,false),dead=trio(leaves,leafMat)
    const row=(z:number,gap:number,from:number,k:number,f:Field,sunk:number)=>{
      for(let x=from;x<5.8;x+=gap*(.9+.2*r())){const s=k*(.8+.4*r()),Z=z+.16*(r()-.5);f.add(x,y(x,Z)-sunk*s,Z,s,s,s,.16*(r()-.5),r()*6.3,.16*(r()-.5),r()<.5?'#ffffff':'#e2edc4')}
    }
    row(-2.62,.98,-5.4,.6,heads,.02);row(-3.95,1.2,-5.2,.8,heads,.02);row(-1.72,.6,-5.5,.34,young,.15)
    row(-.5,.7,3.1,.36,young,.15)
    strew(r,170,1.45,(x,z)=>{const k=.03+.12*r()**2.4;lumps.add(r,x,y(x,z)+k*.2,z,k,k*.7,k,r()*6,r()*6,0,pick(r,earthTones))})
    strew(r,240,1.45,(x,z)=>{const k=.015+.025*r();fine.add(r,x,y(x,z)+k*.3,z,k,k,k,r()*6,r()*6,0,pick(r,earthTones))})
    strew(r,9,2,(x,z)=>dead.add(r,x,y(x,z)+.04,z,.8,.7,.9,.2*(r()-.5),r()*6,.2*(r()-.5),pick(r,deadTones)))
    for(const f of [heads,young,lumps,fine,dead])f.build(g)
    const pot=scan('pot',{color:'#ffcfa6'}),tool=scan('trowel',{metalness:.35,roughness:.5})
    put(g,pot.geometry,pot.material,4.6,y(4.6,-1.6)+.42,-1.65,.34,[1.34,-.5,0])
    put(g,tool.geometry,tool.material,-3.05,y(-3.05,-.75)+.1,-.75,.36,[0,.9,0])
    const sign=marker();sign.position.set(2.1,y(2.1,-2.05)-.05,-2.05);sign.rotation.set(-.3,-.12,.05);sign.scale.setScalar(.4);g.add(sign)
  }},
  // The mug ring somebody left on the cloth is behind on the left.
  p:{middle:[2.4,1.2,-8.5],height:(x,z)=>.95*fade(2.3,5.6,-z+.5*(noise(x*.4,2)-.5))+bumps(x,z)*(.1*noise(x*.9+4,z*.9)+.05*Math.sin(x*1.3+z*2.1+1.5*noise(x*.5,z*.5))**2),fill(g,y,r){
    const cookies=new Field(cookieGeo,cookieMat),berries=new Field(berry,berryMat),sugar=new Field(cube,sugarMat),crumbs=trio(grains,soilMat,false)
    const cookie=(x:number,z:number,k:number,up:number,turn:[number,number,number])=>cookies.add(x,y(x,z)+up,z,k,k,k,...turn,'#ffffff')
    cookie(3.55,-2.05,.72,.13,[.1,1,0]);cookie(3.9,-2.6,.72,.5,[1,-.2,0]);cookie(-1.35,-2.9,.7,.13,[.15,2,0]);cookie(-4.3,-.5,.66,.12,[0,0,0])
    for(const [x,z] of [[1.75,-2.3],[2.4,-2.2],[2.1,-2.85],[-3.7,-1.5],[-4.25,-1.8],[4.2,-.7]])berries.add(x,y(x,z)+.27,z,.36,.36,.36,1.3+.5*r(),r()*6.3,0,'#ffffff')
    const cubes:number[][]=[]
    for(let i=0;i<60;i++){
      const x=.1+1.3*(r()+r()-1),z=-2.45+.75*(r()+r()-1),k=.27
      if(cubes.some(c=>Math.hypot(c[0]-x,c[1]-z)<k*1.3))continue
      cubes.push([x,z]);sugar.add(x,y(x,z)+k*.5,z,k,k,k,0,r()*6,0,'#ffffff')
    }
    const [a,b]=cubes;sugar.add((a[0]+b[0])/2,y(a[0],a[1])+.46,(a[1]+b[1])/2,.27,.27,.27,.5,1,.4,'#ffffff')
    strew(r,330,1.45,(x,z)=>{const k=.015+.05*r()**2.5;crumbs.add(r,x,y(x,z)+k*.5,z,k,k*.8,k,r()*6,r()*6,0,pick(r,['#c79350','#dcb277','#a8743a']))})
    for(const f of [cookies,berries,sugar,crumbs])f.build(g)
    const roll=scan('croissant');put(g,roll.geometry,roll.material,-2.95,y(-2.95,-2.5)+.02,-2.5,.58,[0,.5,0])
    put(g,fork(),steel,3.6,y(3.6,.5)+.06,.4,.55,[0,.35,0])
  }},
  s:{middle:[0,1.6,-7.6],height:(x,z)=>{const d=ledges(.16,.05)(x,z);return d+bumps(x,z)*(.14*noise(x*.7+3,z*.7)+.05*noise(x*2.1,z*2.1))},fill(g,y,r){
    const build=(x:number,z:number,wide:number,tall:number,seed:number)=>{const at=y(x,z)-.08;solo(g,tower(x,z,at,wide,tall+.08,seed,r()*6,7,y),packed,x,at,z);return at+tall}
    build(-2.9,-2.5,.42,.85,44);const crown=build(2.3,-2.55,.5,1,62);build(1.15,-2.45,.34,.68,20);build(3.45,-2.45,.34,.7,47);build(-1.75,-2.75,.33,.7,8);build(-4.1,-1.7,.4,.72,31);build(0,-3.2,.5,.9,12)
    put(g,tube(6,6,t=>[.05*Math.sin(t*4),t*.75,0,.03-.012*t]),twigMat,2.3,crown-.24,-2.55,1,[0,0,0])
    const flag=new Field(leafShape(0,.5),leafMat);flag.add(2.52,crown+.4,-2.55,.5,1,.45,1.5,0,1.57,'#6f8f35');flag.build(g)
    const shell=scan('shell');put(g,shell.geometry,shell.material,3.5,y(3.5,-1),-1.05,.34,[0,.5,0])
    put(g,spade(),plastic,-2.75,y(-2.75,-.4)+.13,-.35,.36,[-1.5,-.7,0])
    const pebbles=trio(stones,stoneMat);strew(r,90,1.45,(x,z)=>{const k=.02+.08*r()**3;pebbles.add(r,x,y(x,z)+k*.2,z,k,k*.7,k,r()*6,r()*6,0,pick(r,[...sandTones,...stoneTones]))});pebbles.build(g)
  }},
  // Firewood stacked with the sawn ends facing out.
  w:{middle:[0,1.2,-7.4],height:(x,z)=>bumps(x,z)*(.09*noise(x*1.1,z*1.1)+.04*noise(x*3,z*3)),fill(g,y,r){
    const skin=clearView(mossy(pine.clone(),6)),barks=trunks.map(t=>new Field(t.bark,skin)),ends=trunks.map(t=>new Field(t.ends,sawn))
    const log=(x:number,Y:number,z:number,k:number,long:number,pitch:number,yaw:number,tone?:T.Color)=>{
      const i=Math.floor(r()*3),gray=r()
      barks[i].add(x,Y,z,k,long,k,pitch,yaw,0,pick(r,['#ffffff','#d9c4b0','#b7a08a']));ends[i].add(x,Y,z,k,long,k,pitch,yaw,0,tone??(gray<.3?'#c9bba6':gray<.65?'#fff2dd':'#e8cfa8'))
    }
    // The ends face away from the sun, so they're made of paler wood.
    const pale=new T.Color(1.75,1.6,1.35),shelves=new Field(shelf,shelfMat)
    // Each log settles into the gap between the two below it. The pile is lower toward the right.
    let under:number[][]=[]
    for(let j=0;j<3;j++){
      const now:number[][]=[]
      if(!j)for(let x=-5.6;x<2.3;){const k=.25+.1*r();x+=k;now.push([x,k*.93,k]);x+=k*.98}
      else for(let i=1;i<under.length;i++){
        const [a,b]=[under[i-1],under[i]],k=.22+.1*r(),d=Math.hypot(b[0]-a[0],b[1]-a[1]),p=(a[2]+k)*.97,q=(b[2]+k)*.97
        const along=(d*d+p*p-q*q)/(2*d),off=Math.sqrt(Math.max(.01,p*p-along*along)),ux=(b[0]-a[0])/d,uy=(b[1]-a[1])/d,x=a[0]+ux*along-uy*off
        if(j<2||x<-2.2)now.push([x,a[1]+uy*along+ux*off,k])
      }
      for(const [x,h,k] of now){
        const front=-2.2+.24*(r()-.5)
        log(x,h,front-1.7,k,1.7,Math.PI/2,.05*(r()-.5),pale)
        if(r()<.2)shelves.add(x+.1,h+k*.2,front-.02,k*.62,k*.62,k*.5,.1,0,0,'#ffffff')
      }
      under=now
    }
    // Others lie across, and a few rounds wait to be split.
    log(2.7,.33,-2.55,.33,3.4,Math.PI/2,1.5);log(2.5,.3,-3.2,.3,3.6,Math.PI/2,1.56);log(2.8,.88,-2.9,.29,3.2,Math.PI/2,1.6)
    log(-3.5,.24,-.2,.24,1.7,Math.PI/2,-.5);log(3.35,-.02,-1.35,.44,.42,0,2);log(4.4,-.02,-.9,.36,.55,0,1);log(-4.3,-.02,-1.2,.4,.36,0,3)
    for(const f of [...barks,...ends,shelves])f.build(g)
    const chips=new Field(splinter,chipMat),bits=trio(twigs,twigMat)
    strew(r,330,1.45,(x,z)=>{if(z<-2.15)return;const k=.05+.17*r()**2;chips.add(x,y(x,z)+.03,z,k,k,k*(.6+.8*r()),.35*(r()-.5),r()*6.3,.35*(r()-.5),pick(r,['#c9995f','#dcb47c','#a87443','#7d5735']))})
    strew(r,30,1.6,(x,z)=>{if(z>-2.2)bits.add(r,x,y(x,z)+.04,z,.02,.35+.45*r(),.02,1.57,r()*6,0,'#6b4a30')})
    chips.build(g);bits.build(g)
  }},
  c:{middle:[0,1.1,-7.8],height:(x,z)=>1.1*fade(1.7,5.6,-z+.7*(noise(x*.5+2,3)-.5))+bumps(x,z)*(.22*noise(x*.9,z*.9)+.1*noise(x*2.3,z*2.3)),fill(g,y,r){
    const dead=trio(leaves,leafMat),hay=new Field(straw,hayMat,false),caps=new Field(cap,capMat),tones=[...deadTones,'#6a4221','#5b3a1f','#c07c2c']
    strew(r,300,1.45,(x,z)=>{if(z>.2&&r()<.6)return;const k=(.4+.5*r())*(z<-1.5?1.3:1),e=.2;dead.add(r,x,y(x,z)+.05,z,k,k*.8,k,Math.atan((y(x,z-e)-y(x,z+e))/(2*e))+.35*(r()-.5),r()*6.3,.3*(r()-.5),pick(r,tones))})
    strew(r,220,1.45,(x,z)=>hay.add(x,y(x,z)+.06,z,.013,.4+.9*r(),.013,1.35+.3*r(),6.3*r(),0,pick(r,['#c9a85a','#b8934a','#dcc07c'])))
    for(const [cx,cz,n] of [[.6,-2.05,6],[-3.9,-1,5],[3.7,-.5,4]])for(let i=0;i<n;i++){const x=cx+.9*(r()-.5),z=cz+.7*(r()-.5),k=.12+.12*r(),h=k*(1.1+.8*r());caps.add(x,y(x,z)+h*.9,z,k,h,k,.3*(r()-.5),r()*6,.3*(r()-.5),'#ffffff')}
    for(const f of [dead,caps])f.build(g);hay.build(g)
    const drop=(o:T.BufferGeometry,m:T.Material,x:number,z:number,k:number,up:number,turn:[number,number,number])=>put(g,o,m,x,y(x,z)+up,z,k,turn)
    const banana=scan('banana',{color:'#c9a878'}),apple=scan('apple',{color:'#b58a62'}),onion=scan('onion',{color:'#e0c0a0'})
    drop(banana.geometry,banana.material,-2.7,-2.3,.5,.1,[.15,.3,0]);drop(apple.geometry,apple.material,3.2,-2.25,.4,.3,[.5,1,.4]);drop(onion.geometry,onion.material,-.9,-3.1,.42,.4,[1.3,2,0])
    drop(core,peel,1.75,-2.2,.42,.38,[.15,.5,1.3]);drop(orange,peel,-.75,-2.15,.38,.12,[.6,0,.2]);drop(orange,peel,4.3,-1.5,.44,.12,[.7,2.4,.2])
    drop(egg,peel,1.2,-2.9,.36,.12,[.9,1,0]);drop(brownEgg,peel,-4.1,-1.9,.38,.12,[.8,.5,.4]);drop(egg,peel,-3.4,.2,.28,.08,[.5,3,.3])
    drop(strips,peel,.6,-3.7,.6,.15,[.3,1,0]);drop(carrot,salad,4.4,-2.9,.4,.3,[1.05,-1.2,0])
  }},
  // The pool goes all the way around, so the arena stands on the dry stone in the middle of it.
  b:{middle:[0,2.45,0],height:(x,z)=>{const d=Math.hypot(x,z);return -1.35*fade(4.25,4.6,d)},fill(g,y,r){
    const pool=new T.Mesh(new T.RingGeometry(2.2,3.96,170,1).rotateX(-Math.PI/2),wide);pool.position.y=.02;pool.receiveShadow=true;pool.renderOrder=-1;g.add(pool)
    const curbs=new Field(block,curbMat),pebbles=trio(gravel,gravelMat),leaf=new Field(leafShape(0,.35),leafMat)
    for(let a=0;a<6.283;){const long=.62+.3*r(),step=long/4.07;curbs.add(4.07*Math.sin(a+step/2),.05,4.07*Math.cos(a+step/2),long*1.02,1.3+.3*r(),1+.15*r(),.07*(r()-.5),a+step/2+.05*(r()-.5),.05*(r()-.5),pick(r,['#c9c8c0','#ffffff','#b3b5b0','#e8e2d2']));a+=step}
    for(let i=0;i<120;i++){const a=r()*6.283,d=i%3?2.5+1.4*r():1.7+.6*r(),x=d*Math.sin(a),z=d*Math.cos(a),k=.06+.2*r()**2;if(z<1.2&&!(pond&&Math.hypot(x,z-.67)<2.5))pebbles.add(r,x,k*.2,z,k,k*.62,k*(.8+.4*r()),r()*.4,r()*6.3,r()*.4,pick(r,stoneTones))}
    leaf.add(3.05,.1,-1.15,1.5,.8,1.4,0,1.2,0,'#8a9a3c');leaf.add(-.7,.1,-3.2,1.2,.7,1.1,0,4,0,'#c58a3e')
    for(const f of [curbs,pebbles,leaf])f.build(g)
    put(g,quill,vane,-2.65,.1,-1.9,1,[0,1.1,0])
  }},
}
const made:Record<string,T.Group>={}
// Made the first time somebody fights there. Only one duel shows at a time, so they all share it.
export function behind(hill:string,wet=false){
  const key=hill+wet
  if(made[key])return made[key]
  const g=made[key]=new T.Group(),{middle,height,fill}=corners[hill]
  g.scale.setScalar(6);pond=wet
  g.add(stage(hill,new T.Vector3(...middle),height));fill(g,height,stream(900+hill.charCodeAt(0)))
  return g
}
