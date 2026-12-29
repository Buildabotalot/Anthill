import * as T from 'three'
import { fuse,type Seed } from '../../sim/minigames/hot.ts'
import type { Arena } from '../../sim/mini.ts'
import { Field,lump,solo,stony,stream } from '../kit.ts'
import { cleared } from '../terrain.ts'

function create(scene:T.Scene){
  const r=stream(68),soil=stony('packedEarth',3.6,1,.49,1.26,.058,{color:'#b98252'})
  solo(scene,new T.CylinderGeometry(8,8.85,2,112),soil,0,-1)
  const stone=stony('seedStone',4,1,.64,1.2,.038,{color:'#89827a'})
  const grit=new Field(lump(1,14,.36),stone)
  for(let i=0;i<210;i++){
    const a=i*2.4,d=8+r()*.32,w=.04+r()*.17
    grit.add(d*Math.sin(a),-.05-r()*.12,d*Math.cos(a),w,w*.74,w*1.6,0,a,0,r()<.4?'#ae957c':'#eed6aa')
  }
  grit.build(scene)
  const stones=Array.from({length:3},(_,i)=>{
    const rock=solo(scene,lump(4,i+44,.12,1),stone)
    rock.scale.set(.88,.66,.88)
    return rock
  })
  const seed=new T.Group(),shell=new T.MeshStandardMaterial({roughness:.3})
  scene.add(seed)
  const kernel=solo(seed,new T.SphereGeometry(.49,32,20),shell)
  kernel.scale.y=1.24
  const seam=new T.MeshStandardMaterial({color:'#592812',roughness:.46})
  for(let i=0;i<3;i++){
    const line=solo(seed,new T.TorusGeometry(.488,.014,6,40),seam)
    line.scale.y=1.24;line.rotation.y=i*Math.PI/3
  }
  solo(seed,new T.ConeGeometry(.108,.3,8),seam,0,.64).rotation.z=.48
  const mark=new T.MeshBasicMaterial({color:'#ffde48'})
  const halo=solo(scene,new T.RingGeometry(.92,1.06,64).rotateX(-Math.PI/2),mark)
  const lock=solo(scene,new T.RingGeometry(.84,.91,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:'#aeedff'}))
  return (state:Arena)=>{
    const s=state as Seed,p=s.ants.find(q=>q.id===s.holder)!
    cleared.value.set(9,1)
    stones.forEach((m,i)=>m.position.set(s.rocks[i].x,.15,s.rocks[i].y))
    seed.visible=halo.visible=!s.round!.rest
    // Age is public. The shaking gives a sense of danger without
    // letting a player read the exact fuse from a progress bar.
    const t=Math.max(0,s.tick-s.round!.began),u=Math.min(1,t/fuse(s.short)[1])
    const phase=t*(.1+.38*u),pulse=(Math.sin(phase)+1)/2
    seed.position.set(p.x,1.35+.21*u,p.y)
    seed.rotation.set(.1+u*.21*Math.cos(phase),p.facing,.18+u*.31*Math.sin(phase))
    seed.scale.setScalar(.8+u*(.47+.18*pulse))
    shell.color.setHSL(.135*(1-u),1,.52)
    shell.emissive.copy(shell.color).multiplyScalar(.16+u*pulse)
    mark.color.copy(shell.color)
    halo.position.set(p.x,.033,p.y);halo.scale.setScalar(1+u*pulse*.29)
    const q=s.ants.find(a=>a.id===s.blocked)
    lock.visible=!!q&&s.tick<s.unlock&&seed.visible
    if(q)lock.position.set(q.x,.034,q.y)
    lock.geometry.setDrawRange(0,6*Math.max(0,Math.ceil((s.unlock-s.tick)*64/30)))
  }
}
export default {create,verb:'Dash',move:'Run',distance:23.5,at:-.6,elevation:.7,levels:[0],
  title:(s:Arena,name:(id:string)=>string)=>s.round!.rest?'Pop!':s.round!.ready?undefined:name((s as Seed).holder)+' has the seed'}
