// Plays full bot games on every core and prints how they go. Run: node docs/audit/rules.ts
// Seeds are fixed, so the numbers repeat until the sim or the bots change.
// Duels are settled by odds, not played: each army's chance is its lives to the power of `edge`. At 1.5, 5 lives beat 3
// about 68% of the time, the middle of the target. So this checks the board alone, whatever mini games exist.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { availableParallelism } from 'node:os'
import { apply, lives, newWorld, own, score, standings, type World } from '../../src/sim/world.ts'
import { decision, update } from '../../src/sim/bots.ts'
import { base, corners, ids, spots } from '../../src/sim/board.ts'
import { random } from '../../src/sim/random.ts'

// homes: starting corner of each seat, in turn order. The rest are rule changes to try:
// calm: nobody can attack a rival in round 1. climb: overruns only work on feet, so slopes and crowns are always a duel.
// apart: close the two paths that join corner hills directly. fresh: nobody can attack a colony before its first turn.
const edge=1.5
interface Job { name:string; players:number; games:number; homes:string; calm?:boolean; climb?:boolean; apart?:boolean; fresh?:boolean }
const jobs:Job[]=[
  { name:'4 players', players:4, games:1200, homes:'gpsw' },
  { name:'3 players', players:3, games:1200, homes:'gps' },
  { name:'2 players', players:2, games:1200, homes:'gs' },
  { name:'safe until your first turn', players:4, games:1200, homes:'gpsw', fresh:true },
  { name:'safe until your first turn, overruns only on feet', players:4, games:1200, homes:'gpsw', fresh:true, climb:true },
  { name:'no rival attacks in round 1', players:4, games:1200, homes:'gpsw', calm:true },
  { name:'no corner to corner paths', players:3, games:1200, homes:'gps', apart:true },
  { name:'no corner to corner paths, safe until your first turn', players:3, games:1200, homes:'gps', apart:true, fresh:true },
  { name:'safe until your first turn', players:2, games:1200, homes:'gs', fresh:true },
  { name:'overruns only on feet', players:2, games:1200, homes:'gs', climb:true },
]
const paths={...base}
function setup(job:Job,seed:number) {
  for(const [a,b] of [['g2','w2'],['w2','g2'],['p2','s2'],['s2','p2']])
    base[a]=job.apart?paths[a].filter(i=>i!==b):paths[a]
  const s=newWorld(seed,job.players,8,0)
  if(s.players.every((p,i)=>p.home===job.homes[i]))return s
  // Move each seat to its corner and redo the first harvest to match.
  for(const id of ids){
    const {hill,level}=spots[id], seat=job.homes.indexOf(hill)
    const n=seat<0?{foot:1,slope:2,crown:4}[level]:{foot:2,slope:2,crown:3}[level]
    s.posts[id]={owner:seat<0?'':String(seat),wall:false,troops:Array(n).fill(Math.max(0,corners.indexOf(hill)))}
  }
  s.players.forEach((p,i)=>{ p.home=job.homes[i]; p.stock=[0,0,0,0] })
  const kind=corners.indexOf(job.homes[0])
  s.players[0].stock[kind]=3
  s.grants=[{hill:job.homes[0],count:5,kind,resources:0}]
  return s
}
// A bot's march where some rivals can't be attacked: it sees them as wild spots too big to take.
function calmMarch(s:World,safe:(id:string)=>boolean) {
  const real=s.posts
  s.posts=Object.fromEntries(ids.map(i=>[i,real[i].owner&&real[i].owner!==s.active&&safe(real[i].owner)
    ?{owner:'',wall:false,troops:Array(99).fill(0)}:real[i]]))
  const action=decision(s)
  s.posts=real
  apply(s,s.active,action)
}
// The last tick of a pile on that would be an overrun, played as a duel: hide the odds, then put the real army back.
function forceDuel(s:World) {
  const defender=s.battle!.armies[1], real=defender.troops
  defender.troops=Array(Math.floor(s.battle!.armies[0].troops.length/3)+1).fill(0)
  update(s,[])
  defender.troops=real
  const ant=s.battle!.arena!.ants[1]
  ant.lives=ant.initial=lives(s,defender)
  ant.troops=real.length
}
// Pick a duel's winner by odds and end it. The winner keeps a random share of its lives.
function decide(s:World) {
  const ants=s.battle!.arena!.ants, weights=ants.map(p=>p.lives**edge)
  let left=random(s)*weights.reduce((a,b)=>a+b)
  const winner=ants[Math.max(0,weights.findIndex(w=>(left-=w)<0))]
  for(const p of ants)p.lives=p===winner?Math.ceil(random(s)*p.lives):0
}
function play(job:Job,seed:number) {
  const s=setup(job,seed), n=job.players, half=n*s.rounds/2
  const owner=Object.fromEntries(ids.map(i=>[i,s.posts[i].owner]))
  const g={ winner:0, crowns:false, round:0, turns:0, duels:[0,0,0,0,0], overruns:0, lone:0, wild:0, still:0, empty:0,
    leader:-1, attacker:0, biggest:[0,0], early:Array(n).fill(0),
    exiles:[] as {id:number;at:number;turned:boolean;back:number;kept:boolean|null}[] }
  let turn=0,last=s.last,changed=0,taken=0
  for(let t=0;s.phase!=='finished';t++){
    if(t>1e6)throw new Error('Game never ends: '+job.name+' '+seed)
    if(s.turn!==turn){
      turn=s.turn
      if(turn===half+1)g.leader=+standings(s)[0].id
      for(const e of g.exiles)if(e.id===+s.active){
        e.turned=true
        if(e.back&&e.kept===null)e.kept=own(s,s.active).length>0
      }
    }
    if(s.phase==='dive'||s.phase==='brief'||s.phase==='result')s.timer=1
    if(s.phase==='duel')decide(s)
    const phase=s.phase, by=s.active, armies=s.battle?.armies
    if((job.calm||job.fresh)&&turn<=n&&phase==='march'&&s.botDelay<=1)calmMarch(s,id=>!!job.calm||+id>=turn)
    else if(job.climb&&phase==='pile'&&s.timer===1&&armies!.length===2&&spots[s.battle!.to].level!=='foot'
      &&armies![0].troops.length>=3*armies![1].troops.length)forceDuel(s)
    else update(s,[])
    if(phase==='pile'&&s.phase==='dive')g.duels[armies!.length]++
    if(s.last!==last){
      last=s.last
      const {to,id,mode}=last!, old=owner[to]
      if(mode==='wild')g.wild++
      if(mode==='overrun'){ g.overruns++; g.lone+=Number(armies![1].troops.length===1) }
      if(mode==='duel'){
        const [a,b]=[...armies!].sort((x,y)=>y.troops.length-x.troops.length)
        if(a.troops.length>b.troops.length){ g.biggest[1]++; g.biggest[0]+=Number(a.id===id) }
        g.attacker+=Number(id===by)
      }
      if(old!==id){
        owner[to]=id; changed++; taken+=Number(id===by)
        if(old && turn<=+old)g.early[+old]++
        const back=g.exiles.find(e=>e.id===+id&&!e.back)
        if(back)back.back=turn
        if(old && !ids.some(i=>owner[i]===old))g.exiles.push({id:+old,at:turn,turned:false,back:0,kept:null})
      }
    }
    if(s.turn!==turn||(s.phase as string)==='finished'){
      g.turns++; g.still+=Number(!changed); g.empty+=Number(!taken); changed=taken=0
    }
  }
  g.winner=+s.winner
  g.crowns=g.turns<n*s.rounds
  g.round=Math.ceil((g.turns+Number(g.crowns))/n)
  if(g.crowns&&score(s,s.winner).crowns<(n===2?4:3))throw new Error('Bad ending '+seed)
  return g
}
type Game=ReturnType<typeof play>

if(!isMainThread){
  parentPort!.postMessage(jobs.map(job=>{
    const out:Game[]=[]
    for(let i=workerData.offset;i<job.games;i+=workerData.step)out.push(play(job,i+1))
    return out
  }))
} else {
  const started=performance.now(), step=Math.ceil(availableParallelism()/2)
  const parts=await Promise.all(Array.from({length:step},(_,offset)=>new Promise<Game[][]>((done,fail)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{step,offset}})
    w.on('message',done); w.on('error',fail)
  })))
  const sum=(list:Game[],value:(g:Game)=>number)=>list.reduce((a,g)=>a+value(g),0)
  const pct=(a:number,b:number)=>b?(100*a/b).toFixed(1)+'%':'none'
  const count=(a:number,b:number)=>`${pct(a,b)} (${a}/${b})`
  jobs.forEach((job,j)=>{
    const games=parts.flatMap(p=>p[j]), of=games.length, n=job.players
    const turns=sum(games,g=>g.turns), duels=[2,3,4].map(k=>sum(games,g=>g.duels[k])), fights=sum(games,g=>g.duels.reduce((a,b)=>a+b))
    const crowns=sum(games,g=>+g.crowns), overruns=sum(games,g=>g.overruns)
    const led=games.filter(g=>g.leader>=0), ex=games.flatMap(g=>g.exiles.map(e=>({...e,won:g.winner===e.id})))
    const wins=Array.from({length:n},(_,i)=>pct(games.filter(g=>g.winner===i).length,of)).join('  ')
    const margin=(196*Math.sqrt((n-1)/of)/n).toFixed(1)
    const leader=count(sum(led,g=>+(g.leader===g.winner)),led.length), exiled=pct(sum(games,g=>+(g.exiles.length>0)),of)
    if(j===3)console.log('\nWhat moves the numbers')
    if(j>2){
      console.log(`  ${n} players, ${job.name} (corners ${job.homes}, ${of} games)\n    seats ${wins} ±${margin}, crown wins ${pct(crowns,of)}, half time leader ${pct(sum(led,g=>+(g.leader===g.winner)),led.length)},`
        +` games with exiles ${exiled}, duels a turn ${(fights/turns).toFixed(2)}, overruns a turn ${(overruns/turns).toFixed(2)}, turns with no spot changing hands ${pct(sum(games,g=>g.still),turns)}`)
      return
    }
    const line=(label:string,text:string)=>console.log('  '+label.padEnd(46)+text)
    console.log(`\n${job.name}: ${of} full games, ${turns} turns`)
    line('Won on crowns',count(crowns,of)); line('Ran out of rounds',count(of-crowns,of))
    line('Round it ended in',Array.from({length:8},(_,r)=>`${r+1}: ${pct(games.filter(g=>g.round===r+1).length,of)}`).join('  '))
    line('Wins by seat',`${wins}  ±${margin}`)
    line('Duels a turn',(fights/turns).toFixed(3)); line('Armies in a duel',[2,3,4].map((k,i)=>`${k}: ${count(duels[i],fights)}`).join('  '))
    line('Overruns a turn',`${(overruns/turns).toFixed(3)}, against a single troop ${count(sum(games,g=>g.lone),overruns)}`)
    line('Fights with a rival that skip the mini game',count(overruns,overruns+fights))
    line('Wild spots taken a turn',(sum(games,g=>g.wild)/turns).toFixed(3))
    line('Biggest army wins the duel',count(sum(games,g=>g.biggest[0]),sum(games,g=>g.biggest[1])))
    line('Attacker wins the duel',count(sum(games,g=>g.attacker),fights))
    line('Turns where no spot changes hands',count(sum(games,g=>g.still),turns))
    line('Turns where the player on turn takes nothing',count(sum(games,g=>g.empty),turns))
    line('Leader after round 4 wins',leader)
    line('Games with an exile',exiled); line('Colonies exiled at least once',count(sum(games,g=>new Set(g.exiles.map(e=>e.id)).size),of*n))
    const had=ex.filter(e=>e.turned), back=ex.filter(e=>e.back), later=back.filter(e=>e.kept!==null)
    line('Exiles that got a turn and retook a spot',count(back.length,had.length))
    line('  still held one when their next turn came',count(later.filter(e=>e.kept).length,later.length))
    line('  won the game (any exile)',count(ex.filter(e=>e.won).length,ex.length))
    line('Spots lost to rivals before a first turn',Array.from({length:n},(_,i)=>`seat ${i+1}: ${(sum(games,g=>g.early[i])/of).toFixed(2)}`).join('  '))
  })
  console.log(`\n${((performance.now()-started)/1000).toFixed(0)} seconds on ${step} threads`)
}
