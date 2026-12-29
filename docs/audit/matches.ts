// Plays whole matches between bots, real mini games included, and prints whether they were fair and close.
// Run: node docs/audit/matches.ts [matches] [players] [rounds] [one]. With "one", a planning bot faces rivals without a plan.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'
import { newWorld, own, score, standings } from '../../src/sim/world.ts'
import { corners } from '../../src/sim/board.ts'
import { update } from '../../src/sim/bots.ts'
import { plans } from '../../src/sim/plan.ts'
import { speciesKeys, type Species } from '../../src/sim/species.ts'
import { random } from '../../src/sim/random.ts'

interface Match { between:boolean; seat:number; plan:number; plans:number[]; crowns:boolean; rounds:number; leader:string; winner:string; gap:number; duels:number; minutes:number; idle:number; changes:number; games:number; out:boolean; species:Species[] }
function play(seed:number,players:number,rounds:number,one:boolean):Match{
  const draw={seed:Math.imul(seed,0x9e3779b1)>>>0},pool=[...speciesKeys],species=Array.from({length:players},()=>pool.splice(Math.floor(random(draw)*pool.length),1)[0])
  const s=newWorld(seed,players,rounds,undefined,species),seen=new Set<string>()
  if(one)s.brains=s.brains.map((b,i)=>i===seed%players?b:-1)
  const m:Match={between:false,seat:0,plan:0,plans:s.brains.slice(),crowns:false,rounds:0,leader:'',winner:'',gap:0,duels:0,minutes:0,idle:0,changes:0,games:0,out:false,species}
  let turn=0,ahead='',phase=''
  for(let steps=0;s.phase!=='finished';steps++){
    if(steps>3e6)throw new Error('Match never ends: seed '+seed)
    if(s.turn!==turn){
      if(turn&&!s.report?.taken)m.idle++
      turn=s.turn
      const first=standings(s)[0].id
      if(turn===players*rounds/2+1)m.leader=first
      if(ahead&&first!==ahead)m.changes++
      ahead=first
      if(!own(s,s.active).length)m.out=true
    }
    if(['dive','brief','result','pile'].includes(s.phase))s.timer=Math.min(s.timer,s.phase==='pile'?260:1)
    s.intro=0;s.botDelay=Math.min(1,s.botDelay)
    update(s,[])
    if(s.phase==='duel'&&phase!=='duel'){m.duels++;seen.add(s.battle!.game!)}
    if(s.phase==='result'&&phase!=='result')m.minutes+=s.battle!.arena!.tick/3600
    phase=s.phase
  }
  const rows=standings(s)
  // With three colonies, the one across from the empty corner has a rival on both sides.
  const empty=corners.findIndex(c=>!s.players.some(p=>p.home===c))
  m.between=players===3&&s.players[+s.winner].home===corners[(empty+2)%4]
  m.winner=s.winner;m.seat=s.order.indexOf(s.winner);m.plan=s.brains[+s.winner];m.rounds=Math.ceil(turn/players)
  m.crowns=s.turn<players*rounds||score(s,s.winner).crowns>=(players===2?4:3);m.gap=rows[0].points-rows[1].points;m.games=seen.size
  return m
}
const [count=120,players=4,rounds=8]=process.argv.slice(2,5).map(Number),one=process.argv[5]==='one',threads=4
if(!isMainThread){
  const out:Match[]=[]
  for(let i=workerData;i<count;i+=threads)out.push(play(i*31+7,players,rounds,one))
  parentPort!.postMessage(out)
}else{
  const all=(await Promise.all(Array.from({length:threads},(_,i)=>new Promise<Match[]>((done,fail)=>
    new Worker(new URL(import.meta.url),{workerData:i,argv:process.argv.slice(2)}).on('message',done).on('error',fail))))).flat()
  const pct=(n:number,of=all.length)=>of?Math.round(100*n/of)+'%':'none',sum=(f:(m:Match)=>number)=>all.reduce((n,m)=>n+f(m),0),mean=(f:(m:Match)=>number)=>(sum(f)/all.length).toFixed(1)
  const half=all.filter(m=>m.leader),margin=Math.round(196*Math.sqrt((players-1)/all.length)/players)
  console.log(`${players} players, ${all.length} matches of ${rounds} rounds`)
  console.log('  Wins by turn order          '+Array.from({length:players},(_,i)=>pct(all.filter(m=>m.seat===i).length)).join('  ')+`   (give or take ${margin})`)
  if(players===3)console.log('  The colony in the middle    '+pct(all.filter(m=>m.between).length))
  if(one)console.log('  The bot with a plan wins    '+pct(all.filter(m=>m.plan>=0).length)+', a fair share is '+pct(1,players))
  else plans.forEach((p,i)=>console.log('  '+p.name.padEnd(28)+pct(all.filter(m=>m.plan===i).length,all.filter(m=>m.plans.includes(i)).length)))
  console.log('  Wins by species             '+speciesKeys.map(k=>k+' '+pct(all.filter(m=>m.species[+m.winner]===k).length,all.filter(m=>m.species.includes(k)).length)).join('  '))
  console.log('  Leader at half time wins    '+pct(half.filter(m=>m.leader===m.winner).length,half.length))
  console.log('  Won on crowns               '+pct(all.filter(m=>m.crowns).length)+', points between first and second '+mean(m=>m.gap))
  console.log('  Changes of leader           '+mean(m=>m.changes)+', rounds '+mean(m=>m.rounds)+', turns that took nothing '+pct(sum(m=>m.idle),sum(m=>m.rounds*players)))
  console.log('  Mini games                  '+mean(m=>m.duels)+' a match, '+mean(m=>m.games)+' different ones, '+mean(m=>m.minutes)+' minutes of play')
  console.log('  Matches where a colony lost every spot '+pct(all.filter(m=>m.out).length))
}
