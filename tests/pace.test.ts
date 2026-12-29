import assert from 'node:assert/strict'
import test from 'node:test'
import {update} from '../src/sim/bots.ts'
import {apply, diveTicks,warnTicks, joinOptions, newWorld, returnTicks, tick, turnTicks, victoryTicks, type World} from '../src/sim/world.ts'

test('solo planning can wait indefinitely and the room clock still expires',()=>{
  const s=newWorld(1,2,5,0)
  for(let i=0;i<5000;i++)update(s,['0'])
  assert.equal(s.remaining,turnTicks)
  assert.equal(s.turn,1)
  for(let i=0;i<turnTicks;i++)update(s,['0','1'])
  assert.equal(s.turn,2)
})
function battle(seed:number,reinforcements=0){
  const s=newWorld(seed,4,8,0)
  s.turn=5;s.phase='march';s.intro=0
  s.posts.g2.troops=[0,0,0,0,0]
  if(reinforcements)s.posts.w5={owner:'1',troops:Array(reinforcements).fill(0),wall:false}
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:4}))
  return s
}
test('a bot fight resolves on the board in about three seconds with the same winner and survivors',()=>{
  for(let seed=0;seed<8;seed++){
    const fast=battle(seed),normal=structuredClone(fast)
    let frames=0
    while(fast.battle&&frames<190){update(fast,['1']);frames++}
    assert.ok(!fast.battle)
    assert.ok(frames<190&&frames>60)
    while(normal.battle)tick(normal)
    assert.deepEqual(fast.last,normal.last)
    assert.deepEqual(fast.posts,normal.posts)
    assert.equal(fast.seed,normal.seed)
  }
})
test('two colonies go directly to the duel and one guard cannot trigger a pile-on',()=>{
  const s=newWorld(7,2,5,0)
  s.turn=5;s.phase='march';s.intro=0;s.people=['0','1']
  s.posts.w2={owner:'1',troops:[1,1],wall:false}
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  assert.equal(s.phase,'dive')
  // Attacking a person puts who, where and how many on the board first.
  assert.equal(s.timer,diveTicks+warnTicks)
  assert.ok(s.battle!.arena)
  assert.equal(battle(12,1).phase,'dive')
})
test('without a pile-on the defender can still choose a power-up during the dive',()=>{
  const s=newWorld(7,2,5,0)
  s.turn=5;s.phase='march';s.intro=0;s.people=['0','1']
  s.posts.w2={owner:'1',troops:[1,1],wall:false}
  s.players[1].items=['Honeydew']
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  assert.equal(s.phase,'dive')
  assert.ok(apply(s,'1',{type:'item',index:0}))
  for(let i=0;i<diveTicks;i++)tick(s)
  assert.equal(s.phase,'brief')
  assert.equal(s.battle!.arena!.ants.find(a=>a.id==='1')!.lives,6)
  assert.equal(s.players[1].items.length,0)
  assert.ok(!apply(s,'1',{type:'item',index:-1}))
})
test('a tunnel to another colony with spare troops opens the full pile-on window',()=>{
  const s=newWorld(9,4,8,0)
  s.turn=5;s.phase='march';s.intro=0
  s.posts.c5={owner:'1',troops:[1,1],wall:false}
  s.tunnels.push(['w2','c5'])
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  assert.deepEqual(joinOptions(s,'1'),['c5'])
  assert.equal(s.timer,360)
})
test('an eligible third colony gets all six seconds to join',()=>{
  const t=battle(13,3)
  const choices=joinOptions(t,'1')
  assert.ok(choices.length)
  for(let i=0;i<359;i++)update(t,['1'])
  assert.equal(t.timer,1)
  assert.ok(apply(t,'1',{type:'join',from:choices[0],to:'w2',count:1}))
  update(t,['1'])
  assert.equal(t.phase,'dive')
  assert.ok(!t.battle!.automatic)
})
test('long bot shopping trips and repeated fights fit within about eight seconds',()=>{
  for(const seed of [1,2,3,4]){
    const s=newWorld(seed)
    let frames=0
    while(!s.winner){
      const turn=s.turn
      update(s,[])
      assert.ok(++frames<=510,'bot exceeded 8.5 seconds on turn '+turn)
      if(s.turn!==turn)frames=0
    }
  }
})
test('the pile-on clock stops once everyone who could join has answered',()=>{
  const s=battle(13,3)
  for(let i=0;i<200;i++)update(s,['1'])
  assert.equal(s.timer,160)
  assert.ok(apply(s,'1',{type:'stay'}))
  assert.deepEqual(joinOptions(s,'1'),[])
  assert.ok(!apply(s,'1',{type:'stay'}))
  // Only bots are left in this one, so it plays out on the map.
  update(s,['1'])
  assert.ok(s.battle!.automatic)
  // With nobody left to ask, it only waits for the bots.
  const t=battle(13,3)
  for(let i=0;i<102;i++)update(t,['0'])
  assert.ok(t.timer<=30)
})
test('only an unchosen, useful item keeps the pile-on open',()=>{
  for(const items of [['Bark shield'],['Bark shield','Honeydew']]){
    const s=battle(13,3)
    s.battle!.game='draw'
    s.players[0].items=[...items]
    s.timer=200
    update(s,['0'])
    if(items.length===2){
      assert.equal(s.timer,199)
      assert.ok(apply(s,'0',{type:'item',index:1}))
      update(s,['0'])
    }
    assert.equal(s.timer,29)
    while(s.phase==='pile')update(s,['0'])
    assert.deepEqual(s.players[0].items,['Bark shield'])
  }
})
test('a new press from each fighter starts the game and moves the result along',()=>{
  const s=newWorld(7,2,5,0),press=(...ids:string[])=>Object.fromEntries(['0','1'].map(id=>[id,{x:0,y:0,a:ids.includes(id)}]))
  s.turn=5;s.phase='march' as World['phase'];s.intro=0
  s.posts.w2={owner:'1',troops:[1,1],wall:false}
  const both=['0','1'];s.people=both
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  while(s.phase==='dive')update(s,both,press('0','1'))
  // Still holding the button from before doesn't count, and one player can't start it alone.
  for(let i=0;i<20;i++)update(s,both,press('0','1'))
  update(s,both,press());update(s,both,press('0'))
  assert.equal(s.phase,'brief')
  update(s,both,press('1'));update(s,both,press())
  assert.equal(s.phase,'duel')
  for(let i=0;i<20000&&s.phase==='duel';i++)update(s,[])
  assert.equal(s.phase,'result')
  const up=s.timer
  for(let i=0;i<50;i++)update(s,both,press(...(i%2?both:[])))
  assert.equal(s.timer,up-50)
  for(let i=0;i<20;i++)update(s,both,press(...(i%2?both:[])))
  assert.ok(s.timer<=returnTicks)
})

test('wild posts still launch a playable fight with shorter clocks and a quick return',()=>{
  const s=newWorld(7,2,5,0)
  s.duels=['crumb'];s.phase='march';s.intro=0;s.people=['0']
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  assert.equal(s.battle?.arena?.short,true)
  assert.ok(s.timer<diveTicks)
  while(String(s.phase)!=='duel')tick(s)
  const arena=s.battle!.arena!
  assert.equal(arena.tick,0)
  while(String(s.phase)==='duel')tick(s)
  assert.equal(arena.tick,12*60)
  assert.ok(s.timer<victoryTicks+returnTicks)
})
test('the rules stay up longer the first time you meet a game, and only then',()=>{
  const s=newWorld(7,2,5,0)
  s.turn=5;s.phase='march';s.intro=0;s.people=['0'];s.duels=['sumo']
  s.posts.w2={owner:'1',troops:[1,1],wall:false}
  const brief=()=>{
    s.phase='march';s.active='0';s.attacks=s.fights=2;s.battle=null;s.posts.g2={owner:'0',troops:[0,0,0],wall:false};s.posts.w2={owner:'1',troops:[1,1],wall:false}
    assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
    while(String(s.phase)==='dive')tick(s)
    const {timer}=s
    while(String(s.phase)==='brief')tick(s)
    return timer
  }
  assert.equal(brief(),8*60)
  assert.ok(brief()<8*60)
})
