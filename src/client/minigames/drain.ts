import * as T from 'three'
import { solo,stony } from '../kit.ts'
import type { Arena } from '../../sim/mini.ts'
import type { Drain } from '../../sim/minigames/drain.ts'

function create(scene:T.Scene){
  scene.fog=null
  const iron=stony('galvanized',1,.55,.6,1.2,.025,{color:'#586f71',roughness:.58,metalness:.28,side:T.DoubleSide})
  const brass=new T.MeshStandardMaterial({color:'#df9958',roughness:.56,metalness:.35})
  const wall=stony('siding',.48,1,.54,1.4,.05,{color:'#905b43'})
  const board=new T.BoxGeometry(160,5,1)
  for(let i=0;i<20;i++)solo(scene,board,wall,0,-24+i*5,-14).rotation.x=-.15
  solo(scene,new T.CylinderGeometry(9.4,9.4,50,48,1,true,Math.PI/2,Math.PI),iron,0,18,-1.6)
  for(const d of [-1,1]){
    solo(scene,new T.CylinderGeometry(.44,.44,50,14),iron,d*9.4,18,-1.5)
    for(let i=0;i<6;i++)solo(scene,new T.BoxGeometry(4,1.2,13),iron,d*10,i*8,-8)
  }
  const ledges=Array.from({length:21},(_,i)=>{
    const x=solo(scene,new T.BoxGeometry(i?6.9:18,.32,4),brass,0,i*2-.16,-1.75)
    solo(x,new T.BoxGeometry(.5,.4,10),iron,0,-.22,-5)
    return x
  })
  const wet=new T.MeshStandardMaterial({color:'#8ee3ff',roughness:.18})
  const drops=Array.from({length:4},()=>solo(scene,new T.SphereGeometry(.47),wet))
  const water=solo(scene,new T.BoxGeometry(18,46,4),new T.MeshStandardMaterial({
    color:'#159fd2',roughness:.13,transparent:true,opacity:.58,depthWrite:false}))
  solo(water,new T.BoxGeometry(18,.16,4.1),wet,0,23,0)
  return (state:Arena)=>{
    const s=state as Drain
    ledges.forEach((m,i)=>m.position.x=s.ledges[i])
    drops.forEach((m,i)=>{
      const d=s.drops[i]
      m.visible=!!d
      if(d){m.position.set(d.x,d.h,1.4);m.scale.y=1.52}
    })
    water.position.set(0,s.water-23,1.1)
  }
}
function status(s:Arena,id:string){
  const p=s.ants.find(p=>p.id===id)!
  return p.cooldown?'Start in '+(p.cooldown/60).toFixed(1):'of 40'
}
export default {create,status,verb:'Jump',fixed:true,side:true,distance:68,at:20,elevation:0,levels:Array.from({length:21},(_,i)=>i*2)}
