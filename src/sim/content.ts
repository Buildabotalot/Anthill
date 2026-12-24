import { base, cap, corners, hills, ids, links, spots } from './board.ts'
import { pick } from './random.ts'
import type { Fighter } from './mini.ts'
import type { World, Army, Action } from './world.ts'

export const kinds=[
  {resource:'Leaves',troop:'Harvester',gear:'leaf',perk:'Free item'},
  {resource:'Sugar',troop:'Scout',gear:'runner',perk:'12% faster'},
  {resource:'Grit',troop:'Soldier',gear:'helmet',perk:'25% stronger'},
  {resource:'Sap',troop:'Engineer',gear:'bark',perk:'Blocks first hit'}
] as const
export const builds=[
  {id:'recruit',name:'Recruit',cost:[],target:'spot'},
  {id:'wall',name:'Wall',cost:[2,3],target:'spot'},
  {id:'dig',name:'Dig',cost:[0,2],target:'route'},
  {id:'rush',name:'Rush',cost:[3,1],target:'self'},
  {id:'power',name:'Power-up',cost:[0,1],target:'self'}
] as const
export const items=['Honeydew','Sugar rush','Growth spurt','Bark shield']
export const cost=(id:string,kind:number):readonly number[]=>id==='recruit'?[kind,kind]:builds.find(b=>b.id===id)?.cost??[]
export const resourceName=(k:number)=>kinds[k].resource
export function dominant(troops:number[]){
  const votes=kinds.map((_,k)=>troops.filter(t=>t===k).length)
  return troops.find(t=>votes[t]===Math.max(...votes))??0
}
export function affordable(s:World,id:string,kind:number){
  const p=s.players[+s.active]
  const pay=cost(id,kind)
  return Number.isInteger(kind)&&kind>=0&&kind<kinds.length&&!!pay.length&&
    pay.every(k=>p.stock[k]>=pay.filter(n=>n===k).length)&&
    (id!=='rush'||!s.rush)&&(id!=='power'||p.items.length<2)&&(id!=='dig'||s.tunnels.length<4)
}
export function targets(s:World,id:string,kind:number,from=''):string[]{
  const held=ids.filter(i=>s.posts[i].owner===s.active)
  if(id==='wall')return held.filter(i=>!s.posts[i].wall)
  if(id==='recruit')return held.filter(i=>{
    const h=spots[i].hill
    return (!hills[h].home||corners.indexOf(h)===kind)&&s.posts[i].troops.length<cap
  })
  if(id!=='dig'||s.tunnels.length>=4)return []
  if(!from)return held.filter(i=>spots[i].level==='foot'&&targets(s,'dig',kind,i).length)
  if(!held.includes(from)||spots[from].level!=='foot')return []
  const h=spots[from].hill
  return ids.filter(i=>{
    const j=spots[i].hill
    return j!==h&&spots[i].level==='slope'&&!base[from].includes(i)
      &&links.some(([a,b])=>(spots[a].hill===h&&spots[b].hill===j)||(spots[b].hill===h&&spots[a].hill===j))
      &&!s.tunnels.some(t=>t.includes(from)&&t.includes(i))
  })
}
export function buy(s:World,a:Extract<Action,{type:'buy'}>){
  const {build,from,to,kind}=a
  if(!affordable(s,build,kind))return false
  const p=s.players[+s.active]
  if(build==='dig'){
    if(!from||!targets(s,build,kind,from).includes(to))return false
    s.tunnels.push([from,to])
  }else if(build==='rush'){s.rush=true;s.fights++}
  else if(build==='power')p.items.push(pick(s,items))
  else {
    if(!targets(s,build,kind).includes(to))return false
    if(build==='wall')s.posts[to].wall=true
    else s.posts[to].troops.push(kind)
  }
  for(const k of cost(build,kind))p.stock[k]--
  return true
}
export function equip(s:World,a:Army,f:Fighter){
  const k=dominant(a.troops)
  f.gear=kinds[k].gear
  if(k===1)f.speed*=1.12
  if(k===2)f.power*=1.25
  if(k===3)f.shield++
  const uses:string[]=k===0?[pick(s,items)]:[]
  if(a.item>=0)uses.push(...s.players[+a.id].items.splice(a.item,1))
  for(const item of uses){
    if(item===items[0])f.lives++
    if(item===items[1])f.boostSpeed=1.3
    if(item===items[2]){f.boostSize=1.3;f.boostPower=1.5}
    if(item===items[3])f.shield++
  }
  if(uses.length)f.item=uses.join(' + ')
}
