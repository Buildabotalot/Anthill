// node tests/wait.ts [matches] [players]
// One screen per colony, including real fights with wild ants. Use scripted
// orders, 15 seconds of planning per turn and full countdowns. Nobody joins
// a fight or skips a countdown. Count available map time, not extra turns.
import { apply,newWorld,tick } from '../src/sim/world.ts'
import { decision } from '../src/sim/bots.ts'
import { HZ,random } from '../src/sim/random.ts'
import { speciesKeys } from '../src/sim/species.ts'

const matches=Number(process.argv[2]??120),players=Number(process.argv[3]??4)
let wild=0,wildTicks=0
let elapsed=0,waiting=0,board=0
for(let i=0;i<matches;i++){
  const seed=i*31+7,draw={seed:Math.imul(seed,0x9e3779b1)>>>0},pool=[...speciesKeys]
  const species=Array.from({length:players},()=>pool.splice(Math.floor(random(draw)*pool.length),1)[0])
  const s=newWorld(seed,players,8,undefined,species)
  s.people=s.order.slice()
  let turn=0
  for(let steps=0;!s.winner;steps++){
    if(steps>3e6)throw Error('Turn did not end')
    if(s.turn!==turn){
      turn=s.turn
      const planning=15*HZ+s.intro
      elapsed+=planning;waiting+=planning*(players-1)
      s.intro=0
    }
    if(!s.battle){
      if(!apply(s,s.active,decision(s)))throw Error('Invalid scripted order')
      continue
    }
    if(s.battle.armies[1].id==='wild'){
      wildTicks++
      if(s.phase==='result'&&s.timer===1)wild++
    }
    const outside=players-s.battle.armies.filter(a=>s.people.includes(a.id)).length
    elapsed++;waiting+=outside
    if(s.phase==='brief'||s.phase==='duel')board+=outside
    tick(s)
  }
}
const seconds=(ticks:number)=>+(ticks/HZ/matches/players).toFixed(1)
console.log({matches,players,matchSeconds:seconds(elapsed*players),secondsPerPlayer:seconds(waiting),
  wildFights:wild,secondsPerWildFight:wild?+(wildTicks/HZ/wild).toFixed(2):0,
  boardSeconds:seconds(board),withoutBoardAccess:seconds(waiting-board)})
