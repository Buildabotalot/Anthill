// Supplement docs/audit/duels.ts for games where nobody loses lives.
// node tests/score-audit.ts [game] [matches]
import { games, type GameId } from '../src/sim/games.ts'
import { stepDuel, stick, type Input } from '../src/sim/mini.ts'
import { HZ } from '../src/sim/random.ts'

const n=Number(process.argv[3]??1000)
function audit(id:GameId,highest=false){
  let first=0,tied=0,comebacks=0,changes=0,defended=0,total=0
  const game=games[id]
  for(let i=0;i<n;i++){
    const s=game.init([0,1].map(j=>({id:String(j),speed:1,power:1,lives:5,shield:0,defender:j===i%2})),1000+i*7919)
    if(!s.scores)throw Error('Expected a score game')
    let lead=0
    const behind=[false,false]
    while(!game.over(s)){
      const inputs:Record<string,Input>={}
      if(highest&&'prizes' in s){
        const x=(s.prizes as number[]).indexOf(3)-1
        inputs[0]=stick(x,x===0?-1:0)
      }
      stepDuel(game,s,inputs)
      const now=Math.sign(s.scores[0]-s.scores[1])
      if(now){
        behind[now>0?1:0]=true
        if(lead&&lead!==now)changes++
        lead=now
      }
    }
    const winner=Number(game.result(s).ranking[0])
    total+=s.tick
    if(!winner)first++
    if(winner===i%2)defended++
    if(behind[winner])comebacks++
    if(s.scores[0]===s.scores[1])tied++
  }
  const pct=(k:number)=>(100*k/n).toFixed(1)+'%'
  console.log(game.name,highest?'always pick 3':'equal bots',n,'games', (total/HZ/n).toFixed(1)+' s',
    'first seat',pct(first),'defender',pct(defended),'ties',pct(tied),'comebacks',pct(comebacks),'lead changes',(changes/n).toFixed(2))
}
for(const id of (process.argv[2]?[process.argv[2]]:['tunnels','toss']) as GameId[]){
  audit(id)
  if(id==='tunnels')audit(id,true)
}
