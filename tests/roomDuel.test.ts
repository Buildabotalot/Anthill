import test from 'node:test'
import assert from 'node:assert/strict'
import { RoomDuel } from '../src/client/roomDuel.ts'
import { games } from '../src/sim/games.ts'
import { stepDuel } from '../src/sim/mini.ts'
import type { Hose } from '../src/sim/minigames/hose.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))
test('room frames fill the gaps between every third snapshot without touching inputs or scores',()=>{
  const view=new RoomDuel(),s=games.hose.init(pair,98) as Hose
  let packet=structuredClone(s),last=0
  for(let i=0;i<=150;i++){
    if(i%3===0)packet=structuredClone(s)
    const before=JSON.stringify(packet)
    const rendered=view.frame(packet,[1,0],i*1000/60) as Hose
    if(i>3){
      assert.ok(Math.abs(rendered.angle-last)>.001)
      assert.ok(Math.abs(rendered.angle-last)<.011)
      assert.ok(Math.abs(rendered.tick-(i-2))<.01)
    }
    assert.equal(JSON.stringify(packet),before)
    assert.equal(rendered.ants[0],packet.ants[0])
    last=rendered.angle
    stepDuel(games.hose,s,{})
  }
})

test('a relay of snapshots does not smear a goal reset, a new game or a fall',()=>{
  const view=new RoomDuel(),s=games.soccer.init(pair,96) as import('../src/sim/minigames/soccer.ts').Soccer
  s.pea.x=8
  view.frame(s,[1,0],0)
  const next=structuredClone(s)
  next.tick=3;next.pea.x=9;next.ants[1].x+=.6
  const midway=view.frame(next,[1,0],50) as typeof s
  assert.ok(Math.abs(midway.pea.x-8-1/3)<.001)
  assert.ok(Math.abs(midway.ants[1].x-s.ants[1].x-.2)<.001)
  const reset=structuredClone(next)
  reset.tick=6;reset.pea.x=0;reset.ants[1].respawn=1
  const fresh=view.frame(reset,[1,0],100) as typeof s
  assert.equal(fresh.pea.x,0)
  assert.equal(fresh.ants[1].x,reset.ants[1].x)
  const newFight=games.twig.init(pair,97)
  assert.equal(view.frame(newFight,[1,0],110).tick,0)
})

test('rhythm cues allow a 250 ms reaction with 20 Hz snapshots and 30 Hz input',async()=>{
  const {beats}=await import('../src/sim/minigames/sprint.ts')
  const {cueFor,exchanges}=await import('../src/sim/minigames/tug.ts')
  const {rhythmCue}=await import('../src/client/rhythm.ts')
  for(const id of ['sprint','tug'] as const){
    const g=games[id],s=g.init(pair,17),view=new RoomDuel()
    let snapshot=structuredClone(s),last=false,send=-1,count=0
    while(!g.over(s)){
      if(s.tick%3===0)snapshot=structuredClone(s)
      const frame=view.frame(snapshot,[1,0],s.tick*1000/60)
      const start=id==='sprint'?(frame as import('../src/sim/minigames/sprint.ts').Sprint).cue:
        cueFor(frame as import('../src/sim/minigames/tug.ts').Tug,'0')
      const cue=!!start&&rhythmCue(frame.tick-start-16)
      if(cue&&!last)send=2*Math.ceil((s.tick+15)/2)
      last=cue
      const before=s.scores![0]
      const press=s.tick===send
      // Match the player so all signals remain necessary.
      const other=id==='sprint'?(s as import('../src/sim/minigames/sprint.ts').Sprint).cue:cueFor(s as import('../src/sim/minigames/tug.ts').Tug,'1')
      stepDuel(g,s,{0:{x:0,y:0,a:press},1:{x:0,y:0,a:!!other&&s.tick===other+15}})
      if(press){
        count++
        assert.equal(s.scores![0]-before,3,id+' beat '+count)
      }
    }
    assert.equal(count,id==='sprint'?beats:exchanges)
  }
})

test('a Twig Roll fall continues between packets through the life change',()=>{
  const g=games.twig,s=g.init(pair,17),view=new RoomDuel()
  let packet=structuredClone(s),prev=packet.ants[1],count=0,max=0
  for(let i=0;i<600;i++){
    if(i%3===0)packet=structuredClone(s)
    const p=view.frame(packet,[1,0],i*1000/60).ants[1]
    if(p.offAt!==undefined){
      const distance=Math.hypot(p.y-prev.y,p.height-prev.height)
      max=Math.max(max,distance)
      if(!p.stun)break
      if(p.stun>4)assert.ok(distance>.001,'frozen at '+i)
      count++
    }
    prev=p
    stepDuel(g,s,{0:{x:0,y:0,a:false},1:{x:0,y:0,a:false}})
  }
  assert.ok(count>=20)
  assert.ok(max<.45,'jumped '+max)
})
