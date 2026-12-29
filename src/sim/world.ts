// Authoritative turn rules, movement orders and duel resolution.
import { defaults, type Species } from './species.ts'
import { affordable, builds, targets, buy, equip, useful, harvest, hillKind, kindIds, raid, validKind } from './content.ts'
import { champion, crumb, scale, standing, walk, type Champion, type WalkInput } from './walk.ts'
import { HZ, pick, random } from './random.ts'
import { wildChance, spared } from './odds.ts'
import { games, rotation, timingGames, type GameId } from './games.ts'
import { initDuel, stepDuel, type Arena, type Fighter, type Input } from './mini.ts'
import { base, cap, corners, crossings, feet, fullRounds, ids, quickRounds, spots } from './board.ts'

// Synchronized camera windows are part of the shared match clock.
// How long the board names the spot when someone attacks a person, before the fight comes up.
export const warnTicks=Math.round(HZ*1.7)
export const diveTicks=Math.round(HZ*1.8),briefTicks=3*HZ,victoryTicks=2*HZ,returnTicks=Math.round(HZ*1.2)
// Wild fights have no pile-on. Keep the full item window whenever a
// player needs it, then use a one-count start and a brief result.
export const shortFight={dive:24,brief:60,win:72,back:12}
export interface Post { owner:string; troops:number[]; wall:boolean }
export interface Player { id:string; species:Species; home:string; stock:number[]; items:string[]; reserve:number[]; ant:Champion }
export interface Army { id:string; from:string; approach?:string; troops:number[]; item:number }
// out lists players who chose not to join in. ready holds each fighter's button: 1 let go, 2 pressed.
interface Battle { prior?:GameId|null; automatic?:boolean; out?:string[]; ready?:Record<string,number>; to:string; armies:Army[]; game:GameId|null; arena:Arena|null }
export interface Grant { hill:string; count:number; kind:number; resources:number }
export interface World {
  seed:number; players:Player[]; posts:Record<string,Post>; tunnels:string[][]
  rounds:number; order:string[]; turn:number; active:string; remaining:number; phase:Phase; timer:number
  rhythm?:'sprint'|'tug'
  unstable?:string[]
  people:string[]; brains:number[]; grants:Grant[]; attacks:number; fights:number; rush:boolean; battle:Battle|null; previous:GameId|null; duels:GameId[]; bag?:GameId[]; met?:string[]
  winner:string; last:{to:string; id:string; kept:number; lost:number; mode:string; home?:number} | null
  report:{id:string; taken:number; lost:number}|null
  taken:number; lost:number; tookWild?:boolean
  revision:number; intro:number; botDelay:number; botTicks:number; steps:number; crumbs:ReturnType<typeof crumb>[]
}
export type Phase = 'harvest'|'build'|'march'|'regroup'|'pile'|'dive'|'brief'|'duel'|'result'|'finished'
export type Action =
  | { type:'categories'; categories:import('./mini.ts').Category[] }
  | { type:'place'; to:string; count:number; kind:number }
  | { type:'buy'; build:string; from:string; to:string; kind:number }
  | { type:'march'|'regroup'|'join'; from:string; to:string; count:number }
  | { type:'gather'; from:string; count:number }
  | { type:'trade'; kind:number }
  | { type:'item'; index:number }
  | { type:'next'|'pass'|'autoPlace'|'stay' }
// The army on a spot nobody owns. A fight with a person in it is always a mini game. Bots settle theirs without one.
export const wild='wild'
export const turnTicks=120*HZ
export const own=(s:World,id:string)=>ids.filter(i=>s.posts[i].owner===id)
export const active=(s:World)=>s.players[+s.active]
const is=(s:World,id:string,key:Species)=>s.players[+id]?.species===key
export function score(s:World,id:string){
  const held=own(s,id)
  const n=held.filter(i=>spots[i].level==='crown').length
  return { spots:held.length,crowns:n,points:held.length+3*n,
    troops:held.reduce((sum,i)=>sum+s.posts[i].troops.length,0) }
}
export const goal=(s:World)=>s.players.length===2?4:3
// Someone else already holds enough crowns, and wins as their next turn opens unless they lose one.
export function threat(s:World,me:string){
  const next=s.order.slice(s.turn%s.order.length)
  // On the last lap only colonies still due a turn can win on crowns.
  const left=s.rounds*s.order.length-s.turn
  return next.concat(s.order).slice(0,Math.min(left,s.order.length))
    .find(id=>id!==me&&score(s,id).crowns>=goal(s))??''
}
// With only two colonies nobody else can hold the leader back, so the one behind gets a few more ants.
export const catchUp=(s:World)=>s.players.length>2?0:
  Math.max(0,Math.min(3,Math.floor((score(s,s.players.find(p=>p.id!==s.active)!.id).points-score(s,s.active).points)/4)))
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
export function routes(s:World,from:string){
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
export const truce=(s:World)=>s.players.length>=3&&s.turn<=s.players.length
function canAttack(s:World,to:string){
  const owner=s.posts[to].owner
  return s.attacks>0&&(!owner||owner!==s.active&&s.fights>0&&!truce(s))
}
export function destinations(s:World,from:string){
  const targets=from==='exile'?feet:[...routes(s,from).keys()]
  return targets.filter(n=>canAttack(s,n))
}
// Extra ants on the home crown by turn order. They even out who wins in docs/audit/matches.ts. Two players need none.
export const headStart=(s:World,id:string)=>[[0,0],[0,1,2],[0,0,0,1]][s.players.length-2][s.order.indexOf(id)]
// Fights with wild ants and rivals both count. Without a limit, whoever plays first can take three crowns before
// anyone may stop them. Short first rounds also keep the wait for a first turn down.
export const attacksIn=(round:number)=>Math.min(round,3)
export const roundOf=(s:World)=>Math.ceil(s.turn/s.players.length)
// Every bot colony gets its own way of playing, dealt fresh each match. See plan.ts.
function brains(seed:number,count:number){
  const draw={seed:~seed},deck=[0,1,2,3,4]
  return Array.from({length:count},()=>deck.splice(Math.floor(random(draw)*deck.length),1)[0])
}
export function newWorld(seed:number,count=4,rounds=fullRounds,origin?:number,species:Species[]=defaults,first?:string,easy=!!first):World{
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
  // Give the first lesson a playable opening without changing seats or homes. Easy bots have no plan.
  if(first&&order.includes(first))order.unshift(...order.splice(order.indexOf(first),1))
  // With three colonies one corner has a rival on both sides. Deal it out, so it isn't always the same seat.
  const between=count===3&&origin===undefined?Math.floor(random(draw)*3):0
  const homes=Array.from({length:count},(_,i)=>corners[(offset+(i+between)%count*(count===2?2:1))%4])
  const players=homes.map((home,i)=>({id:String(i),species:species[i],home,stock:kindIds.map(()=>0),items:[],reserve:[],ant:champion(home)}))
  const s:World={seed:draw.seed,order,players,posts:{},tunnels:[],rounds,turn:0,active:'0',remaining:0,phase:'harvest',
    timer:0,people:[],brains:easy?Array(count).fill(-1):brains(seed,count),grants:[],attacks:0,fights:0,rush:false,battle:null,previous:null,duels:[...rotation],winner:'',last:null,report:null,taken:0,lost:0,revision:0,intro:0,botDelay:0,botTicks:0,steps:0,crumbs:Array.from({length:32},(_,i)=>crumb(seed+i))}
  for(const i of ids){
    const {hill,level}=spots[i], owner=players.find(p=>p.home===hill)?.id??''
    // Two of three colonies live next to the empty corner. More wild ants keep it from being a free hill for them.
    const empty=count===3&&corners.includes(hill)
    const bonus=owner?headStart(s,owner):0
    const n=owner?(level==='crown'?3+bonus:2):(level==='crown'?4:level==='slope'?2:1)+(empty?2:0)
    s.posts[i]={owner,wall:false,troops:Array(n).fill(Math.max(0,hillKind(hill)))}
  }
  begin(s)
  return s
}
function begin(s:World){
  const duo=Number(s.players.length===2)
  s.tookWild=false
  s.turn++
  for(const {ant} of s.players){
    ant.count=0;ant.from=''
    if((s.turn-1)%s.players.length===0)ant.trades=0
  }
  s.active=s.order[(s.turn-1)%s.order.length]
  s.remaining=turnTicks; s.phase='harvest';s.attacks=attacksIn(roundOf(s));s.fights=is(s,s.active,'blue')&&roundOf(s)>4+duo?2:1;s.rush=false;s.steps=0;s.intro=60;s.botDelay=1;s.botTicks=0
  s.revision++
  if(score(s,s.active).crowns>=goal(s)){s.phase='finished';s.winner=s.active;return}
  const p=active(s), held=own(s,p.id)
  s.grants=[]
  if(!held.length){
    p.reserve=Array.from({length:4},()=>pick(s,kindIds))
    s.phase='march'
    return
  }
  p.reserve=[]
  s.grants=harvest(s,catchUp(s))
  if(is(s,p.id,'honeypot'))p.stock[hillKind(p.home)]+=2
  if(is(s,p.id,'weaver'))for(let n=0;n<1+duo;n++){
    const bare=held.filter(i=>!s.posts[i].wall).sort((a,b)=>spots[b].y-spots[a].y)[0]
    if(bare)s.posts[bare].wall=true
  }
  skipFull(s)
}
export function placements(s:World) {
  const grant=s.grants[0]
  return own(s,s.active).filter(i=>(!grant.hill||spots[i].hill===grant.hill)&&s.posts[i].troops.length<cap)
}
export const storesOpen=(s:World)=>s.turn>2*s.players.length
export function canBuild(s:World){
  return storesOpen(s)&&builds.some(b=>kindIds.some(k=>affordable(s,b.id,k)&&
    (b.target==='self'||targets(s,b.id,k).length>0)))
}
function skipFull(s:World) {
  while(s.grants.length && !placements(s).length && !s.grants[0].resources)s.grants.shift()
  if(!s.grants.length)s.phase=canBuild(s)?'build':'march'
}
function place(s:World,to:string,count:number,kind:number){
  const g=s.grants[0]
  if(!validKind(kind)||g.kind>=0&&g.kind!==kind)return false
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
function autoPlace(s:World){
  while(s.grants.length){
    const g=s.grants[0],to=placements(s)[0]
    place(s,to,to?Math.min(g.count,cap-s.posts[to].troops.length):0,Math.max(0,g.kind))
  }
}
// The spots to attack from, best first: next door to a fight, then with the most ants.
export function camps(s:World){
  const near=(i:string)=>Number(neighbors(s,i).some(n=>canAttack(s,n)))
  return sources(s,s.active).filter(i=>destinations(s,i).length)
    .sort((a,b)=>near(b)-near(a)||s.posts[b].troops.length-s.posts[a].troops.length)
}
// The attack starts with your champion among ants that can fight, facing the nearest one. From there it only moves when you do.
function rally(s:World){
  const list=camps(s),{ant}=active(s),here=standing(ant),count=(i:string)=>s.posts[i].troops.length
  // Stay put when nowhere better is ready to fight.
  const at=list.includes(here)&&count(here)>=count(list[0])?here:list[0]
  if(!at)return
  if(at!==here)Object.assign(ant,{x:spots[at].x*scale,z:spots[at].z*scale,y:spots[at].y*scale,vx:0,vy:0,vz:0})
  ant.route=[];ant.trail=[]
  const away=(i:string)=>Math.hypot(spots[i].x-spots[at].x,spots[i].z-spots[at].z)
  const to=destinations(s,at).sort((a,b)=>away(a)-away(b))[0]
  ant.facing=Math.atan2(spots[to].x-spots[at].x,spots[to].z-spots[at].z)
}
const lastTurn=(s:World)=>s.turn===s.rounds*s.players.length
function afterAttacks(s:World){
  active(s).ant.from='';active(s).ant.count=0
  if(lastTurn(s))end(s)
  else s.phase='regroup'
}
function end(s:World){
  s.report={id:s.active,taken:s.taken,lost:s.lost}
  s.taken=s.lost=0
  if(lastTurn(s)){
    s.winner=standings(s)[0].id;s.phase='finished';s.revision++
  }else begin(s)
}
export function sources(s:World,id:string){
  return own(s,id).filter(i=>s.posts[i].troops.length>1)
}
export function joinOptions(s:World,id:string){
  if(s.phase!=='pile'||!s.battle||s.battle.out?.includes(id)||s.battle.armies.some(a=>a.id===id||a.id===wild))return []
  return neighbors(s,s.battle.to).filter(i=>s.posts[i].owner===id&&s.posts[i].troops.length>1)
}
export function available(s:World,from:string){
  return from==='exile'?active(s).reserve.length:s.posts[from].troops.length-1
}
function move(s:World,id:string,a:Extract<Action,{count:number;from:string;to:string}>){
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
    chooseGame(s)
    return true
  }
  if(a.type==='regroup'){
    if(post.owner!==id||!connected(s,from).includes(to)||post.troops.length+count>cap)return false
    post.troops.push(...s.posts[from].troops.splice(-count))
    end(s)
    return true
  }
  const played=s.people.includes(id)
  if(!canAttack(s,to))return false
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
  s.attacks--
  const troops=exile?player.reserve.splice(0):s.posts[from].troops.splice(-count)
  const attack={id,from,approach,troops,item:-1}
  if(!post.owner&&!played) {
    quick(s,to,attack)
    if(lastTurn(s)&&(!s.attacks||!camps(s).length))end(s)
  } else {
    s.battle={to,armies:[attack,{id:post.owner||wild,from:to,troops:[...post.troops],item:-1}],arena:null,game:null}
    s.phase='pile'
    if(s.players.some(p=>joinOptions(s,p.id).length))s.timer=6*HZ
    else fight(s,true)
  }
  return true
}
// Bots fight wild ants without the mini game, at the odds it would have given them.
function quick(s:World,to:string,army:Army){
  const post=s.posts[to],count=army.troops.length,n=post.troops.length,mine=Math.min(5,count),theirs=Math.min(5,n)
  if(random(s)<wildChance(mine,theirs)){
    capture(s,to,army,Math.max(1,Math.ceil(count*spared(mine,theirs)),count-n),'wild')
    return
  }
  const back=army.from==='exile'?0:runHome(s,army.id,count)
  if(back)s.posts[army.from].troops.push(...army.troops.slice(0,back))
  s.lost+=count-back
  post.troops.length=Math.ceil(n*spared(theirs,mine))
  s.last={to,id:wild,kept:post.troops.length,lost:n-post.troops.length,mode:'wild',home:back}
  s.revision++
}
function capture(s:World,to:string,army:Army,kept:number,mode:string){
  const p=s.posts[to],old=p.owner
  if(old!==army.id){
    p.wall=false
    if(old && spots[to].level==='crown' && spots[to].hill===s.players[+old].home){
      const loser=s.players[+old],winner=s.players[+army.id]
      raid(loser.stock,winner.stock)
    }
  }
  if(army.id===s.active&&old!==army.id)s.taken++
  if(army.id===s.active)s.lost+=army.troops.length-kept
  else if(s.battle)s.lost+=s.battle.armies[0].troops.length
  s.posts[to]={owner:army.id===wild?'':army.id,wall:p.wall,troops:army.troops.slice(0,kept)}
  const held=s.posts[to].troops
  if(!old&&army.id===s.active&&!s.tookWild){
    s.tookWild=true
    if(is(s,army.id,'silver')&&kept<cap)held.push(Math.max(0,hillKind(spots[to].hill)))
  }
  s.last={to,id:army.id,kept:held.length,lost:army.troops.length-kept,mode}
  s.revision++
}
// Beating an army never costs more ants than it had, and half of a beaten attack gets away.
const runHome=(s:World,id:string,count:number)=>Math.floor(is(s,id,'fire')?count*2/3:count/2)
function lifeCount(count:number,biggest:number,defense=0){
  return Math.max(1,Math.round(5*count/biggest))+defense
}
function defense(s:World,from:string,to:string){
  return Number(spots[from]?.y<spots[to].y)+Number(s.posts[to].wall)+Number(spots[to].level==='crown'&&is(s,s.posts[to].owner,'bullet'))
}
// Forecast the initial two armies before a third colony or an item intervenes.
// Easy bots bring fewer lives to a fight, and their timing slips (see fumble in mini.ts). So does a wild ant's when every bot is easy.
const novice=(s:World,id:string)=>id===wild?s.brains.every(n=>n<0):s.brains[+id]<0&&!s.people.includes(id)
const eased=(s:World,id:string,n:number)=>novice(s,id)?Math.min(3,n):n
export function forecast(s:World,from:string,to:string,count:number){
  const post=s.posts[to],n=post.troops.length,biggest=Math.max(count,n)
  const approach=from==='exile'?from:routes(s,from).get(to)??from
  return {attack:eased(s,s.active,post.owner?lifeCount(count,biggest):Math.min(5,count)),fall:from==='exile'?count:count-runHome(s,s.active,count),
    cost:Math.min(count-1,n),defend:post.owner?eased(s,post.owner,lifeCount(n,biggest,defense(s,approach,to))):Math.min(5,n)}
}
export function lives(s:World,army:Army) {
  const {armies,to}=s.battle!
  // Against wild ants everyone has one life per ant, up to 5.
  if(armies[1].id===wild)return Math.min(5,army.troops.length)
  return eased(s,army.id,lifeCount(army.troops.length,Math.max(...armies.map(a=>a.troops.length)),
    army.from===to?defense(s,armies[0].approach??armies[0].from,to):0))
}
// Without a pile-on, players with a power-up can choose it during the existing dive.
export const choosingItems=(s:World)=>!!s.battle&&!s.battle.arena&&(s.phase==='pile'||s.phase==='dive')
// Every game comes up once before any comes back.
function chooseGame(s:World){
  const b=s.battle!
  const restricted=s.unstable?.some(id=>b.armies.some(a=>a.id===id))
  const allowed=(k:GameId)=>!restricted||!timingGames.has(k)
  if(b.game){
    if(allowed(b.game))return
    // A new fighter joined, or the connection changed during the pile-on.
    // Give back the unused draw and cancel any unspent item selections.
    ;(s.bag??=[]).push(b.game)
    for(const army of b.armies)army.item=-1
  }else b.prior=s.previous
  if(!s.bag?.length){
    s.bag=[...s.duels]
    if(s.bag.includes('sprint')&&s.bag.includes('tug')){
      s.rhythm=s.rhythm==='sprint'?'tug':s.rhythm==='tug'?'sprint':pick(s,['sprint','tug'] as const)
      s.bag=s.bag.filter(k=>k!=='sprint'&&k!=='tug'||k===s.rhythm)
    }
  }
  let pool=s.bag.filter(allowed)
  // Leave skipped games in the bag for the next stable fight. Only go
  // outside the chosen categories when every enabled game needs timing.
  if(!pool.length)pool=s.duels.filter(allowed)
  if(!pool.length)pool=rotation.filter(allowed)
  const game=pick(s,pool.length===1?pool:pool.filter(k=>k!==b.prior))
  s.bag=s.bag.filter(k=>k!==game)
  b.game=s.previous=game
}
// The rules stay up longer the first time a person meets a game in this match. Everyone in the fight can start it sooner.
const learnTicks=8*HZ
export function briefing(s:World){
  const b=s.battle!
  if(b.armies.some(a=>s.people.includes(a.id)&&!s.met?.includes(a.id+b.game)))return learnTicks
  return b.arena!.short?shortFight.brief:briefTicks
}
function fight(s:World,direct=false){
  const b=s.battle!
  if(b.armies[1].id!==wild)s.fights--
  chooseGame(s)
  s.phase='dive';s.timer=diveTicks;s.revision++
  if(direct){
    let choosing=false
    for(const army of b.armies){
      if(!s.players[+army.id]?.items.some(item=>useful(b.game!,item)))continue
      if(s.people.includes(army.id))choosing=true
      else army.item=s.players[+army.id].items.findIndex(item=>useful(b.game!,item))
    }
    if(choosing)return
  }
  startArena(s)
  if(b.arena?.short)s.timer=shortFight.dive
  if(direct&&s.people.includes(b.armies[1].id))s.timer+=warnTicks
}
function startArena(s:World){
  const b=s.battle!
  const fighters=b.armies.map(army=>{
    const f:Fighter={id:army.id,lives:lives(s,army),speed:1,power:1,shield:0,defender:army.from===b.to,troops:army.troops.length}
    // Wild ants are plain ants. Only a colony's troops bring a perk.
    if(army.id!==wild)equip(s,army,f)
    if(novice(s,army.id))f.easy=true
    return f
  })
  b.arena=initDuel(games[b.game!],fighters,Math.floor(random(s)*4294967296))
}
function settle(s:World){
  const b=s.battle!, r=games[b.game!].result(b.arena!)
  const winner=b.armies.find(a=>a.id===r.ranking[0])!
  const size=winner.troops.length,met=b.armies.reduce((n,a)=>n+a.troops.length,-size)
  const kept=Math.max(1,Math.ceil(size*r.health[winner.id]),size-met)
  let home=0
  for(const a of b.armies){
    if(a===winner||a.from===b.to||s.posts[a.from]?.owner!==a.id)continue
    const back=a.troops.slice(0,runHome(s,a.id,a.troops.length))
    s.posts[a.from].troops.push(...back)
    if(a===b.armies[0])home=back.length
  }
  capture(s,b.to,winner,kept,'duel')
  s.last!.home=home;s.lost-=home
  s.phase='result';s.timer=b.arena!.short?shortFight.win+shortFight.back:victoryTicks+returnTicks
}
export function apply(s:World,id:string,a:Action):boolean {
  if(!a||!s.players.some(p=>p.id===id)||s.phase==='finished')return false
  if(a.type==='trade'){
    const p=s.players[+id]
    if(!validKind(a.kind)||p.ant.crumbs<3||p.ant.trades>=2)return false
    p.ant.crumbs-=3;p.ant.trades++;p.stock[a.kind]++;s.revision++;return true
  }
  if(a.type==='item'){
    if(!choosingItems(s)||!s.battle!.game||!Number.isInteger(a.index))return false
    if(a.index>=0&&!useful(s.battle!.game,s.players[+id].items[a.index]))return false
    const army=s.battle!.armies.find(b=>b.id===id)
    if(!army||a.index< -1||a.index>=s.players[+id].items.length)return false
    army.item=a.index;s.revision++
    return true
  }
  if(a.type==='stay'){
    if(!joinOptions(s,id).length)return false
    ;(s.battle!.out??=[]).push(id);s.revision++
    return true
  }
  if(s.phase!=='pile'&&id!==s.active)return false
  const turn=s.turn,before=s.phase
  let ok=false
  if(s.phase==='harvest'&&a.type==='autoPlace'){autoPlace(s);ok=true}
  else if(s.phase==='harvest'&&a.type==='place')ok=place(s,a.to,a.count,a.kind)
  else if(a.type==='buy'&&s.phase==='build'&&storesOpen(s)){
    ok=buy(s,a)
    if(ok&&!canBuild(s))s.phase='march'
  }
  else if(a.type==='next'&&s.phase==='build'){s.phase='march';ok=true}
  else if(a.type==='next'&&s.phase==='march'){afterAttacks(s);ok=true}
  else if(a.type==='pass'&&['build','march','regroup'].includes(s.phase)){end(s);ok=true}
  else if(a.type==='gather'&&(s.phase==='march'||s.phase==='regroup')){
    // Pick who comes along. They fall in behind the champion and can still be sent back.
    const {ant}=s.players[+id]
    if(standing(ant)!==a.from||s.posts[a.from]?.owner!==id||!Number.isInteger(a.count)||a.count<0||a.count>available(s,a.from))return false
    ant.from=a.count?a.from:'';ant.count=a.count
    return true
  }
  else if((a.type==='march'||a.type==='regroup')&&s.phase===a.type || a.type==='join'&&s.phase==='pile')ok=move(s,id,a)
  if(ok){
    // Announce the draw before anyone can join or spend an item.
    if(s.phase==='pile'&&s.battle&&!s.battle.game)chooseGame(s)
    s.revision++
    if(s.phase==='march'&&before!=='march'&&s.people.includes(id))rally(s)
    if(turn===s.turn&&s.phase!=='pile'){
      s.intro=0;s.steps++;s.botDelay=s.steps<10?48:1
    }
  }
  return ok
}
export function tick(s:World,inputs:Record<string,Input>={}){
  switch(s.phase) {
    case 'finished':return
    case 'pile':if(!--s.timer)fight(s);return
    case 'dive':
      if(!--s.timer){
        if(!s.battle!.arena)startArena(s)
        s.phase='brief';s.timer=briefing(s)
      }
      return
    case 'brief':
      if(!--s.timer){
        const {armies,game}=s.battle!
        s.phase='duel'
        s.met=[...new Set([...s.met??[],...armies.filter(a=>s.people.includes(a.id)).map(a=>a.id+game)])]
      }
      return
    case 'duel': {
      const b=s.battle!, game=games[b.game!]
      stepDuel(game,b.arena!,inputs)
      if(game.over(b.arena!))settle(s)
      return
    }
    case 'result':
      if(!--s.timer){
        // Someone who was just attacked gets a moment to see how it left the board.
        s.botDelay=s.people.includes(s.battle!.armies[1].id)?90:30
        s.battle=null;s.revision++
        if(s.attacks&&own(s,s.active).length&&(!lastTurn(s)||camps(s).length))s.phase='march'
        else afterAttacks(s)
      }
      return
    default:
      // The only person playing never has to hurry.
      if((s.people.length!==1||s.people[0]!==s.active)&&!--s.remaining){
        autoPlace(s)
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
    if(s.active!==id||(s.phase!=='march'&&s.phase!=='regroup')||ant.route.length)continue
    const at=standing(ant)
    if(!at||!input.a)continue
    if(s.phase==='regroup'&&ant.count&&ant.from!==at&&s.posts[at].owner===id){
      const count=Math.min(ant.count,cap-s.posts[at].troops.length)
      apply(s,id,{type:'regroup',from:ant.from,to:at,count})
    }else if(s.phase==='march' && ant.count && s.posts[at].owner!==id && destinations(s,ant.from).includes(at)){
      if(apply(s,id,{type:'march',from:ant.from,to:at,count:ant.count}))ant.route=[]
    }
  }
}
