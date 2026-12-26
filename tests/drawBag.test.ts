import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enabledGames,rotation } from '../src/sim/games.ts'
import { apply,newWorld } from '../src/sim/world.ts'
import { release } from '../src/sim/physics.ts'

for(const pool of [rotation,enabledGames(['race']),rotation.slice(0,2),rotation.slice(0,1)]){
  test('draws every game before refilling a bag of '+pool.length,()=>{
    const s=newWorld(19,2,8,0)
    s.people=['0','1'];s.duels=pool;s.turn=5
    for(let bag=0;bag<6;bag++){
      const seen=[]
      for(let i=0;i<pool.length;i++){
        const last=s.previous
        s.phase='march';s.attacks=1;s.fights=1;s.battle=null
        s.posts.p4={owner:'0',troops:[0,1,1],wall:false}
        s.posts.p6={owner:'1',troops:[1,1],wall:false}
        assert.ok(apply(s,'0',{type:'march',from:'p4',to:'p6',count:2}))
        const battle=(s as ReturnType<typeof newWorld>).battle!
        if(pool.length>1)assert.notEqual(battle.game,last)
        seen.push(battle.game)
        release(battle.arena!)
      }
      assert.deepEqual(seen.sort(),[...pool].sort())
    }
  })
}
