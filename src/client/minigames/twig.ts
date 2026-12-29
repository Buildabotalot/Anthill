import * as T from 'three'
import { jumpWindow,reversing,untilReverse,surface,type Twig } from '../../sim/minigames/twig.ts'
import type { Arena } from '../../sim/mini.ts'
import { cleared } from '../terrain.ts'
import { solo,stony,stream } from '../kit.ts'

function create(scene:T.Scene){
  const water=stony('pond',1.3,.48,.66,1.17,.062,{color:'#338a90',roughness:.18})
  solo(scene,new T.CircleGeometry(13,96).rotateX(-Math.PI/2),water,0,-3.47)
  const log=new T.Group();scene.add(log);log.position.y=-2.5
  const bark=stony('wetbark',3,.22,.45,1.32,.14,{color:'#905632',roughness:.49})
  const wood=new T.MeshStandardMaterial({color:'#d9a956'})
  const dark=new T.MeshStandardMaterial({color:'#492615'})
  solo(log,new T.CylinderGeometry(2.5,2.5,14,72).rotateZ(Math.PI/2),bark)
  for(const x of [-7,7]){
    solo(log,new T.CylinderGeometry(2.24,2.24,.13,36).rotateZ(Math.PI/2),wood,x)
    for(const r of [1,1.3,1.7,2.12])
      solo(log,new T.TorusGeometry(r,.036,5,56).rotateY(Math.PI/2),dark,x*1.01)
  }
  const r=stream(12)
  for(let i=0;i<112;i++){
    const t=r()*6.28
    const m=solo(log,new T.SphereGeometry(1,8,5),i%5?dark:wood,r()*12-6,Math.cos(t)*2.49,Math.sin(t)*2.49)
    m.scale.set(.16+r()*1.3,.035,.04+r()*.075);m.rotation.x=t
  }
  const warning=new T.MeshBasicMaterial({color:'#ffe351'})
  for(const x of [-6.3,6.3])solo(log,new T.TorusGeometry(2.53,.08,8,64).rotateY(Math.PI/2),warning,x)
  return (state:Arena)=>{
    const s=state as Twig
    cleared.value.set(12,1);log.rotation.x=s.angle
    warning.color.set(untilReverse(s)<=jumpWindow?'#ff4014':reversing(s)?'#ff982c':'#ffe351')
  }
}
export default {create,verb:'Jump',move:'Run up and down',fixed:true,pond:true,floor:surface,distance:16,at:-1.35,elevation:.7,levels:[0],backdropZ:-4,
  title:(s:Twig)=>s.round!.ready||s.round!.rest?undefined:s.tick<s.round!.began?(s.sign>0?'Run ↑':'Run ↓')+' in '+Math.ceil((s.round!.began-s.tick)/60):reversing(s)?(untilReverse(s)>jumpWindow?'Reversing soon':'Reversing!'):(Math.abs(s.spin)>.05?s.spin:s.sign)>0?'Run ↑':'Run ↓'}
