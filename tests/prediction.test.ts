import test from 'node:test'
import assert from 'node:assert/strict'
import { Prediction } from '../src/client/prediction.ts'
import { games } from '../src/sim/games.ts'
import { release } from '../src/sim/physics.ts'
import { DT } from '../src/sim/random.ts'
import { idle } from '../src/sim/mini.ts'

for(const id of ['sumo','cookie'] as const){
  test(id+' responds within two frames and reconciles with 120 ms of input delay',()=>{
    const game=games[id], predictor=new Prediction()
    const authority=game.init(['0','1'].map(id=>({id,lives:5,power:1,speed:1,shield:0})),17)
    const delay=Math.ceil(.120/DT)
    const inputs=Array.from({length:36},(_,i)=>({'0':i<12?{x:1,y:0,a:i===5}:idle,'1':idle}))
    predictor.reconcile(id,authority,0)
    const start=authority.ants[0].x
    for(let i=0;i<inputs.length;i++){
      if(i>=delay){
        game.step(authority,inputs[i-delay],DT)
        if(i%3===0)predictor.reconcile(id,authority,i-delay+1)
      }
      const estimated=predictor.advance(100+i*1000*DT,inputs[i])!
      if(i===1){
        assert.equal(authority.ants[0].x,start)
        assert.ok(estimated.ants[0].x>start)
      }
      if(i===7)assert.ok(estimated.ants[0].cooldown)
    }
    for(const input of inputs.slice(-delay))game.step(authority,input,DT)
    predictor.reconcile(id,authority,predictor.sequence)
    const restored=predictor.advance(100+35*1000*DT,inputs[35])!
    assert.deepEqual(restored,authority)
    predictor.reset()
    release(authority)
  })
}

test('prediction resumes an airborne roll from a room snapshot and resets it on landing',()=>{
  const game=games.sumo,predictor=new Prediction()
  const s=game.init(['0','1'].map(id=>({id,lives:5,power:1,speed:1,shield:0})),21)
  const [p,q]=s.ants
  p.x=6.97;p.y=0;q.x=-4;q.y=0
  const controls={'0':{x:1,y:0,a:false},'1':idle}
  for(let tick=0;tick<16;tick++)game.step(s,controls,DT)
  assert.ok(p.falling&&p.tilt&&p.spin)
  predictor.reconcile('sumo',JSON.parse(JSON.stringify(s)),0)
  for(let i=0;i<32;i++){
    game.step(s,controls,DT)
    const estimate=predictor.advance(100+i*1000*DT,controls)!.ants[0]
    assert.equal(estimate.lives,p.lives)
    assert.equal(estimate.falling,p.falling)
    assert.deepEqual(estimate.tilt,p.tilt)
    assert.equal(estimate.height,p.height)
  }
  assert.equal(p.lives,4)
  assert.equal(p.tilt,null)
  predictor.reset()
  release(s)
})
