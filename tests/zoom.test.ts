// The bird's-eye camera: it stays where you point, out of the ground and out of everything solid.
import test from 'node:test'
import assert from 'node:assert/strict'
import { hills, ids, spots } from '../src/sim/board.ts'
import { drop, height, seen, sight, top, under } from '../src/client/grip.ts'
import { attend, away, bird, birdsEye, edges, far, flyHome, flyToSpot, framed, grow, isHome, resetZoom, tucked, zoomAt } from '../src/client/zoom.ts'

let now=1
const camera={aspect:1.6,position:{x:0,y:0,z:0,set(x:number,y:number,z:number){Object.assign(this,{x,y,z})}},rotation:{x:0,set(x:number){this.x=x}}}
const frames=(n:number,each=()=>{})=>{for(let i=0;i<n;i++){now+=1/60;birdsEye(camera as never,now);sight.wide=sight.reach;each()}}
const start=()=>{resetZoom();frames(2)}
function scroll(by:number,sx:number,sy:number,each=()=>{}){
  for(let i=0;i<30;i++){zoomAt(by/30,sx,sy);frames(1,each)}
  frames(40,each)
}
const dry=()=>{
  const {x,y,z}=camera.position
  assert.ok(y>height(x,z)+.01,'above the ground')
  assert.ok(y>top(x,z,.001),'outside solid things')
}

test('a new game starts with the whole yard in view',()=>{
  start()
  assert.ok(isHome());assert.ok(Math.abs(far()-1)<.01);assert.equal(away(),1)
  for(const id of ids)assert.ok(framed(id),id)
  assert.deepEqual(edges(ids),[])
})
test('what you point at stays under the pointer all the way in and back out',()=>{
  for(const id of ['g2','c3','p1','w6','b2','s4']){
    start()
    const v=seen(spots[id]),p=under(v.x,v.y)
    let off=0
    scroll(5,v.x,v.y,()=>{const s=seen(p);off=Math.max(off,Math.hypot((s.x-v.x)*720,(s.y-v.y)*450))})
    assert.ok(bird.distance<1.2,id+' gets close: '+bird.distance)
    assert.ok(off<20,id+' drifts '+off.toFixed(1)+' px')
    scroll(-6,v.x,v.y)
    assert.ok(isHome());assert.ok(Math.hypot(bird.x,bird.z)<.01,'ends where it started')
  }
})
test('the lens never goes into the ground or anything solid, and never turns',()=>{
  for(let sx=-1;sx<=1;sx+=.25)for(let sy=-1;sy<=1;sy+=.4){
    start();scroll(6,sx,sy,dry)
    assert.ok(Math.abs(bird.x)<=28.4&&Math.abs(bird.z)<=21.4)
    assert.equal(camera.position.x,bird.x)
  }
})
test('only you move it: it stops when you stop',()=>{
  start();scroll(3,.3,.2);frames(30)
  const pose=()=>[camera.position.x,camera.position.y,camera.position.z,camera.rotation.x].map(v=>v.toFixed(4)).join(),was=pose()
  frames(120)
  assert.equal(pose(),was)
  assert.equal(sight.moving,false)
})
test('flying in goes to the spot and never backs away first',()=>{
  start();flyToSpot('g1',2.6,false)
  let last=Infinity
  frames(120,()=>{assert.ok(bird.distance<=last+1e-6);last=bird.distance;dry()})
  assert.ok(framed('g1'));assert.ok(Math.abs(bird.distance-2.6)<.05)
  const away=edges(ids).map(e=>spots[e.id].hill)
  assert.ok(away.length>1&&away.every(h=>h in hills))
  flyHome(false);frames(120);assert.ok(isHome())
})
test('ants shrink to their true size on the way in',()=>{
  start();const big=grow(.6,3)
  assert.ok(Math.abs(big-5)<.1)
  let last=big
  scroll(4,0,0,()=>{const g=grow(.6,3);assert.ok(g<=last+1e-9);last=g})
  assert.equal(last,1);assert.equal(away(),0)
})
test('the words make room up close until you zoom out or take your turn',()=>{
  start();assert.ok(!tucked());scroll(4,0,0);assert.ok(tucked())
  attend();assert.ok(!tucked());scroll(.2,0,0);assert.ok(tucked());scroll(-.1,0,0);assert.ok(!tucked())
  drop()
})
