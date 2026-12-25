import type { Input } from '../mini.ts'
import { atan2 } from '../trig.ts'

// Aim directly, nudge with left/right, or pull back like a slingshot.
export function charge(shot:{angle:number;held:number},v:Input,ticks:number,low:number,high:number){
  const pull=v.a&&v.y>0
  const aim=pull?atan2(-v.x,v.y):v.y<-.25?atan2(v.x,-v.y):shot.angle+v.x*.021
  shot.angle=Math.max(low,Math.min(high,aim))
  if(pull)shot.held=Math.max(1,Math.round(Math.min(1,Math.hypot(v.x,v.y))*ticks))
  else if(v.a)shot.held++
}
