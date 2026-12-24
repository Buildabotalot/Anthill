// Species and caste selection for the lobby and the standalone turntable.
import { progress } from './motion.ts'
import { species, speciesKeys, type Species } from '../sim/species.ts'
import { kinds } from '../sim/content.ts'
import { show } from './arena.ts'
import { showcase } from './stage.ts'

const troops=['Champion',...kinds.map(k=>k.troop)]
const gear=['',...kinds.map(k=>k.gear)]
// Keep a continuous position so an arrow reversal starts at the current pose.
let position=0,start=0,target=0,began=-1,oldCaste=0,swap=-1
let selected=0,caste=0,angle=1.05
let spinning=true,zoom=1,previous=0
function magnify(delta:number){zoom=Math.min(1.75,Math.max(.75,zoom+delta))}
let accept:((key:Species|null)=>void)|undefined
let taken:Partial<Record<Species,string>>={}
export const picking=()=>!!accept
export function pickAnt(initial:Species,busy:typeof taken,done:(key:Species|null)=>void){
  selected=speciesKeys.indexOf(initial)
  position=start=target=selected
  began=swap=-1;oldCaste=0
  caste=0;angle=1.05;taken=busy;accept=done
}
function choose(next:number){
  const n=speciesKeys.length
  let distance=next-selected
  if(Math.abs(distance)>n/2)distance-=n*Math.sign(distance)
  if(!distance)return
  selected=(next+n)%n
  start=position;target+=distance
  began=performance.now()/1000
}
export function pickerKey(dir:string){
  if(dir==='back'){finish(null);return true}
  if(dir==='enter'){pickerCommand('pick');return true}
  if(dir==='left'||dir==='right')choose(selected+(dir==='right'?1:-1))
  if(dir==='up'||dir==='down'){
    oldCaste=caste;swap=performance.now()/1000
    caste=(caste+(dir==='down'?1:-1)+troops.length)%troops.length
  }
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
  if(cmd.startsWith('species-'))choose(Number(cmd.slice(8)))
  if(cmd==='pick'&&!taken[speciesKeys[selected]])finish(speciesKeys[selected])
}
addEventListener('pointermove',e=>{if(picking()&&e.buttons){spinning=false;angle+=e.movementX*.01}})
export function drawPicker(time:number,guide=false){
  const key=speciesKeys[selected],current=species[key]
  if(guide&&spinning&&previous)angle+=Math.min(.3,time-previous)*.32
  previous=time
  const t=progress(time-began,'ant'),u=progress(time-swap,'ant')
  position=start+(target-start)*t
  showcase(position,angle,gear[caste],time,guide,zoom,gear[oldCaste],u)
  show('picker',`<div class="tl"><h2>${guide?'Meet the ants':'Pick your ant'}</h2><button class="big" data-cmd="back">Back</button></div>
    ${guide?'<div class="tc keys"><button data-cmd="farther">−</button><button data-cmd="spin">'+(spinning?'Pause rotation':'Rotate')+'</button><button data-cmd="closer">+</button></div>':''}
    <button class="tr big" data-cmd="caste">${troops[caste]} ↕</button>
    <section class="bc picker"><h1>${current.name}</h1>
    <div class="big dim">${current.description}</div>
    <div class="row big">${speciesKeys.map((k,i)=>`<button class="${i===selected?'on':''} ${taken[k]?'taken':''}" data-cmd="species-${i}">${species[k].name.replace(' ant','')}${taken[k]?'<small>'+taken[k]+'</small>':''}</button>`).join('')}</div>
    <div class="keys dim"><span>← → Species</span><span>↑ ↓ Troop type</span>
    <button data-main data-cmd="pick" ${taken[key]?'disabled':''}>${guide?'Return to title':taken[key]?'Taken':'Enter to pick'}</button></div></section>`)
}
