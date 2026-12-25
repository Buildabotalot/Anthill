// Draw the bottle cap and its shrinking rim from the duel snapshot.
import * as T from 'three'
import { pivot, surface } from '../../sim/minigames/rock.ts'
import { Batch, box } from '../art.ts'
import type { Arena } from '../../sim/mini.ts'
export function sumoView(scene:T.Scene) {
  const group=new T.Group()
  scene.add(group)
  const b = new Batch(group)
  const cap = new T.CylinderGeometry(1,1,1,72)
  b.add(cap,'#a72c23',0,-.72,0,7,1.34,7)
  b.add(cap,'#e35536',0,-.08,0,6.94,.16,6.94)
  for(let i=0;i<52;i++) {
    const a=i/52*Math.PI*2
    b.add(box,i%2?'#e54d31':'#bf352b',Math.sin(a)*6.95,-.82,Math.cos(a)*6.95,.55,1.24,.31,0,a)
  }
  for(const [r,w] of [[6.64,.17],[6.16,.055],[2.12,.1],[1.88,.045]]){
    b.add(new T.TorusGeometry(r,w,6,72),'#ffe0a0',0,0,0,1,1,1,Math.PI/2)
  }
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6
    b.add(box,'#ffbc6c',Math.sin(a)*5.79,.007,Math.cos(a)*5.79,.12,.016,i%3?.24:.55,0,a)
  }
  const star = new T.Shape()
  for(let i=0;i<10;i++){
    const a=Math.PI*i/5, r=i%2?.74:1.56
    if(!i)star.moveTo(0,r)
    else star.lineTo(Math.sin(a)*r,Math.cos(a)*r)
  }
  star.closePath()
  b.add(new T.ShapeGeometry(star),'#ffdb8e',0,.012,0,1,1,1,-Math.PI/2)
  b.flush()
  const support=new Batch(scene,1)
  support.add(new T.IcosahedronGeometry(1,1),'#79624f',0,-pivot-1.3,0,1.6,1.32,1.45)
  support.flush()
  const up=new T.Vector3(0,1,0),normal=new T.Vector3()
  return (s:Arena)=>{
    group.scale.set(s.radius/7,1,s.radius/7)
    const r=s.rock!
    group.position.y=surface(r,0,0)
    group.quaternion.setFromUnitVectors(up,normal.set(r.x,1,r.z).normalize())
  }
}

export default {create:sumoView,verb:'Dash',elevation:.55,distance:20,at:.12,levels:[0]}
