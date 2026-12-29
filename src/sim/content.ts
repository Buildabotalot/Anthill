// Resource, caste, building and power-up rules shared by the map and duels.
import { around, base, cap, hills, ids, links, spots } from './board.ts'
import { HZ, pick } from './random.ts'
import type { GameId } from './games.ts'
import type { Fighter } from './mini.ts'
import type { World, Army, Action, Grant } from './world.ts'

// Resource indices are part of the wire format. Hill positions and turn order
// are independent of these indices.
const [leaves,sugar,grit,sap]=[0,1,2,3]
export const kinds=[
  {resource:'Leaves',troop:'Harvester',gear:'leaf',mass:1,perk:'Free item',bonus:{randomItem:true}},
  {resource:'Sugar',troop:'Scout',gear:'runner',mass:1,perk:'12% faster',bonus:{speed:1.12}},
  {resource:'Grit',troop:'Soldier',gear:'helmet',mass:1.1,perk:'25% stronger',bonus:{power:1.25}},
  {resource:'Sap',troop:'Engineer',gear:'bark',mass:1,perk:'Blocks first hit',bonus:{shield:1}}
] as const
export const kindIds=kinds.map((_,i)=>i)
export const validKind=(k:number)=>Number.isInteger(k)&&k>=0&&k<kinds.length
export const hillKind=(hill:string)=>kinds.findIndex(k=>k.resource.toLowerCase()===hills[hill].resource)
export const builds=[
  {id:'recruit',name:'Recruit',cost:[],target:'spot'},
  {id:'wall',name:'Wall',cost:[grit,sap],target:'spot'},
  {id:'dig',name:'Tunnel',cost:[leaves,grit],target:'route'},
  {id:'rush',name:'Rush',cost:[sap,sugar],target:'self'},
  {id:'power',name:'Power-up',cost:[leaves,sugar],target:'self'}
] as const
const maxTunnels=4, maxItems=2
export const boostTicks=8*HZ
export const powerUps:Record<string,(f:Fighter)=>void>={
  'Honeydew':f=>{f.lives++;f.honey=(f.honey??0)+1},
  'Sugar rush':f=>{f.boostSpeed=1.3},
  'Growth spurt':f=>{f.boostSize=1.3;f.boostPower=1.5},
  'Bark shield':f=>{f.shield++}
}
export const items=Object.keys(powerUps)

export function harvest(s:World,more:number):Grant[]{
  const p=s.players[+s.active], grants:Grant[]=[]
  let made=0
  for(const hill of Object.keys(hills)){
    const mine=around[hill].filter(i=>s.posts[i].owner===p.id)
    if(!mine.length)continue
    const feet=mine.filter(i=>spots[i].level==='foot').length
    const bonus=mine.length===around[hill].length?(hills[hill].home?2:3):0
    const space=mine.reduce((n,i)=>n+cap-s.posts[i].troops.length,0)
    const count=Math.min(space,mine.length-feet+bonus)
    const kind=hillKind(hill)
    made+=count
    if(kind>=0)p.stock[kind]+=feet
    // The middle hill's pick pays once, even if troops are split over several posts.
    if(count||kind<0&&feet)grants.push({hill,count,kind,resources:kind<0?feet:0})
  }
  const extra=Math.max(0,3-made)+more
  if(extra)grants.push({hill:'',count:extra,kind:hillKind(p.home),resources:0})
  return grants
}
export function raid(loser:number[],winner:number[]){
  loser.forEach((n,k)=>{
    const loot=Math.floor(n/2)
    loser[k]-=loot
    winner[k]+=loot
  })
}
export const cost=(id:string,kind:number):readonly number[]=>id==='recruit'?[kind,kind]:builds.find(b=>b.id===id)?.cost??[]
export const resourceName=(k:number)=>kinds[k].resource
export function dominant(troops:number[]){
  const votes=kinds.map((_,k)=>troops.filter(t=>t===k).length)
  return troops.find(t=>votes[t]===Math.max(...votes))??0
}
export function unlocked(s:World,id:string){
  const round=Math.ceil(s.turn/s.players.length)
  return round>=(id==='wall'||id==='recruit'?3:id==='dig'?5:4)
}
export function affordable(s:World,id:string,kind:number){
  const p=s.players[+s.active]
  const pay=cost(id,kind)
  return unlocked(s,id)&&validKind(kind)&&!!pay.length&&
    pay.every(k=>p.stock[k]>=pay.filter(n=>n===k).length)&&
    (id!=='rush'||!s.rush)&&(id!=='power'||p.items.length<maxItems)&&(id!=='dig'||s.tunnels.length<maxTunnels)
}
export function targets(s:World,id:string,kind:number,from=''):string[]{
  const held=ids.filter(i=>s.posts[i].owner===s.active)
  if(id==='wall')return held.filter(i=>!s.posts[i].wall)
  if(id==='recruit')return held.filter(i=>{
    const h=spots[i].hill
    return (!hills[h].home||hillKind(h)===kind)&&s.posts[i].troops.length<cap
  })
  if(id!=='dig'||s.tunnels.length>=maxTunnels)return []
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
  }else if(build==='rush'){s.rush=true;s.fights++;s.attacks++}
  else if(build==='power')p.items.push(pick(s,items))
  else {
    if(!targets(s,build,kind).includes(to))return false
    if(build==='wall')s.posts[to].wall=true
    else s.posts[to].troops.push(kind)
  }
  for(const k of cost(build,kind))p.stock[k]--
  return true
}
// Each column describes an actual rule the caste can use in that arena.
const perks:Record<GameId,[string,string,string]>={
  sap:['Tighter turns','Wider sap trail','Crosses sap once'],
  hot:['Faster footwork','Longer reach','Blocks a late pass'],
  pincer:['Faster footwork','Longer reach','Stops one bite'],
  scent:['Faster footwork','Longer dash','Guards tiles late'],
  sumo:['Quicker recovery','Heavier dash','Stops a shove toward the rim'],
  cookie:['Quicker lunges','Stronger grip','Bounces back from a slip'],
  tunnels:['','','Saves a point on a clash'],
  toss:['Less wind drift','',''],
  hose:['','','Saves a low jump'],
  berry:['Faster footwork','','Blocks a glancing splash'],
  crumb:['Faster footwork','Longer tackle','Protects a load'],
  drain:['Faster footwork','Stronger grip','Catches a miss or a drop'],
  hoops:['','Tips in near misses',''],
  draw:['','',''],
  twig:['','','Catches a slip while braking'],
  soccer:['Faster footwork','Stronger kicks',''],
  curl:['Less wind drift','',''],
  jump:['','Longer jump',''],
  sprint:['More time to step','','Saves a short step'],
  snail:['Longer glow bonus','',''],
  bubble:['Faster footwork','Wider reach',''],
  tug:['','Stronger pull','Saves a weak pull']
}
// What an item does in this game, for the screen before the fight.
export function itemEffect(game:GameId,item:string,points:boolean){
  if(game==='scent'&&item==='Honeydew')return 'Faster pace'
  if(game==='hot'&&item==='Honeydew')return 'Stronger start'
  const i=items.indexOf(item)
  return i?perks[game][i-1]:points?'Bigger head start':'1 more life'
}
export function useful(game:GameId,item:string){
  const i=items.indexOf(item)
  return i===0||i>0&&!!perks[game][i-1]
}
export function equip(s:World,a:Army,f:Fighter){
  const game=s.battle?.game??'sumo',kind=dominant(a.troops)
  const {gear,mass,bonus,troop}=kinds[kind]
  f.gear=gear
  const effect=perks[game][kind-1]
  if(effect){
    f.perk=troop+' – '+effect
    f.mass=mass
    if('speed' in bonus)f.speed*=bonus.speed
    if('power' in bonus)f.power*=bonus.power
    if('shield' in bonus)f.shield+=bonus.shield
  }else f.mass=1
  const held=s.players[+a.id]?.items
  const saved=held?.[a.item]
  const uses:string[]=[]
  if('randomItem' in bonus){
    f.perk='Harvester – Free item'
    // Honeydew stacks. Two identical timed boosts would overwrite each other.
    const pool=items.filter(item=>useful(game,item)&&(item!==saved||item==='Honeydew'))
    uses.push(pick(s,pool))
  }
  if(saved&&useful(game,saved))uses.push(...held.splice(a.item,1))
  for(const item of uses)powerUps[item](f)
  if(uses.length)f.item=uses.join(' + ')
}
