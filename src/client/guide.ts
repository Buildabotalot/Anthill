// Controls and render loop for the standalone ant turntable.
import './style.css'
import { renderer, ui } from './arena.ts'
import { onNavigate } from './input.ts'
import { drawPicker, pickAnt, pickerCommand, pickerKey } from './picker.ts'

pickAnt('fire',{},()=>location.assign('/'))
const nav=onNavigate(()=>true,pickerKey)
ui.onclick=e=>{
  const cmd=(e.target as HTMLElement).closest('button')?.dataset.cmd
  if(cmd)pickerCommand(cmd)
}
addEventListener('wheel',e=>pickerCommand(e.deltaY>0?'farther':'closer'))
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(e.code==='Space')pickerCommand('spin')
  if(e.code==='Equal')pickerCommand('closer')
  if(e.code==='Minus')pickerCommand('farther')
})
renderer.setAnimationLoop(time=>{
  nav(time)
  drawPicker(time/1000,true)
})
