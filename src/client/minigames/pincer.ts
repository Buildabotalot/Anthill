import * as T from 'three'
import { alive,type Arena } from '../../sim/mini.ts'
import { guarding,halfArc,reach,type Duel } from '../../sim/minigames/pincer.ts'
import { clock } from '../../sim/wild.ts'
import { color } from '../art.ts'
import { Field,lump,solo,stony,stream } from '../kit.ts'
import { cleared } from '../terrain.ts'

function slate(scene:T.Scene){
  const r=stream(118)
  const stone=stony('slate',2.4,5,.5,1.28,.034,{color:'#9c9c92'},`
    float vein=abs(sin(.34*vSpot.x+.54*vSpot.z+.48*shape));
    diffuseColor.rgb+=vec3(.11,.093,.08)*(1.-smoothstep(.0,.032+px*.5,vein));`)
  solo(scene,new T.CylinderGeometry(7.5,8.3,2,100),stone,0,-1)
  const chips=new Field(lump(2,62,.25),stone)
  for(let i=0;i<100;i++){
    const a=i*2.4,d=7.55+r()*.28,h=.14+r()*.43
    chips.add(d*Math.sin(a),-h*.64,d*Math.cos(a),h,h*.63,.36,0,a,0,r()<.2?'#d7ad54':'#b8bec4')
  }
  chips.build(scene)
}

function fan(scene:T.Scene,index:number){
  const group=new T.Group()
  scene.add(group)
  const line=new T.MeshBasicMaterial(),fill=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
  const arc=(r:number,R:number)=>new T.RingGeometry(r,R,48,1,-Math.PI/2-halfArc,halfArc*2).rotateX(-Math.PI/2)
  solo(group,arc(.964,1),line)
  solo(group,arc(.27,.965),fill)
  const jaws=[-1,1].map(side=>{
    const jaw=solo(group,new T.ConeGeometry(.072,.6,6).rotateX(Math.PI/2),line)
    jaw.position.set(side*.1,.06,.59)
    return jaw
  })
  return (s:Duel)=>{
    const p=s.ants[index]
    group.visible=!!p&&alive(p)&&!s.round!.rest
    if(!group.visible)return
    const guard=guarding(s,p),left=s.strike[p.id]-s.tick
    const snap=left>0,open=snap?Math.min(1,left/6):guard?0:.85
    group.position.set(p.x,.021+.003*index,p.y)
    group.rotation.y=p.facing
    group.scale.setScalar(reach(s,p))
    line.color.set(p.stun?'#625950':guard?'#63eafa':snap?'#ffb327':color(p.id))
    fill.color.copy(line.color)
    fill.opacity=p.stun?.09:snap?.52:guard?.37:.13
    jaws.forEach((jaw,i)=>{
      const side=i?1:-1
      jaw.visible=!p.stun&&(guard||snap)
      jaw.rotation.y=side*(open*.81-.28)
      jaw.position.x=side*(.09+.22*open)
    })
  }
}
function create(scene:T.Scene){
  slate(scene)
  const fans=Array.from({length:4},(_,i)=>fan(scene,i))
  return (s:Arena)=>{
    cleared.value.set(8.6,1)
    fans.forEach(draw=>draw(s as Duel))
  }
}
export default {create,wins:'Last one with lives left wins',verb:'Tap to bite, hold to block once',move:'Walk',distance:22.6,at:-.6,elevation:.74,levels:[0],
  title:(s:Arena)=>s.round?.rest||s.round?.ready||s.tick-s.round!.began<14?undefined:
    'Round '+s.round!.n+', '+Math.ceil((clock(s,'pincer',1500)-s.tick)/60)+' s'}
