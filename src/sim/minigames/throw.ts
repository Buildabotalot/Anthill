import type { Input } from '../mini.ts'
import { atan2 } from '../trig.ts'

// Aim directly, nudge with left/right, or pull back like a slingshot.
export function charge(shot:{angle:number;held:number},v:Input,ticks:number,low:number,high:number,pullRate=ticks){
  const pull=v.a&&v.y>0
  const aim=pull?atan2(-v.x,v.y):v.y<-.25?atan2(v.x,-v.y):shot.angle+v.x*.021
  shot.angle=Math.max(low,Math.min(high,aim))
  // The drag sets a target, but it takes a short pull to reach full power.
  if(pull){
    const target=Math.max(1,Math.round(Math.min(1,Math.hypot(v.x,v.y))*ticks))
    shot.held=Math.min(target,shot.held+pullRate)
  }
  else if(v.a)shot.held++
}
