import * as T from 'three'
import { mapLayer } from '../src/client/mapLayer.ts'
export function check(){
  const renderer=new T.WebGLRenderer({antialias:true})
  renderer.setSize(32,32)
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.05,10)
  camera.position.z=3
  const square=(color:string)=>new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({color}))
  const ground=square('#ff0000'),actor=square('#00ff00')
  let draws=0
  ground.onBeforeRender=()=>{draws++}
  scene.add(ground)
  const draw=mapLayer(scene,new T.DirectionalLight(),renderer)
  actor.renderOrder=2;scene.add(actor)
  const gl=renderer.getContext()
  function frame(key:string,z:number){
    actor.position.z=z
    draw(camera,key)
    const pixel=new Uint8Array(4)
    gl.readPixels(gl.drawingBufferWidth/2,16,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return [draws,...pixel.slice(0,3)]
  }
  const frames=[frame('a',-1),frame('a',-1),frame('a',1),frame('b',1)]
  renderer.setSize(48,32)
  frames.push(frame('b',-1),frame('b',-1),frame('',-1))
  renderer.dispose()
  return frames
}
