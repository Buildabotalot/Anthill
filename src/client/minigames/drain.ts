import * as T from 'three'
import { solo,stony } from '../kit.ts'
import type { Arena } from '../../sim/mini.ts'
import { flooded,rim,stranded,type Drain } from '../../sim/minigames/drain.ts'

function create(scene:T.Scene){
  scene.fog=null
  scene.add(new T.HemisphereLight('#fff9d9','#c0eaff',.9))
  const fill=new T.DirectionalLight('#fff5df',1.3)
  fill.position.set(0,6,12)
  scene.add(fill)
  const iron=stony('galvanized',1,.55,.6,1.2,.025,{color:'#9bbabe',roughness:.72,metalness:.1,side:T.DoubleSide})
  const brass=new T.MeshStandardMaterial({color:'#f4ac5a',roughness:.56,metalness:.35})
  const wall=stony('siding',.48,1,.54,1.4,.05,{color:'#72412d'})
  const board=new T.BoxGeometry(160,5,1)
  for(let i=0;i<20;i++)solo(scene,board,wall,0,-24+i*5,-14).rotation.x=-.15
  solo(scene,new T.CylinderGeometry(9.4,9.4,24,48,1,true,Math.PI/2,Math.PI),iron,0,5,-1.6)
  for(const d of [-1,1]){
    solo(scene,new T.CylinderGeometry(.44,.44,24,14),iron,d*9.4,5,-1.5)
    for(let i=0;i<6;i++)solo(scene,new T.BoxGeometry(4,1.2,13),iron,d*10,i*8,-8)
  }
  const ledges=Array.from({length:rim+1},(_,i)=>{
    const x=solo(scene,new T.BoxGeometry(i?6.9:18,.32,4),brass,0,i*2-.16,-1.75)
    solo(x,new T.BoxGeometry(.5,.4,10),iron,0,-.22,-5)
    return x
  })
  const finish=new T.MeshStandardMaterial({color:'#ffec8e',emissive:'#9a5520'})
  solo(scene,new T.BoxGeometry(7,.19,.27),finish,0,rim*2-.1,.3)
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
  if(flooded(s as Drain))return 'Flooded · Best height'
  if(stranded(s as Drain,p))return 'Underwater'
  return p.cooldown?'Start in '+(p.cooldown/60).toFixed(1):'of '+rim*2
}
export default {create,status,verb:'Jump',fixed:true,side:true,distance:29,at:rim+1.2,elevation:0,levels:Array.from({length:rim+1},(_,i)=>i*2)}
