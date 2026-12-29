// node tests/armies.ts [seeds per role] [game ...]
// Play both sides of each matchup with the same seeds, without items or perks.
import { games,type GameId } from '../src/sim/games.ts'
import { initDuel,stepDuel } from '../src/sim/mini.ts'

const n=Number(process.argv[2]??1000)
const ids=process.argv.slice(3) as GameId[]
if(!Number.isInteger(n)||n<1)throw new Error('Expected a positive number of seeds')
const rows=[]
console.log('Game, 5 vs 1, 3 vs 1 (% won by the larger army)')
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
  const row={id,five:bigger(5,1),three:bigger(3,1)}
  rows.push(row)
  console.log(id,row.five.toFixed(2),row.three.toFixed(2))
}
function median(values:number[]){
  values.sort((a,b)=>a-b)
  return (values[Math.floor((values.length-1)/2)]+values[Math.floor(values.length/2)])/2
}
if(!ids.length){
  const five=median(rows.map(r=>r.five)),three=median(rows.map(r=>r.three))
  console.log('Median',five.toFixed(2),three.toFixed(2))
  for(const row of rows)if(Math.abs(row.five-five)>10||Math.abs(row.three-three)>10){
    console.error(row.id,'is more than 10 points from the median')
    process.exitCode=1
  }
}
