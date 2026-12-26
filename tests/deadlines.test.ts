import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { initDuel, stepDuel } from '../src/sim/mini.ts'

const fighters=Array.from({length:4},(_,i)=>({
  id:String(i), lives:5, speed:1, power:1, shield:0, defender:i===1
}))
for(const game of Object.values(games))test(game.name+' ends even on repeated identical inputs',()=>{
  for(const count of [2,3,4])for(const mode of ['mash','idle','hold']){
    const fs=fighters.slice(0,count)
    const s=initDuel(game,fs,42)
    const button={x:0,y:0,a:false}
    const inputs=Object.fromEntries(fs.map(p=>[p.id,button]))
    const deadline=Math.round((game.seconds+(game.overtime??0))*60)
    assert.ok(deadline<=3600)
    while(s.tick<deadline&&!game.over(s)){
      button.a=mode==='hold'||mode==='mash'&&s.tick%6===0
      stepDuel(game,s,inputs)
    }
    assert.ok(game.over(s),count+' '+mode+' still playing at '+deadline)
    assert.deepEqual(game.result(s).ranking.sort(),fs.map(p=>p.id))
  }
})
