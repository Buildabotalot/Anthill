import * as T from 'three'
import { color } from '../art.ts'
import { solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import type { Jump } from '../../sim/minigames/jump.ts'

function create(scene:T.Scene){
  const bark=stony('jump-bark',4,.2,.53,1.36,.086,{color:'#925333'})
  const sand=stony('jump-sand',13,1,.71,1.12,.06,{color:'#f3c98a'})
  const white=new T.MeshStandardMaterial({color:'#fff9e0'})
  solo(scene,new T.BoxGeometry(10,.74,11),bark,-7,-.37)
  solo(scene,new T.BoxGeometry(14,.74,11),sand,5,-.37)
  solo(scene,new T.BoxGeometry(.32,.04,11),white,-2.15,0)
  for(let x=0;x<=10;x++)for(const z of [-1,1]){
    solo(scene,new T.BoxGeometry(.08,.05,x%2?.32:.6),bark,x,.006,z*5.19)
  }
  const markers=Array.from({length:4},()=>{
    const paint=new T.MeshStandardMaterial()
    const line=solo(scene,new T.BoxGeometry(9,.03,.08),paint)
    const best=solo(scene,new T.BoxGeometry(.14,.058,2.2),paint)
    return {paint,line,best}
  })
  return (state:Arena)=>{
    const s=state as Jump
    cleared.value.set(13,1)
    white.color.set(s.flash&&s.tick-s.flash<=20?0xffbd00:0xfff9e0)
    markers.forEach(({paint,line,best},i)=>{
      const p=s.ants[i]
      line.visible=!!p;best.visible=!!p&&s.runs[i].mark>-2
      if(!p)return
      paint.color.set(color(p.id))
      line.position.set(-7,.01,p.y+1.14)
      best.position.set(s.runs[i].mark,.01,p.y)
    })
  }
}
function status(state:Arena,id:string,ended:boolean){
  if(ended)return 'Longest jump counts'
  const s=state as Jump,r=s.runs[s.ants.findIndex(a=>a.id===id)]
  return r.takeoff<0&&s.ants.find(a=>a.id===id)!.x===-2?'Missed the line':r.left+(r.left===1?' jump':' jumps')+' left'
}
function title(state:Arena){
  const s=state as Jump
  return s.flash&&s.tick-s.flash<=20?'Jump!':'Run up'
}
export default {create,title,status,wins:'Longest jump wins',best:true,
  tries:(s:Arena,id:string)=>[(s as Jump).runs[s.ants.findIndex(a=>a.id===id)].left,'jumps'],
  fixed:true,verb:'Jump',distance:22,at:0,elevation:.7,levels:[0],backdropZ:-4}
