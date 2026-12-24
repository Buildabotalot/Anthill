import test from 'node:test'
import assert from 'node:assert/strict'
import { Euler, Group, Matrix4, Quaternion } from 'three'
import { ant, type AntRotation } from '../src/client/ant.ts'

function pose(rotation:number|AntRotation,roll=0,pitch=0,floor?:(x:number,z:number)=>number){
  const batch:Parameters<typeof ant>[0]={group:new Group(),bins:new Map(),transform:new Matrix4().makeRotationX(.3)}
  ant(batch,'fire',2,0,-1,rotation,.5,1,'',false,2,roll,pitch,floor)
  return [...batch.bins.values()].flatMap(({mesh,n})=>Array.from(mesh.instanceMatrix.array.slice(0,16*n)))
}

test('a full rotation moves the whole ant like the matching yaw, pitch and roll',()=>{
  const q=new Quaternion().setFromEuler(new Euler(.6,.8,1.2,'YXZ'))
  const rotation=Object.freeze({x:q.x*2,y:q.y*2,z:q.z*2,w:q.w*2})
  const parts=pose(rotation)
  assert.ok(parts.length>=16*18 && parts.every(Number.isFinite))
  assert.deepEqual(parts,pose(.8,1.2,.6))
  assert.deepEqual(pose(new Quaternion().setFromEuler(new Euler(0,.8,0))),pose(.8))
})

test('an inverted ant releases its feet even when it flipped end over end',()=>{
  const inverted=new Quaternion(1,0,0,0)
  assert.deepEqual(pose(inverted,0,0,()=>0),pose(inverted,0,0,()=>4))
})
