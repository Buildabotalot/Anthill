import * as T from 'three'
import { Batch,color } from '../art.ts'
import { lump,solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import { landing,type Curl } from '../../sim/minigames/curl.ts'

function create(scene:T.Scene){
  const ice=stony('frost',2,.6,.84,1.12,.014,{color:'#badce1',roughness:.29})
  solo(scene,new T.BoxGeometry(18,.54,15.2),ice,0,-.27)
  for(const [i,r] of [2.25,1.45,.7].entries()){
    const paint=new T.MeshStandardMaterial({color:['#456885','#fff1d6','#da6a37'][i]})
    solo(scene,new T.CircleGeometry(r,72).rotateX(-Math.PI/2),paint,0,.01*(i+1),-1.8)
  }
  const pieces=new Batch(scene,100)
  const toast=lump(3,5,.22).scale(.45,.26,.45)
  const chip=lump(2,37,.25).scale(.32,.16,.32)
  const aim=new T.RingGeometry(.39,.48,32).rotateX(-Math.PI/2)
  const shade=new T.CircleGeometry(.46,20).rotateX(-Math.PI/2)
  return (state:Arena)=>{
    const s=state as Curl
    cleared.value.set(12,1)
    pieces.clear()
    for(const c of s.stones){
      pieces.add(shade,'#6b7573',c.x,.045,c.y,1)
      pieces.add(toast,'#bd7336',c.x,.28,c.y,1)
      pieces.add(chip,color(c.id),c.x,.49,c.y,1)
    }
    s.sliders.forEach((n,i)=>{
      if(!n.held)return
      const p=s.ants[i],dest=landing(s,i)
      pieces.add(aim,color(p.id),dest.x,.07,dest.y,1)
      pieces.add(toast,'#dc9348',p.x+Math.sin(n.angle),.29,p.y-Math.cos(n.angle),1)
    })
    pieces.flush()
  }
}
function status(state:Arena,id:string){
  const s=state as Curl
  return s.sliders[s.ants.findIndex(a=>a.id===id)].left+' left'
}
export default {create,status,fixed:true,flick:true,verb:'Hold and release',distance:21,at:0,elevation:.7,levels:[0],backdropZ:-5}
