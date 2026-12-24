import './style.css'
import { onNavigate } from './input.ts'
import { kinds } from '../sim/content.ts'
import * as T from 'three'
import { ant } from './ant.ts'
import { Batch, sceneBase } from './art.ts'
import { camera, renderer, show, ui } from './arena.ts'
const {scene}=sceneBase()
const b=new Batch(scene)
scene.background=new T.Color('#31271f')
const rim=new T.DirectionalLight(0xffd097,3.7)
rim.position.set(2,4,-4);scene.add(rim)
const stand=new T.Mesh(new T.CylinderGeometry(2.6,2.9,.4,80),new T.MeshStandardMaterial({color:0x996843}))
stand.position.y=-.21;stand.receiveShadow=true;scene.add(stand)
let id=0,kind=0,angle=1,spin=true
const names=['Fire ant','Steel blue ant','Honey ant','Carpenter ant']
const castes=['Champion',...kinds.map(k=>k.troop)]
const gear=['',...kinds.map(k=>k.gear)]
function controls(){
  show('guide',`<div class="hint" style="top:18px;bottom:auto"><a href="/">← Ant Hill</a> &nbsp; ${names.map((n,i)=>`<button data-cmd="ant-${i}" data-id="${i}">${n}</button>`).join(' ')}</div>
    <section class="hint" style="text-align:center"><h2>${names[id]} ${castes[kind]}</h2>${castes.map((n,i)=>`<button class="${i===kind?'primary':''}" data-cmd="kind-${i}" data-kind="${i}">${n}</button>`).join(' ')} <button data-cmd="spin" data-spin>${spin?'Pause':'Spin'}</button></section>`)
}
ui.onclick=e=>{
  const d=(e.target as HTMLElement).closest('button')?.dataset
  if(!d)return
  if(d.id)id=+d.id
  if(d.kind)kind=+d.kind
  if(d.spin!==undefined)spin=!spin
  controls()
}
addEventListener('pointermove',e=>{if(e.buttons)angle+=e.movementX*.012})
controls()
const nav=onNavigate(()=>true,(dir)=>{
  if(dir==='back')location.assign('/')
  return false
})
renderer.setAnimationLoop(t=>{
  nav(t)
  b.clear()
  if(spin)angle+=.006
  ant(b,String(id),0,0,0,angle,kind?1.35:1,0,gear[kind],!kind,t/1000)
  b.flush()
  camera.position.set(0,2.6,6.5);camera.lookAt(0,.6,0)
  renderer.render(scene,camera)
})
