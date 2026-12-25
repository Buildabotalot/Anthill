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
  hold(0,1,2.2)
  assert.ok(behind()<.12,'the view is '+behind().toFixed(2)+' off')
  hold(0,1,1)
  assert.ok(Math.abs(wrap(a.facing))<.1,'still going the way it set off')
  assert.ok(a.z>-60+30&&Math.abs(a.x)<3,'straight down the map, not in circles')
  assert.ok(fastest()<2.45,'and never whips round')
  // Now forward carries on the same way, and back turns round again.
  const z=a.z
  hold(0,0,.6);hold(0,-1,.5)
  assert.ok(a.z>z+3)
  hold(0,0,.3);hold(0,1,2.4)
  assert.ok(Math.abs(wrap(a.facing-Math.PI))<.1&&behind()<.12)
})
test('tapping back does not spin you round and round',()=>{
  const {a,hold,behind}=setup()
  for(let i=0;i<8;i++){hold(0,1,.2);hold(0,0,.15)}
  assert.ok(Math.abs(wrap(a.facing))<.1,'one turn for all the taps')
  hold(0,1,1.4);hold(0,0,.3)
  assert.ok(Math.abs(wrap(a.facing))<.1&&behind()<.2,'and the view catches up as you walk')
  const {x,z}=a
  hold(0,0,1)
  const yaw=view3.yaw
  hold(0,0,1)
  assert.ok(Math.hypot(a.x-x,a.z-z)<1.5&&view3.yaw===yaw,'then everything stands still')
})
test('a side turns the ant that way, in a straight line, and the view comes round behind',()=>{
  for(const side of [1,-1]){
    const {a,hold,behind,path,fastest}=setup()
    hold(side,0,1.6)
    assert.ok(behind()<.12,'the view is '+behind().toFixed(2)+' off')
    const {x,z}=a,yaw=view3.yaw
    hold(side,0,2)
    assert.ok(Math.abs(wrap(view3.yaw-yaw))<.12&&Math.abs(a.z-z)<1&&(a.x-x)*side>20,'then straight on, not in circles')
    assert.ok(fastest()<2.05&&path.length)
    // Switching sides turns by what you see.
    hold(-side,0,1.8)
    assert.ok(Math.abs(wrap(a.facing-Math.PI-yaw-side*Math.PI/2))<.15&&behind()<.12)
  }
})
test('letting go partway stops the ant and the view',()=>{
  const {a,hold}=setup()
  hold(1,0,.5)
  const go=view3.yaw
  hold(0,0,.25)
  const {x,z}=a,yaw=view3.yaw
  assert.ok(yaw<-.5&&go-yaw<.2,'and quickly, not '+(go-yaw).toFixed(2)+' later')
  hold(0,0,2)
  assert.ok(Math.hypot(a.x-x,a.z-z)<.05&&view3.yaw===yaw)
})
test('the mouse a moment ago does not keep the view from coming round, and forward alone never turns it',()=>{
  const {hold,behind}=setup()
  hold(0,-1,1)
  assert.ok(Math.abs(view3.yaw)<.01)
  hold(0,-1,.3,()=>turnView(.02,0));hold(1,0,2.2)
  assert.ok(behind()<.12,'the view is '+behind().toFixed(2)+' off')
  const yaw=view3.yaw
  // A hand resting on the mouse moves it a pixel or two now and then.
  let n=0
  hold(0,0,.6);hold(1,0,1.8,()=>{if(n++%6===0)turnView(n%12?.0026:-.0026,0)})
  assert.ok(behind()<.12&&wrap(view3.yaw-yaw)<-1.4)
})
test('forward and to one side bends the view gently',()=>{
  const {hold,fastest}=setup()
  hold(1,-1,1)
  assert.ok(view3.yaw<-.15&&view3.yaw>-.65&&fastest()<.65,'turned '+view3.yaw.toFixed(2))
})
test('after you look round with the mouse, nothing pulls the view back',()=>{
  const {a,hold}=setup()
  hold(0,-1,.5);hold(0,0,.3)
  let n=0
  hold(0,0,.3,()=>{n++;turnView(.05,0)})
  const yaw=view3.yaw,want=-.05*n
  hold(0,0,5)
  assert.ok(Math.abs(wrap(view3.yaw-want))<.02&&Math.abs(wrap(view3.yaw-yaw))<.1,'stays where the mouse put it')
  hold(1,0,1,()=>turnView(.003,0))
  assert.ok(Math.abs(wrap(view3.yaw-want+.18))<.05,'and walking sideways leaves it to the mouse')
  hold(0,1,.6);hold(0,1,.6,()=>turnView(.01,0));hold(0,1,3)
  assert.ok(Math.abs(wrap(a.facing-Math.PI-view3.yaw))<.1,'walking back still ends up behind you')
})
