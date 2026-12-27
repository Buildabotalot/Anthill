import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { beats,type Sprint } from '../src/sim/minigames/sprint.ts'
import { cueFor,exchanges,type Tug } from '../src/sim/minigames/tug.ts'
import { cross, hoop, hoops } from '../src/sim/minigames/hoops.ts'
import { DT } from '../src/sim/random.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))
for(const id of ['sprint','tug'] as const)test(id+' gives a quarter-second reaction full credit on every cue',async()=>{
  const {rhythmCue}=await import('../src/client/rhythm.ts')
  const g=games[id],s=g.init(pair,91)
  let last=false,tap=-1,count=0
  while(!g.over(s)){
    const t=s.tick
    const cue=id==='sprint'?(s as Sprint).cue:cueFor(s as Tug,'0')
    const visible=!!cue&&rhythmCue(t-cue-16)
    if(visible&&!last)tap=t+15
    last=visible
    const press=t+1===tap
    const score=s.scores![0]
    // Match the player so all signals remain necessary.
    const other=id==='sprint'?(s as Sprint).cue:cueFor(s as Tug,'1')
    g.step(s,{0:{x:0,y:0,a:press},1:{x:0,y:0,a:!!other&&s.tick===other+15}},DT)
    if(press){
      count++
      assert.equal(s.scores![0]-score,3,'cue '+count)
    }
  }
  assert.equal(count,id==='sprint'?beats:exchanges)
})

test('hoop feedback uses the basket position at the crossing and stays until the next shot',()=>{
  for(const [x,y,expected] of [[0,2,'short'],[0,-2,'long'],[-2,0,'left'],[2,0,'right'],[0,0,'']] as const){
    const s=hoops.init(pair,13),target=hoop(s,cross),n=s.nuts[0]
    Object.assign(n,{x:target.x+x,y:target.y+y,age:0})
    while(s.tick<cross-1)hoops.step(s,{},DT)
    assert.equal(n.miss,'')
    while(s.tick<100)hoops.step(s,{},DT)
    assert.equal(n.miss,expected)
    assert.equal(n.made,expected?0:3)
  }
})

for(const id of ['sprint','tug'] as const)test(id+' resolves equal strides by timing the whole match',()=>{
  const g=games[id],s=g.init([pair[0],{...pair[1],defender:true}],31)
  while(!g.over(s)){
    const keys=s.ants.map(p=>{
      const cue=id==='sprint'?(s as Sprint).cue:cueFor(s as Tug,p.id)
      return {x:0,y:0,a:!!cue&&s.tick+1===cue+(p.defender?19:16)}
    })
    g.step(s,{0:keys[0],1:keys[1]},DT)
  }
  assert.equal(s.timingWinner,'0')
  assert.equal(g.result(s).ranking[0],'0')
  assert.equal(s.scores![0],s.scores![1]+1)
})

test('a shield saves one weak Tug reply regardless of which exchange it lands on',()=>{
  const game=games.tug
  const s=game.init(pair,17) as Tug
  const responder=s.ants[0]
  responder.shield=1
  let replies=0
  while(s.exchange<6&&!game.over(s)){
    const reply=s.answer&&s.tick+1===s.answer+24&&s.exchange%2===1
    const before=s.scores![responder.id]
    game.step(s,reply?{[responder.id]:{x:0,y:0,a:true}}:{},DT)
    if(reply){
      assert.equal(s.scores![responder.id]-before,++replies===1?2:1)
      assert.equal(responder.shield,0)
    }
  }
  assert.equal(replies,3)
})

for(const id of ['sprint','tug'] as const)test(id+' counts exact hits before total error on equal scores',()=>{
  const game=games[id],s=game.init(pair,13)
  let exact=0
  while(!game.over(s)){
    const keys=s.ants.map(p=>{
      const cue=id==='sprint'?(s as Sprint).cue:cueFor(s as Tug,p.id)
      const error=p.id==='1'?1:exact===0?0:4
      const tap=!!cue&&s.tick+1===cue+16+error
      if(tap&&error===0)exact++
      return {x:0,y:0,a:tap}
    })
    game.step(s,{0:keys[0],1:keys[1]},DT)
  }
  assert.equal(s.ants[0].exactBeats,1)
  assert.ok(s.ants[0].precision!<s.ants[1].precision!)
  assert.equal(s.timingWinner,'0')
})
