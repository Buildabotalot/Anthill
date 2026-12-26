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
      const min=from==='exile'?max:attack&&!post.owner&&!s.people.includes(s.active)?n+1:1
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
export function expected(s:World,move:March,count:number){
  const {from,to}=move
  if(s.phase==='regroup')return ['Move '+count+' here','']
  const {loss,attack,defend,fall,cost}=forecast(s,from,to,count)
  if(loss!==undefined)return ['Easy win','Send '+count+', lose '+(loss||'none')]
  return ['Mini game, you’re '+(attack===defend?'even':attack!>defend!?'ahead':'behind'),
    attack+(attack===1?' life to ':' lives to ')+defend+'. Win and '+(cost?cost+' at most fall':'none fall')+', lose and '+fall+(fall===1?' falls':' fall')+'.']
}
export function rankTarget(s:World,moves:Map<string,March>){
  let best='',score=-Infinity
  for(const {to,from,max} of moves.values()){
    const p=s.posts[to],wild=!p.owner
    const value=s.phase==='march'?
      (wild?6:0)+(spots[to].level==='crown'?6:0)+max-p.troops.length:
      neighbors(s,to).filter(i=>s.posts[i].owner!==s.active).length*2-p.troops.length+available(s,from)*.25
    if(value>score){score=value;best=to}
  }
  return best
}
