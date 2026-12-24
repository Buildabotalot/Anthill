// Scanned food, tools and plants, all CC0. public/ASSETS.md lists where each came from.
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import url from './scans.glb?url'
import { clearView } from '../kit.ts'

const file=await new GLTFLoader().loadAsync(url)
export function scan(name:string,options:T.MeshStandardMaterialParameters={}){
  const mesh=file.scene.getObjectByName(name) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const material=mesh.material.clone()
  material.setValues(options)
  return {geometry:mesh.geometry,material:clearView(material)}
}
