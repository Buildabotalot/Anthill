// Kitchen scraps on rotting leaves.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, frond, leaves, paper, pick, sheet, solo, stony, stream, tint, trio, tube, leafMat, wind } from '../kit.ts'
import { fade, noise } from '../terrain.ts'
import { clear, deadTones, note, polar } from './place.ts'
import { salad } from './garden.ts'
import { scan } from './scans.ts'

export const peel=clearView(stony('peel',7,1,.8,1.15,.006,{vertexColors:true,side:T.DoubleSide,roughness:.55}))
// Half a hollow shell, open side up: the skin outside, pith or shell inside, and a ragged edge.
export function bowl(skin:string,inside:string,thick:number,ragged:number,seed:number,tall=1){
  const inner=new T.Color(inside),outer=new T.Color(skin),wall=(k:number,color:T.Color,flip:boolean)=>{
    const g=new T.SphereGeometry(k,30,9,0,6.2832,1.57,1.57),p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const a=Math.atan2(p.getZ(i),p.getX(i)),edge=1+p.getY(i)/k
      const y=p.getY(i)+edge**6*ragged*(noise(a*2.3+seed,seed)+.7*noise(a*6+seed,2)-.8)
      p.setY(i,(y+k)*tall)
    }
    g.computeVertexNormals()
    if(flip)g.scale(1,1,1)
    return dyed(g,()=>color)
  }
  return mergeGeometries([wall(1,outer,false),wall(1-thick,inner,true).translate(0,thick*.8,0)])
}
export const cap=(()=>{
  const g=new T.LatheGeometry([[.2,-1],[.15,-.6],[.16,.36],[.5,.34],[.93,.26],[1,.32],[.97,.48],[.86,.66],[.7,.8],[.35,.97],[0,1]].map(q=>new T.Vector2(q[0],q[1])),22),p=g.getAttribute('position')
  return dyed(g,i=>p.getY(i)>.31?tint.set('#b98d5e').lerp(new T.Color('#ead3ac'),Math.min(1,Math.hypot(p.getX(i),p.getZ(i)))**2):tint.set('#e6d9bf'))
})()
// What's left of an apple: skin at both ends, brown flesh in the bitten middle.
export const core=(()=>{
  const g=new T.LatheGeometry([[0,-.86],[.2,-1],[.5,-.95],[.7,-.74],[.72,-.58],[.5,-.42],[.33,-.2],[.27,.05],[.34,.3],[.55,.5],[.8,.62],[.8,.78],[.62,.96],[.3,1],[.08,.82],[0,.8]].map(q=>new T.Vector2(q[0],q[1])),36),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),mid=fade(.75,.35,Math.abs(y)),k=1+mid*(.55*(noise(Math.cos(a)*2+4,Math.sin(a)*2+y*2.6)-.5)+.1*Math.sin(a*9+y*13))
    p.setXYZ(i,x*k,y,z*k)
  }
  g.computeVertexNormals()
  const skin=dyed(g,i=>Math.abs(p.getY(i))>.56?tint.set('#8d3a26'):tint.set('#c79a5a').lerp(new T.Color('#7d4e26'),noise(p.getX(i)*5,p.getY(i)*6+p.getZ(i)*4)))
  const stem=dyed(tube(5,6,t=>[.16*t*t,.78+.62*t,0,.045]),()=>tint.set('#4a3220'))
  return mergeGeometries([skin,stem])
})()
// An empty banana skin, pulled into four strips that flop outward and go brown.
export const strips=(()=>{
  const parts:T.BufferGeometry[]=[]
  for(let j=0;j<4;j++)for(const inside of [false,true]){
    const g=frond(16,6,2.5+.3*Math.sin(j*2),.05+.1*j%.2,2.25,t=>.4*Math.sin(Math.PI*Math.min(1,.18+t*.8))**.7,(u,t)=>(inside?-.05:0)-u*u*.16*(1-.5*t)+.05*Math.sin(t*6+j)).rotateY(j*1.57+.3*Math.sin(j*5)),p=g.getAttribute('position'),uv=g.getAttribute('uv')
    // Whatever would sink into the ground rests on it instead.
    for(let i=0;i<p.count;i++)p.setY(i,Math.max(p.getY(i)-.2,(inside?.03:.08)+.05*Math.sin(p.getX(i)*3+p.getZ(i)*2)))
    g.computeVertexNormals()
    parts.push(dyed(g,i=>{
      const spot=noise(uv.getX(i)*4+j*7,uv.getY(i)*11),end=fade(.8,1,uv.getY(i))
      return inside?tint.set('#d9c79a').lerp(new T.Color('#8a6a3c'),Math.max(end,fade(.5,.8,spot))):tint.set('#cf9f2c').lerp(new T.Color('#3d2411'),Math.max(end,fade(.5,.72,spot)))
    }))
  }
  parts.push(dyed(tube(5,8,t=>[.12*t,.0+.62*t,0,.2-.12*t]),()=>tint.set('#a67f28')))
  return mergeGeometries(parts)
})()
// The cut top of a carrot with its leaves still on.
export const carrot=(()=>{
  const parts=[dyed(new T.LatheGeometry([[0,-.35],[.5,-.35],[.62,-.1],[.55,.12],[.25,.2],[0,.16]].map(q=>new T.Vector2(q[0],q[1])),20),()=>tint.set('#c26a28'))],r=stream(4)
  for(let j=0;j<9;j++){
    const a=j*2.4,lean=.25+.5*r(),bend=.9+.6*r(),long=1.7+.8*r(),at=(t:number)=>{const e=lean+bend*t;return [long*(Math.sin(e)-Math.sin(lean))/bend+.12,long*(Math.cos(lean)-Math.cos(e))/bend] as const}
    const bits=[dyed(tube(6,4,t=>[0,at(t)[0],at(t)[1],.035-.02*t]),()=>tint.set('#7d9140'))]
    for(let k=0;k<26;k++){const t=.3+.7*k/25,[y,z]=at(t),w=.42*(1.15-t);bits.push(dyed(sheet(2,1,(u,q)=>[u*.09*Math.sin(Math.PI*(.1+q*.85)),.1*q*q,q*w]).rotateY((k%2?1:-1)*(1.1+.3*r())).translate(0,y,z),()=>tint.set(k%3?'#5c8a34':'#7c9a3d')))}
    parts.push(...bits.map(g=>g.rotateY(a)))
  }
  return mergeGeometries(parts)
})()
export const straw=tube(2,3,t=>[.02*Math.sin(t*5),t,0,1]),hayMat=clearView(stony('hay',4,.2,.8,1.2,.001))
export const capMat=clearView(stony('cap',3,1,.85,1.1,.004,{vertexColors:true,roughness:.6}))
export const orange=bowl('#c9742a','#ecd9b4',.13,.12,3),egg=bowl('#dccbb0','#f3ead8',.05,.5,8,1.25),brownEgg=bowl('#b98a63','#efe2cb',.05,.55,21,1.2)
// Warm heaps steam a little. Each puff drifts up from behind the crown and fades.
function steam(scene:T.Object3D){
  const puff=paper(128,128,g=>{const c=g.createRadialGradient(64,64,0,64,64,64);c.addColorStop(0,'rgba(255,255,255,.55)');c.addColorStop(.5,'rgba(255,255,255,.2)');c.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=c;g.fillRect(0,0,128,128)})
  for(let i=0;i<7;i++){
    const at=polar('c',165+10*(i%4),2.3+.5*(i%3)),m=new T.SpriteMaterial({map:puff,transparent:true,depthWrite:false,color:'#fff4e2'}),s=new T.Sprite(m)
    const rise=()=>{const t=(wind.value*.07+i/7)%1;m.opacity=.34*Math.sin(Math.PI*t);s.position.set(at.x+.35*Math.sin(t*5+i*2),at.y+.3+2.4*t,at.z);s.scale.setScalar(.8+1.7*t)}
    rise();s.onBeforeRender=rise;scene.add(s)
  }
}
export function compost(scene:T.Object3D){
  const r=stream(17),dead=trio(leaves,leafMat),hay=new Field(straw,hayMat,false)
  // The title screen looks at the ant here, so nothing big lies in front of it.
  const title=(x:number,z:number)=>Math.hypot(x+6.3,z+3.3)<2.7
  for(let i=0;i<230;i++){
    const deg=360*r(),d=9.6*Math.sqrt(.04+.96*r()),p=polar('c',deg,d),k=.7+.9*r()
    if(clear(p.x,p.z)<.35*k||title(p.x,p.z))continue
    const slope=(p.y-polar('c',deg,d+.4).y)/.4
    dead.add(r,p.x,p.y+.05,p.z,k,k*.7,k,Math.atan(slope),p.a,.3*(r()-.5),pick(r,[...deadTones,'#c07c2c','#c99a3f']))
  }
  for(let i=0;i<210;i++){
    const p=polar('c',360*r(),9*Math.sqrt(r())),len=.6+1.6*r()
    if(clear(p.x,p.z)>len*.5&&!title(p.x,p.z))hay.add(p.x,p.y+.05,p.z,.018,len,.018,1.35+.3*r(),6.3*r(),0,pick(r,['#c9a85a','#b8934a','#dcc07c']))
  }
  dead.build(scene);hay.build(scene)

  const drop=(kind:string,g:T.BufferGeometry,m:T.Material,deg:number,d:number,k:number,turn:[number,number,number],lift=0,size=k,top=k)=>{
    const p=polar('c',deg,d),o=solo(scene,g,m,p.x,p.y+lift,p.z)
    o.scale.setScalar(k);o.rotation.set(...turn,'YXZ')
    if(!note('c',kind,p.x,p.z,size,p.y+top))console.warn('blocked',kind,deg,d)
    return o
  }
  const banana=scan('banana',{color:'#c9a878'}),apple=scan('apple',{color:'#b58a62'}),onion=scan('onion',{color:'#e0c0a0'})
  drop('banana',banana.geometry,banana.material,186,6.1,.85,[0,.3,0],0,1.1,.9)
  drop('apple',apple.geometry,apple.material,148,6.15,.62,[.9,1,.4],.35,.75,1.4)
  drop('onion',onion.geometry,onion.material,222,6.1,.62,[1.3,2,0],.5,.65,1.2)
  drop('orange rind',orange,peel,166,3.35,.62,[.35,0,.2],0,.62,.75)
  drop('apple core',core,peel,127,8.9,.95,[.15,.35,1.3],.72,1.1,1.6)
  drop('banana skin',strips,peel,244,9.1,1,[0,1,0],0,1.6,1.1)
  drop('carrot top',carrot,salad,112,6.35,.6,[1.05,2.2,0],.3,.8,1.2)
  drop('orange rind',orange,peel,200,8.9,.95,[.5,2.4,.2],0,.95,1.2)
  drop('eggshell',egg,peel,205,3.35,.5,[.7,1,0],.05,.5,.8)
  drop('eggshell',egg,peel,226,8.7,.62,[.5,3,.3],0,.6,.9)
  drop('eggshell',brownEgg,peel,239,6.1,.5,[1,.5,.4],.1,.5,.8)
  drop('eggshell',brownEgg,peel,172,8.7,.6,[.3,0,.5],0,.6,.9)
  const caps=new Field(cap,capMat)
  for(const [deg,d,n] of [[252,6.2,5],[140,3.3,4],[178,7.6,4]] as const)for(let i=0;i<n;i++){
    const p=polar('c',deg+(r()-.5)*60/d,d+(r()-.5)*.6),k=.2+.2*r(),h=k*(1.1+.8*r())
    if(note('c','mushroom',p.x,p.z,k,p.y+h*2))caps.add(p.x,p.y+h*.9,p.z,k,h,k,.3*(r()-.5),r()*6,.3*(r()-.5),'#ffffff')
  }
  caps.build(scene);steam(scene)
}
