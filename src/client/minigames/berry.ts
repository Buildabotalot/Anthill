import * as T from 'three'
import type { Arena } from '../../sim/mini.ts'
import { aim,arc,splash,type Berry } from '../../sim/minigames/berry.ts'
import { color } from '../art.ts'
import { lump,solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'

function create(scene:T.Scene){
  const porcelain=new T.MeshStandardMaterial({color:'#fff1d9',roughness:.28})
  solo(scene,new T.CylinderGeometry(8,6,.7,96),porcelain,0,-.35)
  const glaze=new T.MeshStandardMaterial({color:'#204d80',roughness:.31})
  for(const r of [7.34,7.51,7.94])
    solo(scene,new T.TorusGeometry(r,r>7.9?.103:.036,10,100).rotateX(Math.PI/2),glaze)
  const sugar=stony('sugar',12,1,.68,1.26,.036,{color:'#fffef8'})
  const blocks=Array.from({length:4},()=>solo(scene,new T.BoxGeometry(1.85,1.85,1.85),sugar))
  const fruit=lump(3,9,.11)
  const red=stony('berry',12,1,.54,1.26,.018,{color:'#d61037',roughness:.28})
  const markers=Array.from({length:4},()=>{
    const ball=solo(scene,fruit,red)
    ball.scale.setScalar(.51)
    const target=solo(scene,new T.RingGeometry(splash-.13,splash,48).rotateX(-Math.PI/2),new T.MeshBasicMaterial())
    const shadow=solo(scene,new T.CircleGeometry(.4,18).rotateX(-Math.PI/2),
      new T.MeshBasicMaterial({transparent:true,opacity:.32,color:'#461621'}))
    return {ball,target,shadow}
  })
  return (state:Arena)=>{
    const s=state as Berry
    cleared.value.set(9,1)
    s.cubes.forEach((c,i)=>{
      const m=blocks[i]
      m.visible=!!c.hp;m.scale.setScalar(.7+c.hp*.1)
      m.position.set(c.x,.92*m.scale.y,c.y)
      m.rotation.y=(3-c.hp)*.24
    })
    markers.forEach(({ball,target,shadow},i)=>{
      const p=s.ants[i],b=p&&s.shots.find(v=>v.id===p.id)
      ball.visible=shadow.visible=target.visible=!!(b||p?.buffer&&!p.respawn)
      if(!ball.visible)return
      const end=b??aim(p),pos=b?arc(b):{x:p.x+Math.sin(p.facing),y:p.y+Math.cos(p.facing),h:.84}
      ball.position.set(pos.x,pos.h,pos.y)
      target.position.set(end.x,.028,end.y)
      ;(target.material as T.MeshBasicMaterial).color.set(color(p.id))
      shadow.position.set(pos.x,.02,pos.y)
    })
  }
}
export default {create,wins:'Last one with lives left wins',verb:'Hold to aim, release to throw. Sugar blocks shots',move:'Run',fixed:true,distance:21,at:0,elevation:.7,levels:[0],backdropZ:-6,
  title:(s:Arena)=>s.tick<180?'Safe for '+Math.ceil(3-s.tick/60):undefined}
