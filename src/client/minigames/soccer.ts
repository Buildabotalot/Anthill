import * as T from 'three'
import { color } from '../art.ts'
import { solo,stony,lump,paper } from '../kit.ts'
import { cleared } from '../terrain.ts'
import { finalWhistle,regulation,goals,pitch,type Soccer } from '../../sim/minigames/soccer.ts'
import type { Arena } from '../../sim/mini.ts'

function create(scene:T.Scene){
  const map=paper(1200,840,g=>{
    for(let i=0;i<10;i++){
      g.fillStyle=i%2?'#65863b':'#799643'
      g.fillRect(i*120,0,120,840)
    }
    g.strokeStyle='#fff4c9';g.lineWidth=8
    g.strokeRect(6,6,1188,828)
    g.beginPath();g.moveTo(600,6);g.lineTo(600,834);g.stroke()
    g.beginPath();g.arc(600,420,150,0,Math.PI*2);g.stroke()
  })
  const turf=stony('turf',6,1,.52,1.18,.054,{map})
  solo(scene,new T.BoxGeometry(20,.55,14),turf,0,-.275)
  const boundary=solo(scene,new T.RingGeometry(6.9,7,96).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff4c9'}),0,.018)
  const frames=goals.map(g=>{
    const posts=new T.Group();scene.add(posts)
    posts.position.set(g.x,0,g.y);posts.rotation.y=Math.atan2(g.x,g.y)
    const paint=new T.MeshStandardMaterial()
    for(const d of [-1,1]){
      solo(posts,new T.CylinderGeometry(.13,.19,1.54,12),paint,d*2.72,.77)
      solo(posts,new T.BoxGeometry(.12,.13,1.35),paint,d*2.72,.14,.62)
    }
    solo(posts,new T.BoxGeometry(5.54,.32,1.3),paint,0,-.15,.67)
    for(let i=-6;i<=6;i++)solo(posts,new T.CylinderGeometry(.024,.03,1.1,6),paint,i*.43,.56,1.23)
    return {posts,paint}
  })
  const pea=solo(scene,lump(5,44,.063),stony('pea',4,1,.82,1.16,.013,{roughness:.36,color:'#b9df3b'}))
  pea.scale.setScalar(.58)
  solo(pea,lump(2,10,.05),new T.MeshStandardMaterial({color:'#5a8527'}),0,.9,.18).scale.set(.39,.18,.19)
  const shadow=solo(scene,new T.CircleGeometry(.65,32).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:'#382517',transparent:true,opacity:.42}))
  const halo=solo(scene,new T.RingGeometry(.74,.82,36).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#fff4be'}))
  return (state:Arena)=>{
    const s=state as Soccer,b=s.pea
    cleared.value.set(14,1)
    boundary.visible=s.ants.length>2
    const marks=pitch(s.ants.length)
    frames.forEach(({posts,paint},i)=>{
      const p=s.ants[i];posts.visible=!!p
      if(p){
        const g=marks[i]
        posts.position.set(g.x,0,g.y);posts.rotation.y=Math.atan2(g.x,g.y)
        paint.color.set(color(p.id))
      }
    })
    pea.position.set(b.x,.58,b.y);pea.rotation.set(b.angle,0,-b.angle)
    shadow.position.set(b.x,.02,b.y)
    halo.position.set(b.x,.03,b.y)
  }
}
export default {create,wins:'Most goals wins',verb:'Kick',move:'Run',fixed:true,distance:21,at:.2,elevation:.7,levels:[0],backdropZ:-6,
  title:(s:Arena)=>(s as Soccer).pause?'Goal!':s.tick>=regulation?'Overtime, '+Math.ceil((finalWhistle-s.tick)/60):undefined}
