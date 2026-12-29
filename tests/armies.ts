// node tests/armies.ts [seeds per role] [game ...]
// Play both sides of each matchup with the same seeds, without items or perks.
import { games,type GameId } from '../src/sim/games.ts'
import { initDuel,stepDuel } from '../src/sim/mini.ts'

const n=Number(process.argv[2]??1000)
const ids=process.argv.slice(3) as GameId[]
if(!Number.isInteger(n)||n<1)throw new Error('Expected a positive number of seeds')
const pairs=[[5,4],[5,3],[5,2],[5,1],[3,1]]
const rows:{id:GameId;wins:number[]}[]=[]
console.log('Game',...pairs.map(([a,b])=>a+'v'+b),'(% won by the larger army)')
for(const id of ids.length?ids:Object.keys(games) as GameId[]){
  const g=games[id]
  function bigger(more:number,less:number){
    let wins=0
    for(let i=0;i<n;i++)for(const big of [0,1]){
      const seed=(0x18acf021+Math.imul(i,0x9e3779b1))>>>0
      const fs=[0,1].map(j=>({id:String(j),speed:1,power:1,mass:1,shield:0,defender:j===1,
        lives:j===big?more:less,troops:j===big?more:less}))
      const s=initDuel(g,fs,seed)
      while(!g.over(s))stepDuel(g,s,{})
      if(g.result(s).ranking[0]===String(big))wins++
    }
    return 100*wins/(2*n)
  }
  const wins=pairs.map(([a,b])=>bigger(a,b))
  rows.push({id,wins})
  console.log(id,...wins.map(n=>n.toFixed(2)))
}
function median(values:number[]){
  values.sort((a,b)=>a-b)
  return (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2
}
if(!ids.length){
  const medians=pairs.map((_,i)=>median(rows.map(row=>row.wins[i])))
  console.log('Median',...medians.map(n=>n.toFixed(2)))
  for(const {id,wins} of rows)for(const [i,rate] of wins.entries()){
    if(Math.abs(rate-medians[i])<=10)continue
    console.error(id,pairs[i].join('v'),'is more than 10 points from the median')
    process.exitCode=1
  }
}
