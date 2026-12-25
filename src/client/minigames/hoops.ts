import * as T from 'three'
import { color } from '../art.ts'
import { solo,stony,lump } from '../kit.ts'
import { cleared } from '../terrain.ts'
import { cross,hoop,path,target,type Hoops } from '../../sim/minigames/hoops.ts'
import type { Arena } from '../../sim/mini.ts'

function create(scene:T.Scene){
  const wood=stony('stump',2,.18,.62,1.18,.035,{color:'#c39054'})
  const bark=stony('acorn',3,1,.5,1.3,.035,{color:'#6a351f'})
  solo(scene,new T.CylinderGeometry(9,9.45,4,64),bark,0,-2.05)
  solo(scene,new T.CylinderGeometry(8.6,8.6,.12,64),wood,0,-.06)
  const grain=new T.MeshBasicMaterial({color:'#863c12',transparent:true,opacity:.26})
  for(let i=1;i<17;i++)
    solo(scene,new T.RingGeometry(i*.48,i*.48+.038,64).rotateX(-Math.PI/2),grain,.23,.007,-.1)
  const twig=new T.Group();scene.add(twig)
  solo(twig,new T.CylinderGeometry(.14,.24,2.65,9),bark,0,1.25,-1.42)
  solo(twig,new T.TorusGeometry(1.36,.153,8,56).rotateX(Math.PI/2),bark,0,2.5)
  const twine=new T.MeshStandardMaterial({color:'#ffdb85'})
  for(let i=0;i<16;i++){
    const t=i*Math.PI/8
    solo(twig,new T.TorusGeometry(.158,.044,6,12),twine,1.36*Math.sin(t),2.5,1.36*Math.cos(t)).rotation.y=t+Math.PI/2
    solo(twig,new T.CylinderGeometry(.035,.025,.93),twine,1.22*Math.sin(t),2.04,1.22*Math.cos(t))
  }
  solo(twig,new T.TorusGeometry(1.21,.035,6,48).rotateX(Math.PI/2),twine,0,1.58)
  const kits=Array.from({length:4},()=>{
    const nut=new T.Group();scene.add(nut)
    const shell=new T.MeshStandardMaterial({roughness:.35})
    solo(nut,new T.SphereGeometry(.32,16,12),shell).scale.y=1.36
    solo(nut,lump(2,32,.16),bark,0,.28).scale.set(.36,.19,.36)
    solo(nut,new T.CylinderGeometry(.028,.07,.15),bark,0,.51).rotation.z=.34
    const ink=new T.MeshBasicMaterial()
    const ring=solo(scene,new T.RingGeometry(.29,.42,32).rotateX(-Math.PI/2),ink)
    const shadow=solo(scene,new T.CircleGeometry(.28,16).rotateX(-Math.PI/2),grain)
    return {nut,ring,shadow,shell,ink}
  })
  return (state:Arena)=>{
    const s=state as Hoops,goal=hoop(s)
    cleared.value.set(10,1)
    twig.position.set(goal.x,0,goal.y)
    kits.forEach(({nut,ring,shadow,shell,ink},i)=>{
      const n=s.nuts[i],p=s.ants[i]
      nut.visible=shadow.visible=!!n&&(n.age>=0||n.left>0)
      ring.visible=!!n&&n.held>0
      if(!nut.visible)return
      const aim=target(s,i),pos=path(s,i)
      shell.color.set(color(p.id));ink.color.copy(shell.color)
      ring.position.set(aim.x,2.5,aim.y)
      nut.position.set(pos.x,pos.h,pos.y)
      nut.rotation.x=Math.max(0,n.age)*.18
      shadow.position.set(pos.x,.018,pos.y)
    })
  }
}
// Keep the last miss readable until the next attempt. The moving hoop
// must be sampled where it was when the nut crossed, not where it is now.
const misses=new Map<string,string>()
function status(state:Arena,id:string){
  const s=state as Hoops,n=s.nuts[s.ants.findIndex(p=>p.id===id)]
  if(s.tick<cross||n.held||n.age>=0&&n.age<cross)misses.delete(id)
  if(n.made)return '+'+n.made
  if(n.age>=cross){
    const goal=hoop(s,s.tick-n.age+cross)
    const x=n.x-goal.x,y=n.y-goal.y
    misses.set(id,Math.abs(y)>Math.abs(x)?y>0?'Short':'Long':x<0?'Wide left':'Wide right')
  }
  const miss=misses.get(id)
  return (miss?miss+' · ':'')+n.left+' left'
}
export default {create,status,verb:'Hold, then release',fixed:true,flick:true,distance:21,at:1,levels:[0],elevation:.7,backdropZ:-6}
