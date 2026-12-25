import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { champion, walk } from '../src/sim/walk.ts'
import { followAnt, heading, lookToward, resetView, turnView, view3 } from '../src/client/follow.ts'

const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
let clock=1000
performance.now=()=>clock*1000
// Hold a direction on the keys for a while, on open grass, looking up the map to begin with.
function setup(){
  const a=champion('g');Object.assign(a,{x:0,y:0,z:-60,facing:Math.PI})
  const camera=new PerspectiveCamera()
  clock+=10;resetView();lookToward(0,-1);followAnt(camera,a,clock)
  const path:[number,number][]=[]
  let fastest=0
  const hold=(x:number,y:number,seconds:number,each=()=>{})=>{
    for(let i=0;i<seconds*60;i++){
      clock+=1/60;each()
      const go=heading(x,y),yaw=view3.yaw
      walk(a,{x:go.x,y:go.y,a:false});followAnt(camera,a,clock)
      fastest=Math.max(fastest,Math.abs(wrap(view3.yaw-yaw))*60);path.push([a.x,a.z])
    }
  }
  const behind=()=>Math.abs(wrap(a.facing-Math.PI-view3.yaw))
  return {a,hold,behind,path,fastest:()=>fastest}
}
test('walking back turns you round once, in a straight line, and the view comes round behind',()=>{
  const {a,hold,behind,fastest}=setup()
  hold(0,1,1.4)
  assert.ok(behind()<.12,'the view is '+behind().toFixed(2)+' off')
  hold(0,1,1.6)
  assert.ok(Math.abs(wrap(a.facing))<.1,'still going the way it set off')
  assert.ok(a.z>-60+30&&Math.abs(a.x)<3,'straight down the map, not in circles')
  assert.ok(fastest()<3.7,'and never whips round')
  // Now forward carries on the same way, and back turns round again.
  const z=a.z
  hold(0,0,.3);hold(0,-1,.5)
  assert.ok(a.z>z+3)
  hold(0,0,.3);hold(0,1,1.5)
  assert.ok(Math.abs(wrap(a.facing-Math.PI))<.1&&behind()<.12)
})
test('a tap turns you round and the view finishes the move, then everything stands still',()=>{
  const {a,hold,behind}=setup()
  hold(0,1,.25);hold(0,0,1.6)
  assert.ok(behind()<.05)
  const {x,z}=a,yaw=view3.yaw
  hold(0,0,1)
  assert.ok(Math.hypot(a.x-x,a.z-z)<.01&&Math.abs(wrap(view3.yaw-yaw))<.001)
})
test('holding a side curves that way, and forward alone never turns the view',()=>{
  const {a,hold}=setup()
  hold(0,-1,1)
  assert.ok(Math.abs(view3.yaw)<.01)
  hold(1,-1,1)
  assert.ok(view3.yaw<-.5&&view3.yaw>-1.8,'turned '+view3.yaw.toFixed(2))
  assert.ok(a.x>2)
})
test('the mouse has the last word',()=>{
  const {a,hold}=setup()
  hold(1,0,1,()=>turnView(0.0001,0))
  assert.ok(Math.abs(view3.yaw)<.05,'the view stays where the mouse put it')
  hold(0,1,1,()=>turnView(.01,0))
  assert.ok(Math.abs(wrap(a.facing))>.3,'and steers you while you walk back')
})
