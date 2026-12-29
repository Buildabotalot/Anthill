import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Arena } from '../../sim/mini.ts'
import { recharge,side,span,type Slab } from '../../sim/minigames/scent.ts'
import { color } from '../art.ts'
import { Field,lump,solo,stony,stream } from '../kit.ts'
import { cleared } from '../terrain.ts'

function paving(scene:T.Scene){
  const width=span*side,r=stream(211)
  const grout=stony('grout',6,1,.61,1.24,.05,{color:'#776654'})
  solo(scene,new RoundedBoxGeometry(width+.28,2,width+.28,3,.14),grout,0,-1.08)
  const weeds=new Field(lump(1,45,.36),stony('slabMoss',6,1,.5,1.12,.055))
  for(let i=0;i<240;i++){
    const u=(r()-.5)*width,v=(i%2?-1:1)*(width*.5+.09+r()*.33),k=r()*.22+.06
    weeds.add(i%4<2?u:v,-.22-r()*.23,i%4<2?v:u,k,k*.87,k*1.3,0,r()*3,0,r()<.7?'#69743a':'#aab749')
  }
  weeds.build(scene)
  const chalk=stony('chalk',4,1,.62,1.25,.036,{roughness:1})
  const tiles=new T.InstancedMesh(new RoundedBoxGeometry(span-.047,.21,span-.047,2,.055),chalk,side*side)
  const place=new T.Matrix4(),tint=new T.Color(),previous:string[]=[]
  const center=(side-1)/2,paper=new T.Color('#f7e8c9')
  tiles.receiveShadow=true
  for(let k=0;k<tiles.count;k++){
    tiles.setMatrixAt(k,place.makeTranslation((k%side-center)*span,-.105,((k/side|0)-center)*span))
  }
  scene.add(tiles)
  return (s:Slab)=>{
    for(let k=0;k<tiles.count;k++){
      const id=s.ink[k],base=id?color(id):'#d4c9ae'
      if(base===previous[k])continue
      previous[k]=base
      tiles.setColorAt(k,tint.set(base).lerp(paper,id?.085:0))
      tiles.instanceColor!.needsUpdate=true
    }
  }
}
function create(scene:T.Scene){
  const draw=paving(scene)
  const rings=Array.from({length:4},()=>solo(scene,new T.RingGeometry(.83,.92,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff8c1'})))
  return (s:Arena)=>{
    cleared.value.set(11,1)
    draw(s as Slab)
    rings.forEach((ring,i)=>{
      const p=s.ants[i]
      ring.visible=!!p
      if(!p)return
      ring.position.set(p.x,.05,p.y)
      ring.geometry.setDrawRange(0,6*Math.floor(64*(1-p.cooldown/recharge)))
    })
  }
}
export default {create,verb:'Dash three wide, every 3 s',move:'Mark tiles',wins:'Most tiles wins',
  fixed:true,distance:25.5,at:-1.35,elevation:.72,levels:[0]}
