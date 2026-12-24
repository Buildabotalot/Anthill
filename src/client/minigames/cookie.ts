import * as T from 'three'
import { Batch, pebble, box } from '../art.ts'
import type { Arena } from '../../sim/mini.ts'
import { HEX } from '../../sim/minigames/cookie.ts'
export function cookieView(scene:T.Scene) {
  const b=new Batch(scene,640)
  const hex=new T.CylinderGeometry(HEX*.975,HEX*.94,.47,6)
  const line=new T.Vector3()
  return (s:Arena,camera:T.PerspectiveCamera)=>{
    const cutouts=s.ants.filter(p=>p.layer>0&&p.lives&&!p.respawn).map(p=>{
      line.set(p.x,p.height+.55,p.y)
      return line.clone().lerp(camera.position,Math.max(0,-line.y/Math.max(.01,camera.position.y-line.y)))
    })
    b.clear()
    s.tiles.forEach((t,i)=>{
      const age = t.breaks ? s.tick-t.breaks : -Infinity
      if(age>20 || !t.layer&&cutouts.some(c=>Math.hypot(c.x-t.x,c.z-t.y)<1.35))return
      const off = age>0?age*age*.014:0
      const y = -2*t.layer-off+(age>-36?.035*Math.sin(age*1.9):0)
      const tint = t.layer ? ['#aa5830','#bb6837'] : ['#f6c16b','#f4b350']
      b.add(hex,t.breaks?'#ef7336':tint[i%2],t.x,y-.24,t.y,1,1,1,off*.5)
      if(!off){
        for(let j=0;j<2;j++) {
          const a=i*1.73+j*3
          b.add(pebble,'#663729',t.x+Math.cos(a)*.37,y,t.y+Math.sin(a)*.37,.15,.09,.16,0,a)
        }
        if(t.breaks)for(let j=-1;j<=1;j++)
          b.add(box,'#653024',t.x+j*.32,y+.012,t.y,.47,.035,.078,0,j?.64:-.64)
      }
    })
    b.flush()
  }
}

export default {create:cookieView,verb:'Hop',elevation:.87,distance:23,at:-.76,levels:[0,-2]}
