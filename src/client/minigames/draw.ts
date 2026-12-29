import * as T from 'three'
import { leafShape,solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import type { Draw } from '../../sim/minigames/draw.ts'

function create(scene:T.Scene){
  const clay=stony('terracotta',4,1,.58,1.15,.045,{color:'#bc6d45'})
  solo(scene,new T.CylinderGeometry(6.4,6.7,1.2,80),clay,0,-.6)
  const rim=new T.MeshStandardMaterial({color:'#f6c691'})
  for(const r of [1.88,5.95,6.28])solo(scene,new T.TorusGeometry(r,.065,8,72).rotateX(Math.PI/2),rim)
  const leaf=new T.Group();scene.add(leaf)
  const blade=leafShape(0,.2).scale(1.85,1,3.4)
  const green=stony('dropleaf',3,.6,.75,1.22,.007,{color:'#a7cc31',side:T.DoubleSide})
  solo(leaf,blade,green)
  const vein=new T.MeshStandardMaterial({color:'#e3df78'})
  solo(leaf,new T.CylinderGeometry(.02,.066,3.95),vein,0,.11,-.26).rotation.x=Math.PI/2
  for(const d of [-1,1])for(let i=-2;i<=2;i++){
    const v=solo(leaf,new T.CylinderGeometry(.014,.025,1.12),vein,d*.45,.112,i*.42+.22)
    v.rotation.z=d*1.13;v.rotation.x=Math.PI/2
  }
  const shade=solo(scene,new T.CircleGeometry(1,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#3d2211',transparent:true,opacity:.32}),0,.012)
  return (state:Arena)=>{
    const s=state as Draw,u=Math.max(0,Math.min(1,(s.tick-(s.dropAt??s.tick))/51))
    cleared.value.set(8,1)
    leaf.position.set(.86*Math.sin(7*u)*(1-u),.16+3.3*(1-u)-2.7*(s.round!.n===1?(s.round!.ready??0)/180:0),.25*Math.sin(8*u))
    leaf.rotation.set(.82*(1-u),.55+u*3,1.13*Math.sin(9*u))
    shade.scale.setScalar(.54+u*.7)
    shade.position.x=leaf.position.x
  }
}
function title(state:Arena){
  const s=state as Draw
  if(s.round!.n===1&&s.round!.ready)return 'Get ready, '+Math.ceil(s.round!.ready/60)
  if(s.round!.rest)return s.early.length?'Too early!':undefined
  if(!s.round!.ready)return s.tick>=s.dropAt?'Strike!':'Wait…'
}
export default {create,wins:'Last one with lives left wins',title,verb:'Strike',fixed:true,distance:17,at:.82,elevation:.7,levels:[0],backdropZ:-4}
