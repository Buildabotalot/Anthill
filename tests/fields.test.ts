import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { joinFields } from '../src/client/mapLayer.ts'

test('only compatible nearby fields merge, retaining instance colors and positions',()=>{
  const scene=new T.Scene(),shape=new T.BoxGeometry(),material=new T.MeshStandardMaterial()
  function field(x:number,color:string){
    const mesh=new T.InstancedMesh(shape,material,1)
    mesh.setMatrixAt(0,new T.Matrix4().makeTranslation(x,0,0))
    mesh.setColorAt(0,new T.Color(color))
    scene.add(mesh)
    return mesh
  }
  field(0,'red');field(2,'green')
  const far=field(30,'blue'),shadow=field(1,'white'),offset=field(0,'black')
  shadow.castShadow=true;offset.position.y=1
  joinFields(scene)
  assert.equal(scene.children.length,4)
  for(const mesh of [far,shadow,offset])assert.equal(mesh.parent,scene)
  const merged=scene.children.find(m=>m!==far&&m!==shadow&&m!==offset) as T.InstancedMesh
  assert.equal(merged.count,2)
  const at=new T.Matrix4(),tint=new T.Color()
  merged.getMatrixAt(1,at);merged.getColorAt(1,tint)
  assert.equal(at.elements[12],2)
  assert.equal(tint.getHex(),new T.Color('green').getHex())
})
