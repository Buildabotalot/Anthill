import test from 'node:test'
import assert from 'node:assert/strict'
import { clearPress, leaning, pressGrass, type Foot } from '../src/client/press.ts'

const foot=(x:number,z:number,vx=0,up=0):Foot=>({id:'0',x,y:up,z,vx,vz:0,heading:Math.PI/2,size:.2,up})
const wait=(seconds:number,feet:Foot[],x=0,seen=(_:number)=>{})=>{
  let busy=false
  for(let i=0;i<seconds*60;i++){busy=pressGrass(feet,x,0,1/60+1e-6);seen(i)}
  return busy
}
test('grass leans away from an ant on both sides and lies further over the closer it is',()=>{
  clearPress();wait(1,[foot(0,0)])
  assert.ok(leaning(.2,0)[0]>.3&&leaning(-.2,0)[0]< -.3&&leaning(0,.2)[1]>.3)
  assert.ok(leaning(.1,0)[0]>leaning(.3,0)[0]&&leaning(.6,0)[0]===0)
})
test('it swings back past upright once, a little, and is still within 2 seconds',()=>{
  clearPress();wait(.5,[foot(0,0)])
  const from=leaning(.2,0)[0];let least=0
  assert.equal(wait(2,[],0,()=>least=Math.min(least,leaning(.2,0)[0])),false)
  assert.ok(least< -.15*from&&least> -.5*from,`${least/from}`)
  assert.deepEqual(leaning(.2,0),[0,0])
})
test('nothing moves when nobody is near, an ant is in the air, or the view goes elsewhere',()=>{
  clearPress();assert.equal(wait(1,[]),false)
  assert.equal(wait(1,[foot(0,0,0,.6)]),false)
  assert.equal(wait(1,[foot(20,0)]),false)
  wait(.2,[foot(0,0)]);assert.equal(wait(.1,[],30),false)
})
