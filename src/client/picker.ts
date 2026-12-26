// Species and caste selection for the lobby and the standalone turntable.
import './picker.css'
import { duration, reduced } from './motion.ts'
import { Selection } from './selection.ts'
import { species, speciesKeys, type Species } from '../sim/species.ts'
import { kinds } from '../sim/content.ts'
import { show } from './arena.ts'
import { showcase } from './stage.ts'

const troops=['Champion',...kinds.map(k=>k.troop)]
const gear=['',...kinds.map(k=>k.gear)]
const line=new Selection(speciesKeys.length),castes=new Selection(troops.length)
let angle=1.05
let spinning=true,zoom=1,previous=0
function magnify(delta:number){zoom=Math.min(1.75,Math.max(.75,zoom+delta))}
let accept:((key:Species|null)=>void)|undefined
let taken:Partial<Record<Species,string>>={}
export const picking=()=>!!accept
export function pickAnt(initial:Species,busy:typeof taken,done:(key:Species|null)=>void){
  line.reset(speciesKeys.indexOf(initial))
  castes.reset(0)
  angle=1.05;taken=busy;accept=done
}
function choose(row:Selection,index:number){
  row.choose(index,performance.now()/1000,reduced()?0:duration.ant)
}
export function pickerKey(dir:string){
  if(dir==='back'){finish(null);return true}
  if(dir==='enter'){pickerCommand('pick');return true}
  if(dir==='left'||dir==='right')choose(line,line.index+(dir==='right'?1:-1))
  if(dir==='up'||dir==='down')choose(castes,castes.index+(dir==='down'?1:-1))
  return true
}
function finish(key:Species|null){
  const done=accept
  accept=undefined
  done?.(key)
}
export function pickerCommand(cmd:string){
  if(cmd==='spin')spinning=!spinning
  if(cmd==='closer')magnify(.15)
  if(cmd==='farther')magnify(-.15)
  if(cmd==='back')finish(null)
  if(cmd==='caste')pickerKey('down')
  if(cmd.startsWith('species-'))choose(line,Number(cmd.slice(8)))
  if(cmd==='pick'&&!taken[speciesKeys[line.index]])finish(speciesKeys[line.index])
}
addEventListener('pointermove',e=>{
  if(!picking())return
  if(e.buttons){spinning=false;angle+=e.movementX*.01;return}
  const cmd=e.target instanceof Element?e.target.closest('button')?.dataset.cmd:undefined
  if(cmd?.startsWith('species-'))pickerCommand(cmd)
})
function caption(text:string){
  return `<span data-outgoing aria-hidden="true"></span><span data-caption>${text}</span>`
}
export function drawPicker(time:number,guide=false){
  const key=speciesKeys[line.index],current=species[key]
  if(guide&&spinning&&previous)angle+=Math.min(.3,time-previous)*.32
  previous=time
  showcase(line.sample(time).at,angle,gear,castes.sample(time).at,time,guide,zoom)
  show('picker',`<div class="tl"><h2>${guide?'Meet the ants':'Pick your ant'}</h2><button class="big" data-cmd="back">Back</button></div>
    ${guide?'<div class="tc keys"><button data-cmd="farther">−</button><button data-cmd="spin">'+(spinning?'Pause rotation':'Rotate')+'</button><button data-cmd="closer">+</button></div>':''}
    <button class="tr big" data-cmd="caste">${caption(troops[castes.index]+' ↕')}</button>
    <section class="bc picker"><h1>${caption(current.name)}</h1>
    <div class="big">${caption(current.power)}</div>
    <div class="big dim">${caption(current.description)}</div>
    <div class="row big">${speciesKeys.map((k,i)=>`<button class="${i===line.index?'on':''} ${taken[k]?'taken':''}" data-cmd="species-${i}" ${i===line.index?'data-main':''}>${species[k].name.replace(' ant','')}${taken[k]?'<small>'+taken[k]+'</small>':''}</button>`).join('')}</div>
    <div class="keys dim"><span>← → Species</span><span>↑ ↓ Troop type</span>
    <button data-cmd="pick" ${taken[key]?'disabled':''}>${guide?'Return to title':taken[key]?'Taken':'Enter to pick'}</button></div></section>`)
}
