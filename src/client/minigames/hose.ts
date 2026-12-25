// A sprinkler sweeping over a round sun-bleached paving stone.
import * as T from 'three'
import type { Hose } from '../../sim/minigames/hose.ts'
import { solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'

function create(scene:T.Scene){
  const sandstone=stony('paver',2,1,.7,1.18,.055,{color:'#c6ab82'})
  solo(scene,new T.CylinderGeometry(6.9,7.1,1,96),sandstone,0,-.5)
  const brass=new T.MeshStandardMaterial({color:'#e8aa47',metalness:.58,roughness:.29})
  const rubber=stony('rubber',5,1,.74,1.18,.004,{color:'#176563',roughness:.37})
  const enamel=new T.MeshStandardMaterial({color:'#ff6022'})
  for(const r of [3.5,5.55,6.6])
    solo(scene,new T.RingGeometry(r-.06,r,96).rotateX(-Math.PI/2),rubber,0,.012)
  const arm=new T.Group()
  scene.add(arm)
  solo(arm,new T.CylinderGeometry(.65,.86,.77,24),rubber,0,.38)
  solo(arm,new T.CylinderGeometry(.46,.58,.28,6),brass,0,.82)
  function cuff(x:number,r:number,w:number,mat:T.Material){
    solo(arm,new T.CylinderGeometry(r,r,w,24),mat,x,.26).rotation.z=Math.PI/2
  }
  cuff(0,.22,12.3,enamel)
  for(const d of [-1,1]){
    cuff(6*d,.31,.68,brass)
    cuff(6.36*d,.22,.14,rubber)
    for(let i=0;i<5;i++)cuff(d*(.8+.16*i),.26,.09,rubber)
  }
  const lines=[-1,1].map(d=>solo(arm,new T.RingGeometry(3.47,5.55,24,1,0,.56).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#ff7023',transparent:true,opacity:.38,side:T.DoubleSide}),0,.022))
  return (state:Arena)=>{
    const s=state as Hose
    cleared.value.set(8,1)
    arm.rotation.y=-s.angle
    lines.forEach((m,i)=>m.rotation.y=i*Math.PI-(s.direction>0?.56:0))
  }
}
export default {create,verb:'Jump',fixed:true,elevation:.7,distance:18,at:0,levels:[0],backdropZ:-5}
