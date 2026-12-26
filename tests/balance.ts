// node tests/balance.ts 640 [game ...]   PERKS=1 also measures inventory and castes.
// Rotate the starting positions on paired seeds, leaving the attacker in seat zero.
import { games, rotation, type GameId } from '../src/sim/games.ts'
import { initDuel, stepDuel, type Fighter } from '../src/sim/mini.ts'
import { equip, items, kinds, useful } from '../src/sim/content.ts'
import type { World } from '../src/sim/world.ts'
const n=Number(process.argv[2]??640)
const ids=process.argv.slice(3) as GameId[]
for(const id of ids.length?ids:rotation){
  const game=games[id]
  const wins:Record<string,number>={}
  const modes=['equal','larger']
  if(process.env.PERKS)modes.push(...kinds.map(k=>k.troop),...items.filter(item=>useful(id,item)))
  for(const mode of modes){
    let won=0
    for(let i=0;i<n;i++){
      const seed=(0x18acf021+Math.imul(i+Number(process.env.START??0),0x9e3779b1))>>>0
      const fs:Fighter[]=['0','1'].map(id=>{
        const lives=id==='1'&&mode==='larger'?3:5
        return {id,speed:1,mass:1,power:1,lives,troops:lives,shield:0,defender:id==='1'}
      })
      const kind=kinds.findIndex(k=>k.troop===mode)
      if(kind>=0||items.includes(mode)){
        const source={seed:~seed,players:[{items:[mode]}],battle:{game:id}} as World
        equip(source,{id:'0',from:'',troops:[kind<0?1:kind],item:kind<0?0:-1},fs[0])
        if(kind<0)Object.assign(fs[0],{speed:1,mass:1})
        if(kind>=0&&!fs[0].perk)break
      }
      const s=initDuel(game,fs,seed)
      while(!game.over(s))stepDuel(game,s,{})
      if(game.result(s).ranking[0]==='0')won++
      wins[mode]=won
    }
  }
  console.log(JSON.stringify({id,n,wins}))
}
