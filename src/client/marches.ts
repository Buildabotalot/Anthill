// Turn a destination into a legal march. The board and the keyboard share the same preview.
import {cap, spots} from '../sim/board.ts'
import {active, available, connected, destinations, forecast, neighbors, sources, type World} from '../sim/world.ts'

export interface March { from:string; to:string; min:number; max:number }
export function marches(s:World,origin=''){
  const moves=new Map<string,March>()
  if(s.phase!=='march'&&s.phase!=='regroup')return moves
  const attack=s.phase==='march'
  const starts=attack&&active(s).reserve.length?['exile']:sources(s,s.active)
  for(const from of starts){
    if(origin&&from!==origin)continue
    const nearby=neighbors(s,from)
    for(const to of attack?destinations(s,from):connected(s,from)){
      const post=s.posts[to],n=post.troops.length
      const max=Math.min(available(s,from),attack?cap:cap-n)
      const min=from==='exile'?max:1
      if(!max||min>max)continue
      // Prefer a neighbor. A longer friendly route can reach a spot when the front is too weak.
      const old=moves.get(to)
      if(old){
        const nextDoor=nearby.includes(to)
        if(nextDoor!==neighbors(s,old.from).includes(to)){
          if(!nextDoor)continue
        }else if(available(s,old.from)>=available(s,from))continue
      }
      moves.set(to,{from,to,min,max})
    }
  }
  return moves
}
const some=(n:number)=>n+(n===1?' ant':' ants')
export const dots=(n:number)=>'<span class="lives">'+'<i></i>'.repeat(n)+'</span>'
// What an attack is worth before you send it: lives on each side, and what a win and a loss cost.
export function expected(s:World,{from,to}:March,count:number){
  const {attack,defend,fall,cost}=forecast(s,from,to,count)
  return {attack,defend,say:attack===defend?'Even fight':attack>defend?'You’re ahead':'You’re behind',
    win:'The spot is yours'+(cost?', '+some(cost)+' lost at most':', no ants lost'),
    lose:some(fall)+' lost'+(count>fall?', the other'+(count-fall===1?' comes':' '+(count-fall)+' come')+' home':'')}
}
// The most ants one rival could send at a spot right now, marching through any spots it already holds. Below 0, none can reach it.
export function danger(s:World,to:string){
  let most={count:-1,id:''}
  for(const {id} of s.players){
    if(id===s.posts[to].owner)continue
    const reach=new Set([to])
    for(const i of reach)for(const n of neighbors(s,i))if(s.posts[n].owner===id)reach.add(n)
    reach.delete(to)
    for(const i of reach)if(s.posts[i].troops.length-1>most.count)most={count:s.posts[i].troops.length-1,id}
  }
  return most
}
export function rankTarget(s:World,moves:Map<string,March>){
  let best='',score=-Infinity
  for(const {to,from,max} of moves.values()){
    const p=s.posts[to],wild=!p.owner
    const crown=spots[to].level==='crown'
    const odds=s.phase==='march'&&crown?forecast(s,from,to,max):null
    // An even or better crown fight advances the win condition directly.
    const priority=odds&&odds.attack>=odds.defend?2*cap:0
    const value=s.phase==='march'?
      priority+(wild?6:0)+(crown?6:0)+max-p.troops.length:
      neighbors(s,to).filter(i=>s.posts[i].owner!==s.active).length*2-p.troops.length+available(s,from)*.25
    if(value>score){score=value;best=to}
  }
  return best
}
