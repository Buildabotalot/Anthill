// Kitchen scraps on rotting leaves.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, leaves, pick, solo, stony, stream, tint, trio, tube, leafMat } from '../kit.ts'
import { noise } from '../terrain.ts'
import { clear, deadTones, note, polar } from './place.ts'
import { scan } from './scans.ts'

const peel=clearView(stony('peel',7,1,.8,1.15,.006,{vertexColors:true,side:T.DoubleSide,roughness:.55}))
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
const cap=(()=>{
  const g=new T.LatheGeometry([[0,1],[.35,.97],[.7,.8],[.95,.5],[1,.32],[.93,.26],[.5,.34],[.16,.36],[.15,-.6],[.2,-1]].map(q=>new T.Vector2(q[0],q[1])),18),p=g.getAttribute('position')
  return dyed(g,i=>p.getY(i)>.31?tint.set('#b98d5e').lerp(new T.Color('#ead3ac'),Math.min(1,Math.hypot(p.getX(i),p.getZ(i)))**2):tint.set('#e6d9bf'))
})()
export function compost(scene:T.Object3D){
  const r=stream(17),dead=trio(leaves,leafMat),hay=new Field(tube(2,3,t=>[.02*Math.sin(t*5),t,0,1]),clearView(stony('hay',4,.2,.8,1.2,.001)),false)
  for(let i=0;i<230;i++){
    const deg=360*r(),d=9.6*Math.sqrt(.04+.96*r()),p=polar('c',deg,d),k=.7+.9*r()
    if(clear(p.x,p.z)<.35*k)continue
    const slope=(p.y-polar('c',deg,d+.4).y)/.4
    dead.add(r,p.x,p.y+.05,p.z,k,k*.7,k,Math.atan(slope),p.a,.3*(r()-.5),pick(r,[...deadTones,'#c07c2c','#c99a3f']))
  }
  for(let i=0;i<210;i++){
    const p=polar('c',360*r(),9*Math.sqrt(r())),len=.6+1.6*r()
    if(clear(p.x,p.z)>len*.5)hay.add(p.x,p.y+.05,p.z,.018,len,.018,1.35+.3*r(),6.3*r(),0,pick(r,['#c9a85a','#b8934a','#dcc07c']))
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
  const orange=bowl('#c9742a','#ecd9b4',.13,.12,3),egg=bowl('#dccbb0','#f3ead8',.05,.5,8,1.25),brownEgg=bowl('#b98a63','#efe2cb',.05,.55,21,1.2)
  drop('orange rind',orange,peel,166,3.35,.62,[.35,0,.2],0,.62,.75)
  drop('orange rind',orange,peel,128,8.8,.95,[2.7,.6,0],.9,.95,1.1)
  drop('orange rind',orange,peel,200,8.9,.95,[.5,2.4,.2],0,.95,1.2)
  drop('eggshell',egg,peel,205,3.35,.5,[.7,1,0],.05,.5,.8)
  drop('eggshell',egg,peel,238,8.8,.62,[.5,3,.3],0,.6,.9)
  drop('eggshell',brownEgg,peel,112,6.4,.52,[1,.5,.4],.1,.5,.8)
  drop('eggshell',brownEgg,peel,172,8.7,.6,[.3,0,.5],0,.6,.9)
  const caps=new Field(cap,clearView(stony('cap',3,1,.85,1.1,.004,{vertexColors:true,roughness:.6})))
  for(const [deg,d,n] of [[250,6.1,5],[140,3.3,4],[178,7.6,4]] as const)for(let i=0;i<n;i++){
    const p=polar('c',deg+(r()-.5)*60/d,d+(r()-.5)*.6),k=.2+.2*r(),h=k*(1.1+.8*r())
    if(note('c','mushroom',p.x,p.z,k,p.y+h*2))caps.add(p.x,p.y+h*.9,p.z,k,h,k,.3*(r()-.5),r()*6,.3*(r()-.5),'#ffffff')
  }
  caps.build(scene)
}
