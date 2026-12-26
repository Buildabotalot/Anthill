// node tests/balance.ts 640 [game ...]   PERKS=1 also measures inventory and castes.
// Rotate starts on paired seeds. Measure the army advantage in both roles.
import { games, rotation, type GameId } from '../src/sim/games.ts'
import { initDuel, stepDuel, type Fighter } from '../src/sim/mini.ts'
import { equip, items, kinds, powerUps, useful } from '../src/sim/content.ts'
import { newWorld } from '../src/sim/world.ts'
const n=Number(process.argv[2]??640)
const ids=process.argv.slice(3) as GameId[]
for(const id of ids.length?ids:rotation){
  const game=games[id]
  const source=newWorld(1,2)
  source.battle={game:id,to:'',armies:[],arena:null}
  const wins:Record<string,number>={}
  const modes=['equal','larger','largerDefending']
  if(process.env.PERKS)modes.push(...kinds.map(k=>k.troop),...items.filter(item=>useful(id,item)))
  for(const mode of modes){
    const kind=kinds.findIndex(k=>k.troop===mode)
    let won=0
    for(let i=0;i<n;i++){
      const seed=(0x18acf021+Math.imul(i+Number(process.env.START??0),0x9e3779b1))>>>0
      const fs:Fighter[]=['0','1'].map(id=>{
        const lives=(id==='1'&&mode==='larger'||id==='0'&&mode==='largerDefending')?3:5
        return {id,speed:1,mass:1,power:1,lives,troops:lives,shield:0,defender:id==='1'}
      })
      if(kind>=0){
        source.seed=~seed
        equip(source,{id:'0',from:'',troops:[kind],item:-1},fs[0])
        if(!fs[0].perk)break
      }else if(items.includes(mode)){
        // Isolate the item without also assigning a caste.
        powerUps[mode](fs[0])
      }
      const s=initDuel(game,fs,seed)
      while(!game.over(s))stepDuel(game,s,{})
      if(game.result(s).ranking[0]===(mode==='largerDefending'?'1':'0'))won++
      wins[mode]=won
    }
  }
  const percent=(count:number)=>Math.round(count*1000/n)/10
  const defender=percent(n-wins.equal)
  const fiveVsThree=percent((wins.larger+wins.largerDefending)/2)
  const gain=Object.fromEntries(modes.slice(3).filter(m=>m in wins).map(m=>[m,percent(wins[m]-wins.equal)]))
  console.log(JSON.stringify({id,n,wins,defender,fiveVsThree,gain}))
}
