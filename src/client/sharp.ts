// Draw every pixel the screen has, or as many as the frame rate allows.
import { renderer, software } from './arena.ts'
import { budget, lowest } from './budget.ts'

const picture=budget()
let last=0
function set(ratio:number){
  const want=Math.min(devicePixelRatio,ratio)
  if(software||Math.abs(renderer.getPixelRatio()-want)<.01)return false
  renderer.setPixelRatio(want)
  return true
}
// Duels have always run at this size. Switch as the screen changes, where nobody sees the pause.
export const soften=()=>{set(lowest)}
// Changing the size stalls the graphics card for up to a quarter of a second, so it waits until the view is still.
// Says whether the size changed, which leaves the canvas empty until the next drawing.
export function sharpen(gliding:boolean,drawing:boolean,time:number){
  const dt=time-last
  last=time
  if(!drawing||dt<=0||dt>.1)picture.skip()
  else picture.frame(dt)
  if(gliding||!set(picture.at))return false
  picture.skip()
  return true
}
