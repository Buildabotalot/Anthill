import { games } from '../src/sim/games.ts'
import { newWorld } from '../src/sim/world.ts'
import { update } from '../src/sim/bots.ts'
const n=Number(process.argv[process.argv.indexOf('--games')+1])||200
const seats=[0,0,0,0],byOrder=[0,0,0,0]
let openers=0,finished=0,turns=0,fights=0
const stats=Object.fromEntries(Object.keys(games).map(id=>[id,{wins:0,duels:0}]))
for(let i=1;i<=n;i++){
  const s=newWorld(i)
  for(let t=0;t<500000 && s.phase!=='finished';t++){
    const before=s.phase
    update(s,[])
    if(before==='duel' && s.battle && s.last && s.battle.game && s.battle.arena?.tick && s.phase==='result'){
      fights++
      const armies=[...s.battle.armies].sort((a,b)=>b.troops.length-a.troops.length)
      if(armies[0].troops.length>armies[1].troops.length){
        const row=stats[s.battle.game]
        row.duels++;row.wins+=Number(armies[0].id===s.last.id)
      }
    }
  }
  if(s.winner){seats[+s.winner]++;byOrder[s.order.indexOf(s.winner)]++;openers+=Number(s.winner===s.order[0]);finished++;turns+=s.turn}
  else console.error('Unfinished seed',i)
}
const pct=(a:number,b:number)=>b?(100*a/b).toFixed(1)+'%':'none'
console.log('Finished',finished+'/'+n,'· average turns',(turns/finished).toFixed(2),'· duels/turn',(fights/turns).toFixed(3))
console.log('First movers won',pct(openers,finished))
console.log('Seat wins',seats.map((a,i)=>(i+1)+' = '+a+' ('+pct(a,finished)+')').join(', '))
console.log('Wins by turn order',byOrder.map((v,i)=>(i+1)+' = '+pct(v,finished)).join(', '))
const totals=Object.values(stats).reduce((sum,row)=>({wins:sum.wins+row.wins,duels:sum.duels+row.duels}),{wins:0,duels:0})
const byGame=Object.entries(stats).map(([id,row])=>id+' '+pct(row.wins,row.duels))
console.log('Unique largest army wins',pct(totals.wins,totals.duels),'('+totals.wins+'/'+totals.duels+') · '+byGame.join(' · '))
if(finished!==n)process.exitCode=1
