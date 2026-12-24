import { buy, equip } from './content.ts'
import { champion, crumb, standing, walk, type Champion, type WalkInput } from './walk.ts'
import { HZ, pick, random } from './random.ts'
import { games, type GameId } from './games.ts'
import { stepDuel, type Arena, type Fighter, type Input } from './mini.ts'
import { around, base, cap, corners, crossings, feet, fullRounds, hills, ids, quickRounds, spots } from './board.ts'

export interface Post { owner:string; troops:number[]; wall:boolean }
export interface Player { id:string; home:string; stock:number[]; items:string[]; reserve:number[]; ant:Champion }
export interface Army { id:string; from:string; approach?:string; troops:number[]; item:number }
interface Battle { to:string; armies:Army[]; game:GameId|null; arena:Arena|null }
interface Grant { hill:string; count:number; kind:number; resources:number }
export interface World {
  seed:number; players:Player[]; posts:Record<string,Post>; tunnels:string[][]
  rounds:number; order:string[]; turn:number; active:string; remaining:number; phase:Phase; timer:number
  grants:Grant[]; fights:number; rush:boolean; battle:Battle|null; previous:GameId|null
  winner:string; last:{to:string; id:string; kept:number; mode:string} | null
  revision:number; botDelay:number; steps:number; crumbs:ReturnType<typeof crumb>[]
}
export type Phase = 'harvest'|'build'|'march'|'regroup'|'pile'|'dive'|'brief'|'duel'|'result'|'finished'
export type Action =
  | { type:'place'; to:string; count:number; kind:number }
  | { type:'buy'; build:string; from:string; to:string; kind:number }
  | { type:'march'|'regroup'|'join'; from:string; to:string; count:number }
  | { type:'trade'; kind:number }
  | { type:'item'; index:number }
  | { type:'next'|'pass' }
export const own=(s:World,id:string)=>ids.filter(i=>s.posts[i].owner===id)
export const active=(s:World)=>s.players[+s.active]
export function score(s:World,id:string){
  const held=own(s,id)
  const n=held.filter(i=>spots[i].level==='crown').length
  return { spots:held.length,crowns:n,points:held.length+3*n,
    troops:held.reduce((sum,i)=>sum+s.posts[i].troops.length,0) }
}
export const goal=(s:World)=>s.players.length===2?4:3
export function standings(s:World){
  return s.players.map(p=>({...score(s,p.id),id:p.id})).sort((a,b)=>b.points-a.points||b.troops-a.troops)
}
export function neighbors(s:World,id:string){
  if(id==='exile')return feet
  let next=base[id]
  if(s.players.length===3){
    const closed=crossings.find(pair=>pair.includes(id))
    if(closed)next=next.filter(n=>!closed.includes(n))
  }
  return next.concat(s.tunnels.flatMap(([a,b])=>a===id?[b]:b===id?[a]:[]))
}
// Breadth-first search visits the entire friendly component, stopping at
// its first hostile or wild spots. Each entry records the final approach.
function routes(s:World,from:string){
  const previous=new Map([[from,'']])
  for(const id of previous.keys()){
    if(id!==from&&s.posts[id].owner!==s.active)continue
    for(const n of neighbors(s,id))if(!previous.has(n))previous.set(n,id)
  }
  previous.delete(from)
  return previous
}
export function connected(s:World,from:string){
  return [...routes(s,from).keys()].filter(n=>s.posts[n].owner===s.active)
}
export function destinations(s:World,from:string){
  if(from==='exile')return feet
  return [...routes(s,from).keys()].filter(n=>s.posts[n].owner!==s.active)
}
export function newWorld(seed:number,count=4,rounds=fullRounds,origin?:number):World{
  if(!Number.isInteger(count)||count<2||count>4||![quickRounds,fullRounds].includes(rounds))throw new Error('Invalid setup')
  // Rotate the board, keeping two-player starts diagonally opposite.
  const draw={seed}
  const offset=origin??Math.floor(random(draw)*4)
  // A specified origin fixes both the map and order for rules fixtures.
  const order=Array.from({length:count},(_,i)=>String(i))
  if(origin===undefined)for(let i=0;i<count-1;i++){
    const j=i+Math.floor(random(draw)*(count-i))
    const saved=order[i];order[i]=order[j];order[j]=saved
  }
  const homes=Array.from({length:count},(_,i)=>corners[(offset+i*(count===2?2:1))%4])
  const players=homes.map((home,i)=>({id:String(i),home,stock:[0,0,0,0],items:[],reserve:[],ant:champion(home)}))
  const s:World={seed:draw.seed,order,players,posts:{},tunnels:[],rounds,turn:0,active:'0',remaining:0,phase:'harvest',
    timer:0,grants:[],fights:0,rush:false,battle:null,previous:null,winner:'',last:null,revision:0,botDelay:0,steps:0,crumbs:Array.from({length:32},(_,i)=>crumb(seed+i))}
  for(const i of ids){
    const {hill,level}=spots[i], owner=players.find(p=>p.home===hill)?.id??''
    const n=owner?(level==='crown'?3:2):level==='crown'?4:level==='slope'?2:1
    s.posts[i]={owner,wall:false,troops:Array(n).fill(Math.max(0,corners.indexOf(hill)))}
  }
  begin(s)
  return s
}
function begin(s:World){
  s.turn++
  for(const {ant} of s.players){
    ant.count=ant.gather=0;ant.from=''
    if((s.turn-1)%s.players.length===0)ant.trades=0
  }
  s.active=s.order[(s.turn-1)%s.order.length]
  s.remaining=75*HZ; s.phase='harvest';s.fights=1;s.rush=false;s.steps=0;s.botDelay=30
  s.revision++
  if(score(s,s.active).crowns>=goal(s)){s.phase='finished';s.winner=s.active;return}
  const p=active(s), held=own(s,p.id)
  s.grants=[]
  if(!held.length){
    p.reserve=Array.from({length:4},()=>pick(s,[0,1,2,3]))
    s.phase='march'
    return
  }
  p.reserve=[]
  let made=0
  for(const hill of Object.keys(hills)){
    const mine=around[hill].filter(i=>s.posts[i].owner===p.id)
    if(!mine.length)continue
    const resources=mine.filter(i=>spots[i].level==='foot').length
    const bonus=mine.length===around[hill].length?(hills[hill].home?2:3):0
    const space=mine.reduce((n,i)=>n+cap-s.posts[i].troops.length,0)
    const count=Math.min(space,mine.length-resources+bonus)
    made+=count
    const kind=corners.indexOf(hill)
    if(kind>=0)p.stock[kind]+=resources
    if(count || kind<0)s.grants.push({hill,count,kind,resources:kind<0?resources:0})
  }
  if(made<3)s.grants.push({hill:'',count:3-made,kind:corners.indexOf(p.home),resources:0})
  skipFull(s)
}
export function placements(s:World) {
  const grant=s.grants[0]
  return own(s,s.active).filter(i=>(!grant.hill||spots[i].hill===grant.hill)&&s.posts[i].troops.length<cap)
}
function skipFull(s:World) {
  while(s.grants.length && !placements(s).length && !s.grants[0].resources)s.grants.shift()
  if(!s.grants.length)s.phase='build'
}
function place(s:World,to:string,count:number,kind:number){
  const g=s.grants[0]
  if(!Number.isInteger(kind)||kind<0||kind>=4||g.kind>=0&&g.kind!==kind)return false
  const available=placements(s)
  if(!Number.isInteger(count)||count<0||count>g.count)return false
  if(g.count && available.length){
    if(!count||!available.includes(to)||s.posts[to].troops.length+count>cap)return false
    s.posts[to].troops.push(...Array(count).fill(kind))
    g.count-=count
  } else if(count)return false
  active(s).stock[kind]+=g.resources
  g.kind=kind; g.resources=0
  if(!g.count)s.grants.shift()
  skipFull(s)
  return true
}
function end(s:World){
  if(s.turn===s.rounds*s.players.length){
    s.winner=standings(s)[0].id;s.phase='finished';s.revision++
  }else begin(s)
}
export function sources(s:World,id:string){
  return own(s,id).filter(i=>s.posts[i].troops.length>1)
}
export function joinOptions(s:World,id:string){
  if(s.phase!=='pile'||!s.battle||s.battle.armies.some(a=>a.id===id))return []
  return neighbors(s,s.battle.to).filter(i=>s.posts[i].owner===id&&s.posts[i].troops.length>1)
}
export function available(s:World,from:string){
  return from==='exile'?active(s).reserve.length:s.posts[from].troops.length-1
}
function move(s:World,id:string,a:Extract<Action,{count:number;from:string}>){
  const {from,to,count}=a
  if(!ids.includes(to)||!Number.isInteger(count)||count<=0)return false
  const player=s.players[+id], exile=from==='exile'
  if(exile){
    if(!player.reserve.length||a.type!=='march'||!feet.includes(to)||count!==player.reserve.length)return false
  }else if(!ids.includes(from)||s.posts[from].owner!==id||count>available(s,from))return false
  const post=s.posts[to]
  if(a.type==='join'){
    if(s.battle?.to!==to||!joinOptions(s,id).includes(from))return false
    s.battle.armies.push({id,from,troops:s.posts[from].troops.splice(-count),item:-1})
    return true
  }
  if(a.type==='regroup'){
    if(post.owner!==id||!connected(s,from).includes(to)||post.troops.length+count>cap)return false
    post.troops.push(...s.posts[from].troops.splice(-count))
    end(s)
    return true
  }
  if(post.owner===id||s.fights<=0||(!post.owner&&count<=post.troops.length))return false
  let approach=from
  if(!exile){
    const path=routes(s,from)
    if(!path.has(to))return false
    approach=path.get(to)!
    const route=[to]
    for(let via=approach;via!==from;via=path.get(via)!)route.unshift(via)
    if(standing(player.ant)!==from)route.unshift(from)
    player.ant.route=route
    player.ant.count=0;player.ant.from=''
  }
  const troops=exile?player.reserve.splice(0):s.posts[from].troops.splice(-count)
  const attack={id,from,approach,troops,item:-1}
  if(!post.owner) {
    capture(s,to,attack,count-Math.floor(post.troops.length/2),'wild')
  } else {
    s.battle={to,armies:[attack,{id:post.owner,from:to,troops:[...post.troops],item:-1}],arena:null,game:null}
    s.phase='pile';s.timer=6*HZ
  }
  return true
}
function capture(s:World,to:string,army:Army,kept:number,mode:string){
  const p=s.posts[to],old=p.owner
  if(old!==army.id){
    p.wall=false
    if(old && spots[to].level==='crown' && spots[to].hill===s.players[+old].home){
      const loser=s.players[+old],winner=s.players[+army.id]
      loser.stock.forEach((n,k)=>{const loot=Math.floor(n/2);loser.stock[k]-=loot;winner.stock[k]+=loot})
    }
  }
  s.posts[to]={owner:army.id,wall:p.wall,troops:army.troops.slice(0,kept)}
  s.last={to,id:army.id,kept,mode}
  s.revision++
}
export function lives(s:World,army:Army) {
  const {armies,to}=s.battle!
  const biggest=Math.max(...armies.map(a=>a.troops.length))
  const baseLives=Math.max(1,Math.round(5*army.troops.length/biggest))
  const uphill=spots[armies[0].approach??armies[0].from]?.y<spots[to].y
  return baseLives+(army.from===to?Number(uphill)+Number(s.posts[to].wall):0)
}
function fight(s:World){
  const b=s.battle!, [a,d]=b.armies
  if(b.armies.length===2 && a.troops.length>=3*d.troops.length){
    capture(s,b.to,a,a.troops.length-Math.floor(d.troops.length/2),'overrun')
    s.battle=null;s.phase='march';s.botDelay=40
    return
  }
  s.fights--
  const choices=(Object.keys(games) as GameId[]).filter(k=>k!==s.previous)
  b.game=s.previous=pick(s,choices)
  const fighters=b.armies.map(army=>{
    const f:Fighter={id:army.id,lives:lives(s,army),speed:1,power:1,shield:0,defender:army.from===b.to,troops:army.troops.length}
    equip(s,army,f)
    return f
  })
  b.arena=games[b.game].init(fighters,Math.floor(random(s)*4294967296))
  s.phase='dive';s.timer=90;s.revision++
}
function settle(s:World){
  const b=s.battle!, r=games[b.game!].result(b.arena!)
  const winner=b.armies.find(a=>a.id===r.ranking[0])!
  const kept=Math.max(1,Math.ceil(winner.troops.length*r.health[winner.id]))
  capture(s,b.to,winner,kept,'duel')
  s.phase='result';s.timer=120
}
export function apply(s:World,id:string,a:Action):boolean {
  if(!a||!s.players.some(p=>p.id===id)||s.phase==='finished')return false
  if(a.type==='trade'){
    const p=s.players[+id]
    if(!Number.isInteger(a.kind)||a.kind<0||a.kind>=4||p.ant.crumbs<3||p.ant.trades>=2)return false
    p.ant.crumbs-=3;p.ant.trades++;p.stock[a.kind]++;s.revision++;return true
  }
  if(s.phase!=='pile'&&id!==s.active)return false
  let ok=false
  if(s.phase==='harvest'&&a.type==='place')ok=place(s,a.to,a.count,a.kind)
  else if(a.type==='buy'&&s.phase==='build')ok=buy(s,a)
  else if(a.type==='item'&&s.phase==='pile'){
    const army=s.battle!.armies.find(b=>b.id===id)
    if(!army||!Number.isInteger(a.index)||a.index< -1||a.index>=s.players[+id].items.length)return false
    army.item=a.index;ok=true
  }
  else if(a.type==='next'&&s.phase==='build'){s.phase='march';ok=true}
  else if(a.type==='next'&&s.phase==='march'){s.phase='regroup';ok=true}
  else if(a.type==='pass'&&['build','march','regroup'].includes(s.phase)){end(s);ok=true}
  else if((a.type==='march'||a.type==='regroup')&&s.phase===a.type || a.type==='join'&&s.phase==='pile')ok=move(s,id,a)
  if(ok){s.revision++;s.steps++;s.botDelay=26}
  return ok
}
export function tick(s:World,inputs:Record<string,Input>={}){
  switch(s.phase) {
    case 'finished':return
    case 'pile':if(!--s.timer)fight(s);return
    case 'dive':if(!--s.timer){s.phase='brief';s.timer=180}return
    case 'brief':if(!--s.timer)s.phase='duel';return
    case 'duel': {
      const b=s.battle!, game=games[b.game!]
      stepDuel(game,b.arena!,inputs)
      if(game.over(b.arena!))settle(s)
      return
    }
    case 'result':
      if(!--s.timer){
        s.phase=s.fights&&own(s,s.active).length?'march':'regroup'
        s.battle=null;s.botDelay=30;s.revision++
      }
      return
    default:
      if(!--s.remaining){
        while(s.grants.length) {
          const g=s.grants[0], to=placements(s)[0]
          place(s,to,to?Math.min(g.count,cap-s.posts[to].troops.length):0,Math.max(0,g.kind))
        }
        end(s)
      }
  }
}

export function travel(s:World,inputs:Record<string,WalkInput>){
  for(const c of s.crumbs)if(c.wait)c.wait--
  for(const {id,ant} of s.players){
    const input=inputs[id]
    if(!input&&!ant.route.length)continue
    walk(ant,input??{x:0,y:0,a:false})
    if(!input)continue
    for(const c of s.crumbs){
      if(!c.wait&&Math.hypot(c.x-ant.x,c.z-ant.z)<2){
        ant.crumbs++;c.wait=900;s.revision++
      }
    }
    if(s.active!==id||s.phase!=='march'||ant.route.length)continue
    const at=standing(ant)
    if(!at)continue
    if(input.a&&s.posts[at].owner===id){
      if(ant.from!==at){ant.from=at;ant.gather=ant.count=0}
      if(ant.gather++%12===0)ant.count=Math.min(available(s,at),ant.count+1)
    }else if(ant.count && s.posts[at].owner!==id && destinations(s,ant.from).includes(at)){
      if(apply(s,id,{type:'march',from:ant.from,to:at,count:ant.count}))ant.route=[]
    }
  }
}
