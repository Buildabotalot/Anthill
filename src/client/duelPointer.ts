// Hold to run toward a point on the cap or the cookie. A tap dashes there. Keep a tap
// between frames until the next input sample, including in an online room.
import * as T from 'three'
import { stick } from '../sim/mini.ts'
import type { Ant } from '../sim/mini.ts'
import { surface, type Rock } from '../sim/minigames/rock.ts'

type Target={camera:T.PerspectiveCamera,ant:Ant,rock:Rock}
const flat:Rock={x:0,z:0,vx:0,vz:0}
let cap:Target|undefined
let hold:PointerEvent|undefined,point:PointerEvent|undefined,dash:PointerEvent|undefined
let dragged=false
export function resetPointer(){
  hold=point=dash=undefined
  dragged=false
}
export function trackCap(camera:T.PerspectiveCamera,ant?:Ant,rock:Rock=flat){
  if(!ant||ant.respawn||ant.falling){
    if(cap)resetPointer()
    cap=undefined
    return
  }
  cap={camera,ant,rock}
}
function enabled(){
  return cap&&document.body.dataset.screen==='duel'
}
addEventListener('pointerdown',e=>{
  if(!enabled()||!e.isPrimary)return
  if(e.button===2)dash=e
  if(e.button!==0)return
  hold=point=e
  dragged=false
})
addEventListener('pointermove',e=>{
  if(!hold||e.pointerId!==hold.pointerId)return
  if(!enabled()||!(e.buttons&1)){resetPointer();return}
  if(Math.hypot(e.clientX-hold.clientX,e.clientY-hold.clientY)>8)dragged=true
  point=e
})
addEventListener('pointerup',e=>{
  if(!hold||e.pointerId!==hold.pointerId||e.button!==0)return
  if(enabled()&&!dragged&&e.timeStamp-hold.timeStamp<250&&
      Math.hypot(e.clientX-hold.clientX,e.clientY-hold.clientY)<=8)dash=e
  point=hold=undefined
})
addEventListener('contextmenu',e=>{if(enabled())e.preventDefault()})
addEventListener('pointercancel',resetPointer)
addEventListener('blur',resetPointer)

const ray=new T.Raycaster(),cursor=new T.Vector2(),plane=new T.Plane(),hit=new T.Vector3()
export function readPointer(){
  const e=dash??point
  if(!cap||!e)return
  if(!enabled()){resetPointer();return}
  const {camera,ant,rock}=cap
  const tap=!!dash
  dash=undefined
  cursor.set(2*e.clientX/innerWidth-1,1-2*e.clientY/innerHeight)
  ray.setFromCamera(cursor,camera)
  plane.normal.set(rock.x,1,rock.z)
  plane.constant=-surface(rock,0,0)
  if(!ray.ray.intersectPlane(plane,hit))return
  return {id:ant.id,input:stick(hit.x-ant.x,hit.z-ant.y,tap)}
}
