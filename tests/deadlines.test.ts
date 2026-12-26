import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { initDuel, stepDuel } from '../src/sim/mini.ts'
import { HZ } from '../src/sim/random.ts'

const modes=['idle','hold','mash','alternate'] as const
const rosters=[[5,5],[2,5],[5,2],[5,4,3],[5,5,5,5]]

test('every game ends within 2 minutes',async t=>{
  for(const game of Object.values(games))await t.test(game.name,()=>{
    const deadline=Math.round((game.seconds+(game.overtime??0))*HZ)
    assert.ok(deadline<=60*HZ,game.name)
    for(const mode of modes){
      function check(lives:number[],shield:number,seed:number,firstTap=6){
        const fighters=lives.map((n,i)=>({
          id:String(i),lives:n,troops:n,speed:1,power:1,mass:1,shield,defender:i===1
        }))
        const buttons=fighters.map(()=>({x:0,y:0,a:false}))
        const inputs=Object.fromEntries(buttons.map((v,i)=>[i,v]))
        const s=initDuel(game,fighters,seed)
        // Count calls independently so a frozen game clock also fails.
        let steps=0
        while(steps<deadline&&!game.over(s)){
          const beat=(++steps+6-firstTap)%6
          for(const [i,v] of buttons.entries()){
            // The first two players trade taps three ticks apart. Others watch.
            v.a=mode==='hold'||mode==='mash'&&beat===0||mode==='alternate'&&beat===3*i
          }
          stepDuel(game,s,inputs)
        }
        const label=[game.name,mode,lives,'shield',shield,'seed',seed].join(' ')
        assert.ok(steps<120*HZ&&game.over(s),label+' still running at '+steps)
        assert.deepEqual(game.result(s).ranking.sort(),fighters.map(p=>p.id),label)
      }
      // Keep the original equal-life fixtures, including a tap on tick one.
      for(const count of [2,3,4])check(Array(count).fill(5),0,42,1)
      // Always run both known stalls through the full review matrix.
      if(game===games.sumo||game===games.draw||process.env.FULL_DEADLINES){
        for(const lives of rosters)for(const shield of [0,1])for(const seed of [991,1982]){
          check(lives,shield,seed)
        }
      }
    }
  })
})
