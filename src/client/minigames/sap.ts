import * as T from 'three'
import type { Arena } from '../../sim/mini.ts'
import { clock } from '../../sim/wild.ts'
import { recharge,sap,widthOf,type Trails } from '../../sim/minigames/sap.ts'
import { color } from '../art.ts'
import { Field,lump,paper,solo,stony,stream } from '../kit.ts'
import { cleared } from '../terrain.ts'

function slab(scene:T.Scene){
  const r=stream(620)
  const map=paper(1024,1024,g=>{
    g.fillStyle='#926244';g.fillRect(0,0,1024,1024)
    // Deep seams, threads of lighter wood and a knot in the grain.
    for(let i=0;i<1600;i++){
      const x=r()*1240-110,y=r()*1140-120,n=6+r()*46
      const ridge=r()>.63
      g.strokeStyle=ridge?'#ffce8333':'#230e082a'
      g.lineWidth=.7+r()**4*8
      g.beginPath()
      for(let k=0;k<n;k++){
        const z=y+k*6
        const knot=(x-620)*.86*Math.exp(-((x-620)**2/6000+(z-400)**2/23000))
        g.lineTo(x+21*Math.sin(z*.008+x*.003)+knot+r()*2,z)
      }
      g.stroke()
    }
  })
  const surface=stony('sapwood',2.4,1,.62,1.22,.075,{map,roughness:.86})
  solo(scene,new T.CircleGeometry(8,144).rotateX(-Math.PI/2),surface)
  const rind=stony('flaky',4,.21,.38,1.25,.14,{color:'#613622'})
  solo(scene,new T.CylinderGeometry(8,8.3,2.6,96),rind,0,-1.32)
  const flutes=new Field(lump(2,16,.48,3),stony('rind',3,.24,.41,1.33,.14))
  const moss=new Field(lump(2,9,.55),stony('lichen',7,.7,.52,1.15,.08))
  for(let i=0;i<128;i++){
    const angle=i*Math.PI/64,x=Math.sin(angle),z=Math.cos(angle)
    flutes.add(8*x,-1.56-r()*.32,8*z,.26+r()*.36,1.16+r()*.35,.28+r()*.34,0,angle,r()*.24,r()<.5?'#542d1c':'#79452a')
    if(Math.sin(5*angle)+Math.cos(11*angle)>1)for(let k=0;k<14;k++){
      const a=angle+(r()-.5)*.12,d=8.3+r()*.33,w=.05+r()*.19
      moss.add(d*Math.sin(a),-.16-r()*.56,d*Math.cos(a),w*1.5,w,w,0,a,0,r()<.5?'#799133':'#a5aa49')
    }
  }
  flutes.build(scene);moss.build(scene)
  // A continuous band of exposed pale wood marks the losing edge.
  solo(scene,new T.RingGeometry(7.87,8,144).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffd68b'}),0,.012)
}

// One glossy raised ribbon per ant. Reuse its buffers as the path grows.
// Honey at the margins, the colony color through the middle.
function strand(scene:T.Scene){
  const rows=sap.seconds*30+2,cols=9
  const g=new T.BufferGeometry(),index:number[]=[]
  const attribute=()=>new T.BufferAttribute(new Float32Array(3*rows*cols),3).setUsage(T.DynamicDrawUsage)
  const pos=attribute(),normal=attribute(),tint=attribute()
  const profile=Array.from({length:cols},(_,i)=>{
    const a=Math.PI*i/(cols-1)
    return {side:Math.cos(a),height:Math.sin(a)}
  })
  for(let i=0;i<rows-1;i++)for(let j=0;j<cols-1;j++){
    const a=i*cols+j
    index.push(a,a+1,a+cols,a+cols,a+1,a+cols+1)
  }
  g.setIndex(index);g.setAttribute('position',pos);g.setAttribute('normal',normal);g.setAttribute('color',tint)
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.19,metalness:.09,side:T.DoubleSide})
  const mesh=solo(scene,g,mat)
  mesh.frustumCulled=false;mesh.castShadow=false
  g.setDrawRange(0,0)
  const amber=new T.Color('#ffbb31'),light=new T.Color('#fff7b8'),body=new T.Color()
  const base=solo(scene,new T.RingGeometry(.79,.97,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#361804'}))
  const ring=solo(scene,new T.RingGeometry(.81,.95,64,1,Math.PI/2).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff6a1'}))
  base.castShadow=ring.castShadow=false
  return (s:Trails,i:number)=>{
    const p=s.ants[i],path=p&&s.paths[p.id]
    mesh.visible=!!path&&path.length>2
    base.visible=ring.visible=!!p&&!!p.lives&&!p.respawn
    if(!p)return
    if(ring.visible){
      base.position.set(p.x,.18,p.y);ring.position.set(p.x,.19,p.y)
      ring.geometry.setDrawRange(0,6*Math.floor(64*(1-p.cooldown/recharge)))
    }
    if(!mesh.visible)return
    body.set(color(p.id))
    const n=path.length/2
    for(let k=0;k<n;k++){
      const a=2*Math.max(0,k-1),b=2*Math.min(n-1,k+1)
      const dx=path[b]-path[a],dz=path[b+1]-path[a+1],d=Math.hypot(dx,dz)||1
      const w=widthOf(s,p)*(1+.09*Math.sin(k*1.06)+.19*Math.max(0,Math.cos(k*.55))**6)
      for(let j=0;j<cols;j++){
        const h=k*cols+j,{side,height}=profile[j],x=side*dz/d,z=-side*dx/d
        pos.setXYZ(h,path[2*k]/100+w*x,.018+.13*height,path[2*k+1]/100+w*z)
        normal.setXYZ(h,x,height,z)
        const c=j===2?light:j<2||j>6?amber:body
        tint.setXYZ(h,c.r,c.g,c.b)
      }
    }
    for(const attr of [pos,normal,tint]){
      attr.clearUpdateRanges();attr.addUpdateRange(0,n*cols*3);attr.needsUpdate=true
    }
    g.setDrawRange(0,(n-1)*(cols-1)*6)
  }
}

function create(scene:T.Scene){
  slab(scene)
  const ribbons=Array.from({length:4},()=>strand(scene))
  return (s:Arena)=>{
    cleared.value.set(9,1)
    ribbons.forEach((draw,i)=>draw(s as Trails,i))
  }
}
export default {create,wins:'Last one with lives left wins',verb:'Hop a trail, every 4 s',move:'Steer',distance:24.5,at:-.7,elevation:.7,levels:[0],backdropZ:-6,
  title:(s:Arena)=>s.round?.rest||s.round?.ready||s.tick-s.round!.began<14?undefined:
    'Round '+s.round!.n+', '+Math.ceil((clock(s,'sap',sap.seconds*60)-s.tick)/60)+' s'}
