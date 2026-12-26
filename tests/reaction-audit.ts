// node tests/reaction-audit.ts [matches per seat] [game ...]
// A repeatable input proxy, not human play. Respond to visible cues in 15 ticks.
// Steering and aim use the same decisions as the bot with 15 ticks of latency.
import { games, type GameId } from '../src/sim/games.ts'
import { alive,idle,stepDuel,type Arena,type Input } from '../src/sim/mini.ts'
import { rhythmCue } from '../src/client/rhythm.ts'
import { type Sprint } from '../src/sim/minigames/sprint.ts'
import { cueFor,type Tug } from '../src/sim/minigames/tug.ts'
import type { Draw } from '../src/sim/minigames/draw.ts'
import { reversalWarning,type Twig } from '../src/sim/minigames/twig.ts'
import type { Hose } from '../src/sim/minigames/hose.ts'

function observe(id:GameId,s:Arena,seat:string):Input{
  const p=s.ants.find(a=>a.id===seat)!
  if(!alive(p)||s.round?.rest||s.round?.ready)return idle
  const tap=(a:boolean)=>({x:0,y:0,a})
  switch(id){
    case 'draw':return tap(s.tick>=(s as Draw).dropAt)
    case 'sprint':return tap(!!(s as Sprint).cue&&rhythmCue(s.tick-(s as Sprint).cue-16))
    case 'tug':return tap(!!cueFor(s as Tug,seat)&&rhythmCue(s.tick-cueFor(s as Tug,seat)-16))
    case 'snail':return tap(!p.cooldown&&!p.stun)
    case 'twig':{
      const log=s as Twig
      const reversing=log.reverse-s.tick+s.round!.began<reversalWarning
      return {x:0,y:log.sign*(reversing?1:-1),a:reversing}
    }
    case 'hose':{
      const h=s as Hose
      const angle=(Math.atan2(p.y,p.x)-h.angle)*h.direction
      const gap=angle-Math.floor(angle/Math.PI)*Math.PI
      return tap(gap<h.rate*33)
    }
    case 'jump':return tap(!!(s as import('../src/sim/minigames/jump.ts').Jump).flash)
    default:return games[id].bot(s,seat)
  }
}

const n=Number(process.argv[2]??50)
for(const id of (process.argv.length>3?process.argv.slice(3):Object.keys(games)) as GameId[]){
  let wins=0,ties=0
  const game=games[id]
  for(let i=0;i<n;i++)for(const seat of ['0','1']){
    const s=game.init(['0','1'].map(id=>({id,lives:5,speed:1,power:1,shield:0,defender:+id===i%2})),1000+i*7919)
    const actions:Input[]=[]
    while(!game.over(s)){
      if(s.tick>7200)throw Error(id+' failed to finish')
      actions.push(observe(id,s,seat))
      stepDuel(game,s,{[seat]:actions.length>=15?actions.shift()!:idle})
    }
    if(game.result(s).ranking[0]===seat)wins++
    if(s.scores&&s.scores[0]===s.scores[1])ties++
  }
  console.log(id,wins+'/'+(n*2),'wins at 250 ms,',ties,'score ties')
}
