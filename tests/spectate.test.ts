import assert from 'node:assert/strict'
import test from 'node:test'
import { boardVisit,spectator } from '../src/client/spectate.ts'
import { games } from '../src/sim/games.ts'
import { newWorld } from '../src/sim/world.ts'
function fight(){
  const s=newWorld(1,4),arena=games.tunnels.init(['0','2'].map(id=>({id,lives:3,speed:1,power:1,shield:0})),9)
  const armies=arena.ants.map(({id})=>({id,from:'g1',troops:[0],item:-1}))
  s.battle={arena,game:'tunnels',to:'g2',armies}
  s.phase='duel'
  return s
}
test('only a screen without a fighter can inspect the map',()=>{
  const s=fight()
  assert.equal(spectator(s,[0,1,0,0]),true)
  assert.equal(spectator(s,[0,1,3,0]),false)
  assert.equal(spectator(s,[1,0,0,0]),false)
  s.phase='pile'
  assert.equal(spectator(s,[0,1]),false)
})
test('Tab peeks, the view key stays, and the result restores the previous camera',()=>{
  const s=fight(),before=structuredClone(s),view={mode:1},visit=boardVisit(),seats=[0,1]
  assert.ok(visit.frame(s,seats,true,view))
  assert.equal(view.mode,3)
  assert.ok(!visit.frame(s,seats,false,view))
  assert.equal(view.mode,1)
  visit.toggle()
  assert.ok(visit.frame(s,seats,false,view))
  assert.deepEqual(s,before)
  s.phase='result'
  assert.ok(!visit.frame(s,seats,true,view))
  assert.equal(view.mode,1)
  s.phase='duel'
  assert.ok(!visit.frame(s,seats,false,view))
})
