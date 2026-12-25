// This exact replay runs in Node and in the browser bundle.
import { games, type GameId } from '../src/sim/games.ts'
import { stepDuel } from '../src/sim/mini.ts'
import { release } from '../src/sim/physics.ts'

export function replay(){
  const frames:string[]=[]
  for(const id of Object.keys(games) as GameId[]){
    const game=games[id]
    const ants=[0,1,2,3].map(i=>({id:String(i),lives:5,shield:0,speed:1,power:1,defender:i===0}))
    const s=game.init(ants,83)
    try{
      for(const tile of s.tiles)tile.breaks=33
      const end=id==='cookie'?100:600
      for(let k=0;k<end;k++){
        stepDuel(game,s,{})
        if([20,32,33,39,55,80,100,160,320,471,599].includes(s.tick))frames.push(JSON.stringify({id,tick:s.tick,s}))
      }
    }finally{release(s)}
  }
  return frames
}
