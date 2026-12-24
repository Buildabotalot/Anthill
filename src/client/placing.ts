// New ants stay with the player until the next step. Only then are they sent, so every one can be taken back.
import { cap } from '../sim/board.ts'
import { active, placements, type Action, type World } from '../sim/world.ts'

// The grant an ant came from, and the spot it's standing on once it's down.
export interface Recruit { grant:number; to:string }
// kinds is each grant's troop type. A hill that makes anything starts on what you have least of.
export interface Plan { kinds:number[]; ants:Recruit[]; down:Recruit[] }
export function draft(s:World):Plan{
  const {stock}=active(s),scarce=stock.indexOf(Math.min(...stock))
  return {kinds:s.grants.map(g=>g.kind<0?scarce:g.kind),down:[],
    ants:s.grants.flatMap((g,grant)=>Array.from({length:g.count},()=>({grant,to:''})))}
}
export const waiting=(plan:Plan)=>plan.ants.filter(a=>!a.to)
// Where one ant can go: the hill that made it, if it has one, wherever there's room.
export function room(s:World,plan:Plan,ant:Recruit){
  return placements({...s,grants:[s.grants[ant.grant]]})
    .filter(i=>s.posts[i].troops.length+plan.ants.filter(a=>a!==ant&&a.to===i).length<cap)
}
export const open=(s:World,plan:Plan)=>[...new Set(waiting(plan).flatMap(a=>room(s,plan,a)))]
export function put(s:World,plan:Plan,to:string,ant=waiting(plan).find(a=>room(s,plan,a).includes(to))){
  if(!ant||!room(s,plan,ant).includes(to))return null
  lift(plan,ant)
  ant.to=to
  plan.down.push(ant)
  return ant
}
export function lift(plan:Plan,ant:Recruit|undefined=plan.down.at(-1)){
  if(ant)ant.to=''
  plan.down=plan.down.filter(a=>a!==ant)
  return ant
}
// The board as it will be once these ants are sent.
export function planned(s:World,plan:Plan):World{
  const posts={...s.posts}
  for(const a of plan.down)posts[a.to]={...posts[a.to],troops:[...posts[a.to].troops,plan.kinds[a.grant]]}
  return {...s,posts,grants:s.grants.map((g,i)=>({...g,kind:plan.kinds[i],count:waiting(plan).filter(a=>a.grant===i).length})).filter(g=>g.count)}
}
// The rules take grants in order, one spot at a time.
export function orders(s:World,plan:Plan):Action[]{
  const list=s.grants.flatMap((g,i):Action[]=>{
    const mine=plan.down.filter(a=>a.grant===i),kind=plan.kinds[i]
    if(!g.count)return [{type:'place',to:'',count:0,kind}]
    return [...new Set(mine.map(a=>a.to))].map(to=>({type:'place',to,count:mine.filter(a=>a.to===to).length,kind}))
  })
  return waiting(plan).length?[...list,{type:'autoPlace'}]:list
}
