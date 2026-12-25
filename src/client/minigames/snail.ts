import * as T from 'three'
import type { Arena } from '../../sim/mini.ts'
import { color } from '../art.ts'
import { solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'

function create(scene:T.Scene){
  const soil=stony('derby-soil',3,1,.5,1.24,.1,{color:'#8a5c35'})
  solo(scene,new T.BoxGeometry(25,.48,12),soil,0,-.24)
  const shell=stony('spiral',5,1,.73,1.3,.025,{color:'#de9d58',roughness:.34})
  const skin=new T.MeshStandardMaterial({color:'#b3ab69',roughness:.22})
  const band=new T.MeshStandardMaterial({color:'#60311e'})
  const spiral=new T.CatmullRomCurve3(Array.from({length:67},(_,i)=>{
    const t=i*.24,r=.035+.0088*i
    return new T.Vector3(Math.cos(t)*r,.9+Math.sin(t)*r,.49*Math.sqrt(1-(r/.66)**2))
  }))
  const coil=new T.TubeGeometry(spiral,92,.034,6)
  const sphere=new T.SphereGeometry(1,24,16)
  const riders=Array.from({length:4},()=>{
    const root=new T.Group(),body=new T.Group()
    scene.add(root);root.add(body)
    const shellMesh=solo(root,sphere,shell,0,.9)
    shellMesh.scale.set(.68,.68,.49)
    solo(root,coil,band)
    solo(body,sphere,skin,.08,.21).scale.set(1.12,.23,.44)
    solo(body,sphere,skin,.96,.39).scale.set(.31,.4,.29)
    const glow=new T.MeshBasicMaterial()
    for(const side of [-1,1]){
      const stalk=solo(body,new T.CylinderGeometry(.025,.052,.67),skin,1.1,.91,side*.22)
      stalk.rotation.set(side*.43,0,-.34)
      solo(body,sphere,glow,1.22,1.22,side*.36).scale.setScalar(.123)
    }
    const trail=solo(scene,new T.BoxGeometry(1,.02,.68),new T.MeshStandardMaterial({transparent:true,opacity:.5,roughness:.18}))
    return {root,body,glow,trail}
  })
  return (s:Arena)=>{
    cleared.value.set(14,1)
    riders.forEach(({root,body,glow,trail},i)=>{
      const p=s.ants[i]
      root.visible=trail.visible=!!p
      if(!p)return
      root.position.set(p.x+2.23,0,p.y)
      body.scale.x=p.stun?.4:Math.min(1,.45+(20-p.cooldown)*.055)+p.hop*.013
      body.scale.x=Math.max(.4,body.scale.x)
      glow.color.set(p.cooldown?'#33251d':'#eeff25')
      trail.position.set((p.x-9)/2,.018,p.y)
      trail.scale.x=13.46+p.x
      ;(trail.material as T.MeshStandardMaterial).color.set(color(p.id))
    })
  }
}
function status(s:Arena,id:string,ended:boolean){
  if(ended)return ''
  const p=s.ants.find(a=>a.id===id)!
  return p.stun?'Hiding':p.cooldown?'Wait':'Poke!'
}
export default {create,status,verb:'Poke',fixed:true,distance:23,at:0,elevation:.7,levels:[0],backdropZ:-5}
