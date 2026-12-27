// Draw every pixel the screen has, or as many as the frame rate allows.
import { camera,renderer,software } from './arena.ts'
import { budget } from './budget.ts'

export const picture=budget()
let last=0
const previous=camera.matrixWorld.clone(),projection=camera.projectionMatrix.clone()
function set(ratio:number){
  const want=Math.min(devicePixelRatio,ratio)
  if(software||Math.abs(renderer.getPixelRatio()-want)<.01)return false
  renderer.setPixelRatio(want)
  return true
}
// Keep the existing duel resolution independent of the yard's lower bound.
export const soften=()=>{set(1.4)}
// Compare the actual pose, including a turn in place, before resizing the canvas.
export function sharpen(gliding:boolean,drawing:boolean,time:number){
  const dt=time-last
  const still=!gliding&&(!last||previous.equals(camera.matrixWorld)&&projection.equals(camera.projectionMatrix))
  previous.copy(camera.matrixWorld);projection.copy(camera.projectionMatrix)
  last=time
  if(!drawing||dt<=0||dt>.25)picture.skip(still)
  else picture.frame(dt,still)
  if(!still||!set(picture.at))return false
  picture.skip()
  return true
}
