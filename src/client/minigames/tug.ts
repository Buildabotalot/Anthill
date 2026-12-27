import { rhythmCue } from '../rhythm.ts'
import * as T from 'three'
import { color } from '../art.ts'
import { cleared } from '../terrain.ts'
import { solo,stony } from '../kit.ts'
import { leader,tension,type Tug } from '../../sim/minigames/tug.ts'
import type { Arena } from '../../sim/mini.ts'

function create(scene:T.Scene){
  const mud=stony('mud',3,1,.58,1.22,.072,{color:'#90603d',roughness:.67})
  const pond=stony('puddle',1,.46,.62,1.27,.02,{color:'#30a1a6',roughness:.21})
  solo(scene,new T.CylinderGeometry(9,9.2,.7,84),mud,0,-.35)
  solo(scene,new T.CylinderGeometry(2.56,2.6,.11,60),pond,0,-.036)
  const skin=new T.MeshStandardMaterial({color:'#eb8166',roughness:.38})
  const belt=new T.MeshStandardMaterial({color:'#f7b790'})
  const segment=new T.SphereGeometry(1,14,10)
  const core=solo(scene,segment,belt)
  const glow=solo(scene,new T.RingGeometry(.87,1,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#ffdf4a'}))
  const ends=Array.from({length:4},()=>{
    const stripe=new T.MeshStandardMaterial()
    const beads=Array.from({length:22},(_,i)=>solo(scene,segment,i>18?stripe:i%4?skin:belt))
    return {stripe,beads}
  })
  return (state:Arena)=>{
    const s=state as Tug
    cleared.value.set(10,1)
    const phase=s.call?tension(s.tick,s.answer||s.call).offset:22,slack=Math.min(1,Math.abs(phase)/22)
    const taut=rhythmCue(phase)&&!s.winner
    let x=0,z=0
    for(const p of s.ants){x+=p.x/s.ants.length;z+=p.y/s.ants.length}
    belt.emissive.set(taut?'#ffc021':'#000000')
    glow.visible=!s.winner;glow.scale.setScalar(.74+slack)
    glow.position.set(x,.04,z)
    core.position.set(x,.54,z);core.scale.setScalar(taut?.53:.34)
    ends.forEach(({stripe,beads},i)=>{
      const p=s.ants[i]
      if(p)stripe.color.set(color(p.id))
      beads.forEach((m,j)=>{
        m.visible=!!p&&!s.winner
        if(!p||s.winner)return
        const dx=p.x-x,dz=p.y-z,d=Math.max(.1,Math.hypot(dx,dz))
        const u=(j+1)/22,k=Math.max(.1,d-.78)*u
        const bend=slack*Math.sin(2*Math.PI*u)*.51
        m.position.set(x+(dx*k+dz*bend)/d,.49+.06*Math.sin(j*.7+s.tick*.1),z+(dz*k-dx*bend)/d)
        m.rotation.y=Math.atan2(dx,dz)
        m.scale.set(.2,.2,Math.max(.13,d/30))
      })
    })
  }
}
function title(state:Arena,label:(id:string)=>string){
  const s=state as Tug
  if(s.winner)return 'Splash!'
  if(s.answer)return s.tick-s.answer<24?'Pull back!':'Wait…'
  return label(leader(s))+(s.call?', pull!':' leads')
}
function status(state:Arena,id:string){
  const s=state as Tug
  if(s.winner||s.pulls[id]===s.exchange)return ''
  return leader(s)===id?s.call?'Pull!':'Your lead':s.answer?'Answer!':'Watch'
}
export default {create,title,status,wins:'Most points wins',verb:'Pull',fixed:true,distance:22,at:0,levels:[0],elevation:.7,backdropZ:-5}
