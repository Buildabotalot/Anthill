import test from 'node:test'
import assert from 'node:assert/strict'
import { Rooms,peer } from '../src/server/rooms.ts'
import { Delay, visibleArena } from '../src/server/reactions.ts'
import { games, type GameId } from '../src/sim/games.ts'
import type { Draw } from '../src/sim/minigames/draw.ts'

function match(id:GameId,delays:number[],seed=91){
  const hub=new Rooms()
  let wire=''
  const players=[peer(m=>wire=m),peer(()=>{})]
  const send=(seat:number,m:object)=>hub.receive(players[seat],JSON.stringify(m))
  send(0,{type:'host',max:2,rounds:5,seats:[{id:'0'}]})
  send(1,{type:'join',code:players[0].code,seats:[{id:'1'}]})
  send(0,{type:'start'})
  const room=hub.rooms.get(players[0].code)!,s=room.game!
  s.intro=0;s.phase='duel'
  const fs=delays.map((d,i)=>{
    players[i].delay.measure(d*1000/60)
    return {id:String(i),speed:1,power:1,shield:0,lives:5,defender:i===1}
  })
  const arena=games[id].init(fs,seed)
  s.battle={game:id,to:'p6',arena,armies:fs.map(p=>({id:p.id,from:p.defender?'p6':'p4',troops:[1,1,1,1,1],item:-1}))}
  hub.publish(room)
  return {hub,s,arena,read:()=>JSON.parse(wire).world.battle.arena,
    press:(seat:number,a:boolean)=>send(seat,{type:'input',id:String(seat),delay:99,value:{x:0,y:0,a,delay:99}})}
}

test('measured round trip credit is bounded and ignores a transient stall',()=>{
  const d=new Delay()
  d.measure(600)
  assert.equal(d.ticks,9)
  d.measure(51);d.measure(300)
  assert.equal(d.ticks,3)
})

test('rooms hide future signals through every reset and grade equal reactions the same either way',()=>{
  for(const lag of [1,3,6,9])for(const delays of [[0,lag],[lag,0]]){
    const {hub,s,arena,read,press}=match('draw',delays)
    let seen=-1,signals=0
    const d=arena as Draw
    while(s.phase==='duel'&&arena.tick<1200){
      const packet=read()
      assert.ok(!('seed' in packet||'strikes' in packet||'delay' in packet))
      if(packet.round.began===d.round!.began&&packet.tick<d.dropAt)assert.ok(!('dropAt' in packet))
      if(packet.dropAt!==undefined&&!packet.round.rest&&seen<0){seen=arena.tick;signals++}
      if(packet.round.rest)seen=-1
      delays.forEach((delay,i)=>press(i,seen>=0&&arena.tick===seen+15+delay))
      hub.step()
    }
    assert.equal(s.last?.id,'1')
    // Slow signals can run the clock down far enough that the last rounds can't matter.
    if(arena.clinched)assert.ok(arena.round!.rest||arena.round!.ready)
    else{
      assert.equal(signals,10)
      assert.deepEqual(arena.ants.map(p=>p.lives),[0,5])
    }
  }
})

test('the room withholds reversal, glow and runway schedules without changing the host',()=>{
  for(const id of ['twig','snail','jump','hose'] as const){
    const {arena,read}=match(id,[0,0])
    const before=structuredClone(arena),snap=read()
    assert.ok(!('seed' in snap||'reverse' in snap||'waits' in snap||'next' in snap||'surge' in snap))
    if(id==='snail')assert.equal(snap.ants[0].cooldown,1)
    if(id==='jump')assert.ok(!('edge' in snap.runs[0]))
    visibleArena(id,arena)
    assert.deepEqual(arena,before)
  }
})

test('equal taps on the same visible pulse score equally across connections',()=>{
  for(const delays of [[0,6],[6,0]]){
    const {hub,read,arena,press}=match('sprint',delays)
    while(!read().cue)hub.step()
    const first=read().cue+16
    while(arena.tick<first+10){
      delays.forEach((delay,i)=>press(i,arena.tick===first+delay-1))
      hub.step()
    }
    assert.equal(read().scores[0],3)
    assert.equal(arena.scores![1],3)
  }
})

test('a false start cannot reveal the runway signal through the flight path',async()=>{
  const {jump}=await import('../src/sim/minigames/jump.ts')
  const {DT}=await import('../src/sim/random.ts')
  const fs=['0','1'].map(id=>({id,lives:5,power:1,speed:1,shield:0}))
  const trials=[50,77].map(edge=>{
    const s=jump.init(fs,71)
    for(const r of s.runs)r.edge=edge
    return s
  })
  for(let t=1;t<30;t++){
    for(const s of trials)jump.step(s,{0:{x:0,y:0,a:t===6}},DT)
    assert.deepEqual(visibleArena('jump',trials[0]),visibleArena('jump',trials[1]))
  }
})

test('two idle Sumo players and two early Quick Draw players reach the room result',()=>{
  // Both idle ants used to leave the cap together on every round of seed 10.
  for(const id of ['sumo','draw'] as const){
    const {hub,s,press}=match(id,[0,0],10)
    const deadline=id==='sumo'?3600:1200
    for(let t=1;t<=deadline&&s.phase==='duel';t++){
      if(id==='draw'){
        press(0,t%6===0)
        press(1,t%6===0)
      }
      hub.step()
    }
    assert.equal(s.phase,'result',id)
    assert.ok(s.last,id)
  }
})

test('only a fighter with unstable delay blocks timing games and deferred games remain in the bag',()=>{
  for(const [samples,remote,expected] of [
    [[100,149],true,'draw'],[[100,150],true,'crumb'],[[151],true,'crumb'],[[151],false,'draw']
  ] as const){
    const hub=new Rooms(),a=peer(()=>{}),b=peer(()=>{})
    hub.receive(a,JSON.stringify({type:'host',max:2,rounds:5,seats:[{id:'0'}]}))
    hub.receive(b,JSON.stringify({type:'join',code:a.code,seats:[{id:'1'}]}))
    hub.receive(a,JSON.stringify({type:'start'}))
    const s=hub.rooms.get(a.code)!.game!
    for(const ms of samples)b.delay.measure(ms)
    s.people=['0','1'];s.active='0';s.phase='march';s.intro=0
    s.bag=['draw'];s.duels=['draw','crumb']
    s.posts.p4={owner:'0',troops:[0,0,0],wall:false}
    s.posts.p6={owner:remote?'1':'',troops:[1],wall:false}
    hub.receive(a,JSON.stringify({type:'action',turn:s.turn,phase:s.phase,id:'0',action:{type:'march',from:'p4',to:'p6',count:2}}))
    assert.equal(s.battle?.game,expected)
    assert.deepEqual(s.bag,expected==='crumb'?['draw']:[])
    for(let i=0;i<5;i++)b.delay.measure(45)
    assert.ok(!b.delay.unstable)
  }
})

test('Tunnels requires the same full hold through zero at either delay',async()=>{
  const {tunnels}=await import('../src/sim/minigames/tunnels.ts')
  const {timedInputs}=await import('../src/server/reactions.ts')
  for(const lag of [0,6,9])for(const start of [221,224])for(const end of [239,240]){
    const s=tunnels.init([0,1].map(i=>({id:String(i),speed:1,power:1,shield:0,lives:5})),24)
    for(let t=1;t<=240+lag;t++){
      const move=(at:number)=>({x:at>=start&&at<=end?1:0,y:0,a:false})
      tunnels.step(s,timedInputs('tunnels',s,{0:move(t),1:move(t-lag)},{0:0,1:lag}),1/60)
    }
    assert.deepEqual(s.picks,start===221&&end===240?[2,2]:[-1,-1])
  }
})

test('Twig reveals the first two reversals 48 ticks ahead across resets, then gives 30',async()=>{
  const {twig}=await import('../src/sim/minigames/twig.ts')
  const s=twig.init([0,1].map(i=>({id:String(i),lives:5,speed:1,power:1,shield:0})),34)
  for(const ticks of [48,48,30]){
    s.round!.ready=0
    s.tick=s.round!.began+s.reverse-ticks-1
    assert.ok(!('reverse' in visibleArena('twig',s)))
    twig.step(s,{},1/60)
    assert.ok('reverse' in visibleArena('twig',s))
    s.tick=s.round!.began+s.reverse-1
    twig.step(s,{},1/60)
    s.round!.rest=1
    twig.step(s,{},1/60)
  }
})
