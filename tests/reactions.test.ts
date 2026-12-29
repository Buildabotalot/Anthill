import {test} from 'node:test'
import assert from 'node:assert/strict'
import {games} from '../src/sim/games.ts'
import {idle,stepDuel,stick} from '../src/sim/mini.ts'
import {snail} from '../src/sim/minigames/snail.ts'
import {draw} from '../src/sim/minigames/draw.ts'
import {twig,reversalWarning} from '../src/sim/minigames/twig.ts'
import {Rooms,peer} from '../src/server/rooms.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))

test('delayed bots wait to steer, retain short taps and yield immediately to a player',()=>{
  const g={...games.bubble,delayedControls:true,bot:(s:ReturnType<typeof games.bubble.init>)=>stick(1,0,s.tick===0)}
  const s=g.init(pair,251),p=s.ants[0]
  const delay=12+p.brain%4
  for(let i=0;i<delay;i++)stepDuel(g,s,{1:idle})
  assert.equal(p.vx,0)
  assert.equal(p.hop,0)
  const restore=JSON.parse(JSON.stringify(s))
  stepDuel(g,s,{1:idle})
  stepDuel(g,restore,{1:idle})
  assert.deepEqual(restore,s)
  assert.ok(p.vx>0&&p.hop>0&&p.pressed)
  stepDuel(g,s,{1:idle})
  assert.equal(p.pressed,false)
  stepDuel(g,s,{0:stick(-1,0,true),1:idle})
  assert.equal(p.pressed,true)
  assert.equal(s.pending?.[0],undefined)
})

test('room updates hide planned moves and new rounds start without old commands',()=>{
  let message=''
  const hub=new Rooms(),host=peer(m=>message=m)
  hub.receive(host,JSON.stringify({type:'host',max:2,rounds:5,seats:[{id:'0',name:'A'}]}))
  hub.receive(host,JSON.stringify({type:'start'}))
  const room=hub.rooms.get(host.code)!
  const s=games.berry.init(pair,22)
  room.game!.battle={game:'berry',arena:s,to:'',armies:[]}
  stepDuel(games.berry,s,{0:idle})
  hub.publish(room)
  assert.equal('pending' in JSON.parse(message).world.battle.arena,false)
  assert.equal(s.pending![1].length,1)
  s.round!.rest=1
  stepDuel(games.berry,s,{0:idle})
  assert.equal(s.pending?.[1],undefined)
})

test('bots have to see the leaf, log warning and lit feelers before reacting',()=>{
  for(let seed=0;seed<50;seed++){
    const d=draw.init(pair,seed),t=twig.init(pair,seed),s=snail.init(pair,seed)
    d.round!.ready=0
    const warning=t.round!.began+t.reverse-reversalWarning(t)
    for(let tick=-1;tick<10;tick++){
      d.tick=d.dropAt+tick
      t.tick=warning+tick
      s.tick=s.next[0]+tick
      assert.ok(!draw.bot(d,'0').a&&!twig.bot(t,'0').a&&!snail.bot(s,'0').a)
    }
  }
})

test('holding the direction shown at the start of Twig Roll keeps you on the log',()=>{
  for(let seed=1;seed<=20;seed++){
    const s=twig.init(pair,seed)
    const warning=s.round!.began+s.reverse-reversalWarning(s)
    const held=stick(0,-s.sign)
    while(s.tick<warning)stepDuel(twig,s,{0:held,1:held})
    assert.ok(s.ants.every(p=>p.offAt===undefined))
  }
})

test('a poke 250 ms after the glow earns the full burst',()=>{
  const s=snail.init(pair,32),score=s.scores![0]
  const cue=s.next[0]
  while(s.tick<cue+14)stepDuel(snail,s,{0:idle,1:idle})
  stepDuel(snail,s,{0:stick(0,0,true),1:idle})
  assert.equal(s.scores![0]-score,5)
})

test('a lob gives the bot a delayed sidestep, with occasional missed reads',async()=>{
  const {berry}=await import('../src/sim/minigames/berry.ts')
  let moved=0
  for(let seed=0;seed<48;seed++){
    const s=berry.init(pair,seed),p=s.ants[1],quiet=berry.init(pair,seed)
    s.shots.push({from:{x:0,y:5},x:p.x,y:p.y,id:'0',age:1})
    for(let i=0;i<17;i++){
      stepDuel(berry,s,{0:idle});stepDuel(berry,quiet,{0:idle})
      if(i<12)assert.deepEqual(p,quiet.ants[1])
    }
    if(p.vy!==quiet.ants[1].vy)moved++
  }
  assert.ok(moved>=24&&moved<48)
})

test('collectors wait to spot new food and bubbles before chasing them',async()=>{
  const {bubble}=await import('../src/sim/minigames/bubble.ts')
  const {crumb}=await import('../src/sim/minigames/crumb.ts')
  for(const game of [bubble,crumb] as const){
    const s=game.init(pair,41)
    for(let i=0;i<12;i++)stepDuel(game,s,{1:idle})
    assert.equal(Math.hypot(s.ants[0].vx,s.ants[0].vy),0)
    stepDuel(game,s,{1:idle})
    assert.ok(Math.hypot(s.ants[0].vx,s.ants[0].vy)>0)
  }
})
