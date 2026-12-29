// How a bot colony plans its turn. Each one weighs the same board differently, so rivals play in their own way.
import { around, cap, hills, ids, spots } from './board.ts'
import { affordable, targets } from './content.ts'
import { chance, spared, wildChance } from './odds.ts'
import { random } from './random.ts'
import { available, destinations, goal, neighbors, placements, roundOf, routes, sources, connected, type Action, type World } from './world.ts'

export interface Plan { name:string; crown:number; spot:number; hill:number; ants:number; fear:number; leader:number; nerve:number; rival:number }
export const plans:readonly Plan[]=[
  {name:'Crown hunter',crown:9,spot:.4,hill:.5,ants:.5,fear:.15,leader:.5,nerve:.35,rival:.3},
  {name:'Wanderer',crown:2,spot:2.2,hill:.5,ants:.25,fear:.3,leader:1.5,nerve:.4,rival:.3},
  {name:'Hill keeper',crown:3,spot:1,hill:7,ants:.5,fear:.7,leader:1.5,nerve:.45,rival:.3},
  {name:'Giant killer',crown:3.5,spot:1,hill:2,ants:.5,fear:.5,leader:6,nerve:.35,rival:1.2},
  {name:'Raider',crown:5,spot:1.1,hill:2,ants:.4,fear:.35,leader:2,nerve:.42,rival:1.6}
]
// bullet is the colony that defends crowns better, if it's playing.
interface Board { owner:string[]; count:number[]; wall:boolean[]; near:number[][]; bullet:string }
const at:Record<string,number>=Object.fromEntries(ids.map((id,i)=>[id,i]))
const rank=ids.map(i=>spots[i].level==='crown'?2:spots[i].level==='slope'?1:0)
const groups=Object.keys(hills).map(h=>around[h].map(i=>at[i]))
const read=(s:World):Board=>({owner:ids.map(i=>s.posts[i].owner),count:ids.map(i=>s.posts[i].troops.length),
  wall:ids.map(i=>s.posts[i].wall),near:ids.map(i=>neighbors(s,i).map(n=>at[n])),
  bullet:s.players.find(p=>p.species==='bullet')?.id??'none'})
function lifePair(b:Board,count:number,from:number,to:number){
  const n=b.count[to],big=Math.max(count,n)
  if(!b.owner[to])return [Math.min(5,count),Math.min(5,n)]
  return [Math.max(1,Math.round(5*count/big)),Math.max(1,Math.round(5*n/big))+Number(from>=0&&rank[from]<rank[to])+Number(b.wall[to])+Number(rank[to]===2&&b.owner[to]===b.bullet)]
}
function worth(s:World,b:Board,me:string,w:Plan){
  let total=0
  const crowns:Record<string,number>={}
  for(let i=0;i<ids.length;i++){
    const owner=b.owner[i]
    if(owner&&rank[i]===2)crowns[owner]=(crowns[owner]??0)+1
    if(owner!==me)continue
    const value=w.spot+(rank[i]===2?w.crown:rank[i]===1?.6:0)
    let danger=0
    for(const n of b.near[i])if(b.owner[n]&&b.owner[n]!==me&&b.count[n]>1){
      const [a,d]=lifePair(b,b.count[n]-1,n,i)
      danger=Math.max(danger,chance(a,d))
    }
    total+=value-w.fear*danger*(value+b.count[i]*w.ants)+w.ants*Math.sqrt(b.count[i])*1.6
    if(!danger)total-=.12*w.ants*(b.count[i]-1)
  }
  for(const list of groups)if(list.every(i=>b.owner[i]===me))total+=w.hill
  const need=goal(s)
  for(const {id} of s.players){
    const n=crowns[id]??0
    if(id===me)total+=n>=need?30:0
    else total-=n>=need?25:n===need-1?w.leader*2:n*w.leader*.5
  }
  return total
}
// What sending ants from f to t is worth, a win and a loss weighed by the odds.
function attempt(s:World,b:Board,w:Plan,now:number,f:number,step:number,t:number,count:number){
  const me=s.active,kind=s.players[+me].species,owner=b.owner[t],size=b.count[t]
  const [a,d]=lifePair(b,count,step,t),odds=owner?chance(a,d):wildChance(a,d)
  if(f>=0&&odds<w.nerve)return -Infinity
  const kept=Math.max(1,Math.round(count*spared(a,d)),count-size)+Number(!owner&&!s.tookWild&&kind==='silver')
  const home=f<0?0:Math.floor(kind==='fire'?count*2/3:count/2)
  if(f>=0)b.count[f]-=count
  b.owner[t]=me;b.count[t]=kept
  const win=worth(s,b,me,w)+(owner?w.rival:0)
  b.owner[t]=owner;b.count[t]=owner?Math.max(1,Math.round(size*.5)):size
  if(f>=0)b.count[f]+=home
  const lose=worth(s,b,me,w)
  if(f>=0)b.count[f]+=count-home
  b.count[t]=size
  return odds*win+(1-odds)*lose-now+random(s)*.3
}
function attacks(s:World,b:Board,w:Plan){
  const now=worth(s,b,s.active,w),exile=s.players[+s.active].reserve.length
  let best:{from:string;to:string;count:number;gain:number}|null=null
  for(const from of exile?['exile']:sources(s,s.active)){
    const f=exile?-1:at[from],most=available(s,from),via=exile?null:routes(s,from)
    for(const to of destinations(s,from)){
      const t=at[to],size=b.count[t]
      for(const count of new Set(exile?[most]:[most,most>>1,size+1,size])){
        if(count<1||count>most)continue
        const gain=attempt(s,b,w,now,f,via?at[via.get(to)!]??f:f,t,count)
        if(gain>(best?.gain??-1e9))best={from,to,count,gain}
      }
    }
  }
  return best
}
// Dig when the tunnel opens a better attack than any there is now.
function dig(s:World,b:Board,w:Plan,kind:number):Action|null{
  const now=worth(s,b,s.active,w)
  let best=Math.max(0,attacks(s,b,w)?.gain??0)+.5,order:Action|null=null
  for(const from of targets(s,'dig',kind))for(const to of targets(s,'dig',kind,from)){
    const count=available(s,from)
    if(count<1||b.owner[at[to]]===s.active)continue
    const gain=attempt(s,b,w,now,at[from],at[from],at[to],count)
    if(gain>best){best=gain;order={type:'buy',build:'dig',kind,from,to}}
  }
  return order
}
// The value of adding ants somewhere: safer, and closer to a good attack.
function reinforced(s:World,b:Board,w:Plan,i:number,n:number){
  b.count[i]+=n
  let hit=0
  for(const t of b.near[i]){
    if(b.owner[t]===s.active||b.owner[t]&&roundOf(s)===1)continue
    const [a,d]=lifePair(b,b.count[i]-1,i,t)
    hit=Math.max(hit,(b.owner[t]?chance(a,d):wildChance(a,d))*(w.spot+(rank[t]===2?w.crown:0)))
  }
  const value=worth(s,b,s.active,w)+hit*.9
  b.count[i]-=n
  return value
}
function top(s:World,list:string[],value:(id:string)=>number){
  let best='',most=-Infinity
  for(const id of list){
    const v=value(id)+random(s)*.1
    if(v>most){best=id;most=v}
  }
  return best
}
export function planned(s:World,w:Plan):Action{
  const me=s.active,p=s.players[+me],b=read(s)
  if(s.phase==='harvest'){
    const g=s.grants[0],n=g.count>3?Math.ceil(g.count/2):g.count
    const to=top(s,placements(s),i=>reinforced(s,b,w,at[i],Math.min(n,cap-b.count[at[i]])))
    return {type:'place',to,count:to?Math.min(n,cap-b.count[at[to]]):0,kind:g.kind<0?p.stock.indexOf(Math.min(...p.stock)):g.kind}
  }
  if(s.phase==='build'&&s.steps<8){
    const kind=p.stock.indexOf(Math.max(...p.stock))
    if(affordable(s,'rush',kind)&&destinations(s,sources(s,me)[0]??'').length)return {type:'buy',build:'rush',kind,from:'',to:''}
    const tunnel=affordable(s,'dig',kind)&&dig(s,b,w,kind)
    if(tunnel)return tunnel
    if(affordable(s,'recruit',kind)){
      const to=top(s,targets(s,'recruit',kind),i=>reinforced(s,b,w,at[i],1))
      if(to)return {type:'buy',build:'recruit',kind,from:'',to}
    }
    if(affordable(s,'wall',kind)){
      const now=worth(s,b,me,w),gain=(i:string)=>{b.wall[at[i]]=true;const v=worth(s,b,me,w)-now;b.wall[at[i]]=false;return v}
      const to=top(s,targets(s,'wall',kind),gain)
      if(to&&gain(to)>.05)return {type:'buy',build:'wall',kind,from:'',to}
    }
    if(affordable(s,'power',kind))return {type:'buy',build:'power',kind,from:'',to:''}
  }
  if(s.phase==='build')return {type:'next'}
  if(s.phase==='march'){
    const a=attacks(s,b,w)
    return a&&(a.gain>.2||a.from==='exile')?{type:'march',from:a.from,to:a.to,count:a.count}:{type:'next'}
  }
  if(s.phase==='regroup'){
    const now=worth(s,b,me,w)
    let best=.15,move:Action={type:'pass'}
    for(const from of sources(s,me))for(const to of connected(s,from)){
      const f=at[from],t=at[to]
      for(const n of new Set([available(s,from),available(s,from)>>1])){
        const count=Math.min(n,cap-b.count[t])
        if(count<1)continue
        b.count[f]-=count;b.count[t]+=count
        const gain=worth(s,b,me,w)-now
        b.count[f]+=count;b.count[t]-=count
        if(gain>best){best=gain;move={type:'regroup',from,to,count}}
      }
    }
    return move
  }
  return {type:'pass'}
}
