// node tests/rivals.ts hot [seeds] [wild]
// Run fixed plans from both seats and check short fights against the full clock.
import { idle,initDuel,stepDuel,stick,type Arena } from '../src/sim/mini.ts'
import { games,type GameId } from '../src/sim/games.ts'
import type { Seed } from '../src/sim/minigames/hot.ts'

const game=games[process.argv[2] as GameId]
const n=Number(process.argv[3]??500)
function start(i:number,attack=5,defend=5,short=false){
  return initDuel(game,[attack,defend].map((lives,j)=>({
    id:j&&short?'wild':String(j),lives,speed:1,power:1,shield:0,defender:j===1
  })),(0x18acf021+Math.imul(i,0x9e3779b1))>>>0)
}
const plans=['idle','circle','press','counter'] as const
function script(s:Arena,id:string,plan:typeof plans[number]){
  if(plan==='idle')return idle
  if(plan==='press')return stick(0,0,s.tick%2===0)
  const p=s.ants.find(a=>a.id===id)!,q=s.ants.find(a=>a!==p)!
  if(plan==='circle')return stick(-p.y,p.x)
  const dx=q.x-p.x,dy=q.y-p.y,d=Math.hypot(dx,dy)
  // Lead the runner by a third of a second, then spiral away.
  if(game.id==='hot')return (s as Seed).holder===id
    ?stick(dx+q.vx*.33,dy+q.vy*.33,d<4&&!p.cooldown)
    :stick(-p.y-.3*dx,p.x-.3*dy,d<3&&!p.cooldown)
  // Rush straight in and tap just before reaching the target.
  if(game.id==='pincer')return stick(dx,dy,d<=3.15&&!p.buffer)
  // Harvest the rim and sweep through the middle on each dash.
  if(game.id==='scent'){
    const r=Math.hypot(p.x,p.y)
    const radial=!p.cooldown?-9:6.45-r
    return stick(-p.y*.36+p.x*radial,p.x*.36+p.y*radial,!p.cooldown)
  }
  throw new Error('No counter for '+game.id)
}
for(const plan of plans){
  let wins=0
  for(let i=0;i<n;i++)for(const id of ['0','1']){
    const s=start(i)
    while(!game.over(s))stepDuel(game,s,{[id]:script(s,id,plan)})
    wins+=Number(game.result(s).ranking[0]===id)
  }
  const pct=100*wins/(2*n)
  console.log(plan,wins,'of',2*n,pct.toFixed(1)+'%')
  if(plan==='counter'?pct>70:pct>=15)process.exitCode=1
}
if(process.argv.includes('wild')){
  for(let a=1;a<=5;a++)for(let b=1;b<=4;b++){
    const [full,short]=[false,true].map(quick=>{
      let wins=0
      for(let i=0;i<n;i++){
        const s=start(i,a,b,quick)
        while(!game.over(s))stepDuel(game,s,{})
        wins+=Number(game.result(s).ranking[0]==='0')
      }
      return wins
    })
    console.log(a+'v'+b,'full',full,'wild',short,'of',n,'gap',((short-full)*100/n).toFixed(1))
    if(Math.abs(short-full)*100>8*n)process.exitCode=1
  }
}
