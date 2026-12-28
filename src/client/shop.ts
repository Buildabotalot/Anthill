// Only show purchases that can be made now, with a legal destination and the actual cost.
import { affordable, builds, cost, hillKind, kindIds, resourceName, targets, unlocked } from '../sim/content.ts'
import { hills, spots } from '../sim/board.ts'
import { standing } from '../sim/walk.ts'
import { active, type Action, type World } from '../sim/world.ts'

type Buy=Extract<Action,{type:'buy'}>
type Build=typeof builds[number]['id']
export const effect:Record<Build,string>={
  recruit:'1 more ant, for any 2 of a kind', wall:'a bigger head start if this spot is attacked', dig:'a shortcut into the hill next door',
  rush:'1 more attack this turn',power:'a random power-up for a later fight'
}
const resource=(k:number,n:number)=>n===1&&k===0?'leaf':resourceName(k).toLowerCase()
// Where to get one.
const source=(k:number)=>{
  const hill=Object.keys(hills).find(h=>hillKind(h)===k)
  return hill?', from the '+hills[hill].name:''
}
const order:Build[]=['wall','recruit','dig','rush','power']
export function shop(s:World){
  const {stock}=active(s)
  const offers:{id:Build;name:string;orders:Buy[]}[]=[],short:{id:Build;name:string;needs:string}[]=[]
  let missing=''
  for(const id of order){
    if(!unlocked(s,id))continue
    const b=builds.find(item=>item.id===id)!
    const orders:Buy[]=[]
    const kinds=id==='recruit'?[...kindIds].sort((a,b)=>stock[b]-stock[a]):[0]
    for(const kind of kinds){
      const starts=b.target==='self'?['']:targets(s,id,kind)
      if(!starts.length)continue
      if(!affordable(s,id,kind)){
        const price=cost(id,kind)
        const k=price.find(k=>stock[k]<price.filter(i=>i===k).length)
        if(k!==undefined){
          const n=price.filter(i=>i===k).length-stock[k],needs='needs '+n+' more '+resource(k,n)+source(k)
          missing||=b.name+' '+needs
          if(!short.some(o=>o.id===id))short.push({id,name:b.name,needs})
        }
        continue
      }
      for(const start of starts){
        const near=id==='dig'?start:''
        const ends=near?targets(s,id,kind,near):[start]
        for(const to of ends)orders.push({type:'buy',build:id,from:near,to,kind})
      }
    }
    if(orders.length)offers.push({id,name:b.name,orders})
    if(missing.startsWith(b.name+' ')&&orders.length)missing=''
  }
  return {offers,missing,short:short.filter(o=>!offers.some(p=>p.id===o.id))}
}
// In the walking view the preview marker can be behind you.
function location(s:World,id:string){
  return standing(active(s).ant)===id?'here':spotLocation(id)
}
export function spotLocation(id:string){
  const p=spots[id],hill=hills[p.hill]
  const side=(p.z<hill.z?'north':p.z>hill.z?'south':'')+(p.x<hill.x?'west':p.x>hill.x?'east':'')
  return [hill.name,side,p.level].filter(Boolean).join(' ')
}
export function explain(s:World,buy:Buy,onFoot=false){
  const {stock}=active(s),id=buy.build as Build
  const name=builds.find(b=>b.id===id)!.name
  const price=[...new Set(cost(id,buy.kind))].map(k=>{
    const n=cost(id,buy.kind).filter(item=>item===k).length
    return n+' of your '+stock[k]+' '+resource(k,stock[k])
  })
  const target=onFoot&&buy.to?' ('+[buy.from,buy.to].filter(Boolean).map(i=>location(s,i)).join(' to ')+')':''
  return name+target+' costs '+price.join(' and ')+'.'
}
