// Pull back toward the bottom of the screen to set the distance. The last
// sample survives a complete down/move/up between simulation frames.
import { stick, type Input } from '../sim/mini.ts'

let pull:{id:number,x:number,y:number}|undefined
let value:Input|undefined,drag:Input|undefined,released=false
export function resetFlick(){
  pull=value=drag=undefined;released=false
}
addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary||document.body.dataset.screen!=='duel')return
  resetFlick()
  pull={id:e.pointerId,x:e.clientX,y:e.clientY}
  drag=stick(0,0)
})
function update(e:PointerEvent){
  if(!pull||e.pointerId!==pull.id)return
  const x=e.clientX-pull.x,y=e.clientY-pull.y
  const reach=Math.max(36,innerHeight*.08)
  drag=Math.hypot(x,y)<5?stick(0,0):stick(x/reach,y/reach)
  if(y<6)return
  const range=Math.max(100,innerHeight*.31)
  value=stick(x/range,y/range,true)
}
addEventListener('pointermove',update)
addEventListener('pointerup',e=>{
  if(!pull||e.pointerId!==pull.id)return
  update(e)
  released=true;pull=undefined
})
addEventListener('pointercancel',resetFlick)
addEventListener('blur',resetFlick)
export function readFlick(steering=false){
  const v=steering&&drag?{...drag,a:released}:value
  if(released)resetFlick()
  return v
}
