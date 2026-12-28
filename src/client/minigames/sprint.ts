import { rhythmCue } from '../rhythm.ts'
import * as T from 'three'
import { color } from '../art.ts'
import { cleared } from '../terrain.ts'
import { solo,stony,sheet } from '../kit.ts'
import type { Arena } from '../../sim/mini.ts'
import { steps,offset,period,type Sprint } from '../../sim/minigames/sprint.ts'

function create(scene:T.Scene){
  const leaf=stony('spring-leaf',3,.23,.64,1.23,.013,{color:'#529433',side:T.DoubleSide})
  const vein=new T.MeshStandardMaterial({color:'#bad15a'})
  const blade=sheet(48,8,(u,t)=>[(t-.5)*25,-.03,u*(4.1+1.65*Math.sin(Math.PI*t))])
  solo(scene,blade,leaf)
  solo(scene,new T.CylinderGeometry(.07,.12,25,10).rotateZ(Math.PI/2),vein,0,-.03)
  for(let i=-5;i<=4;i++)for(const side of [-1,1])
    solo(scene,new T.BoxGeometry(.044,.06,5.7),vein,i*2+1.2,-.02,2.25*side).rotation.y=side*.58
  const rings=Array.from({length:4},()=>{
    const base=solo(scene,new T.RingGeometry(.92,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fffde0'}))
    const paint=new T.MeshBasicMaterial()
    const moving=solo(scene,new T.RingGeometry(.91,1,48).rotateX(-Math.PI/2),paint)
    return {base,moving,paint}
  })
  return (s:Arena)=>{
    cleared.value.set(14,1)
    const {cue}=s as Sprint,phase=offset(s.tick,cue)
    rings.forEach(({base,moving,paint},i)=>{
      const p=s.ants[i]
      base.visible=!!p;moving.visible=!!p&&!!cue&&phase<=18
      if(!p)return
      base.position.set(p.x,.06,p.y)
      moving.position.set(p.x,.078,p.y)
      moving.scale.setScalar(1-phase/period*1.65)
      paint.color.set(rhythmCue(phase)?'#ffcb04':color(p.id))
    })
  }
}
function title(s:Arena){
  const {pulse,cue}=s as Sprint
  if(!cue)return 'Ready'
  if(pulse===steps(s)&&s.tick>cue+30)return 'Finish'
  return rhythmCue(offset(s.tick,cue))?'Step!':pulse+' / '+steps(s)
}
function status(state:Arena,id:string){
  const s=state as Sprint
  if(s.taps[id]!==s.pulse)return ''
  return ['Miss','Good','Great','Perfect'][s.ants.find(p=>p.id===id)!.buffer]
}
export default {create,title,status,wins:'Furthest ant wins',verb:'Step',fixed:true,distance:23,at:0,levels:[0],elevation:.7,backdropZ:-4}
