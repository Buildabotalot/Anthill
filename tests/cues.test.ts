// What you hear has to match what happened, once.
import assert from 'node:assert/strict'
import test from 'node:test'
import { listener, type Scene } from '../src/client/cues.ts'
import { games } from '../src/sim/games.ts'
import { apply, newWorld, tick } from '../src/sim/world.ts'

const quiet={world:null,arena:null,countdown:0,left:0,winner:'',mine:(id:string)=>id==='0'}
const names=(hear:ReturnType<typeof listener>,scene:Partial<Scene>)=>hear({...quiet,...scene}).map(c=>c.name)

test('the board plays each order once, and joining a match plays nothing',()=>{
  const hear=listener(),s=newWorld(3,4,8,0)
  s.people=['0'];s.phase='march';s.attacks=2;s.duels=['sumo']
  s.posts.g1.troops=Array(8).fill(1)
  assert.deepEqual(names(hear,{world:s}),[])
  assert.ok(apply(s,'0',{type:'march',from:'g1',to:'c1',count:7}))
  assert.deepEqual(names(hear,{world:s}),['charge'])
  assert.deepEqual(names(hear,{world:s}),[])
  while(String(s.phase)!=='duel')tick(s)
  names(hear,{world:s,arena:s.battle!.arena})
  s.battle!.arena!.ants.find(p=>p.id==='wild')!.lives=0
  while(String(s.phase)!=='result')tick(s)
  const over={world:s,arena:s.battle!.arena,winner:'0'}
  assert.deepEqual(names(hear,over).sort(),['take','win'])
  assert.deepEqual(names(hear,over),[])
  // A copy from the server is the same news.
  assert.deepEqual(names(hear,{...over,world:structuredClone(s)}),[])
  s.battle=null;s.phase='build';s.attacks=0
  assert.ok(apply(s,'0',{type:'pass'}))
  assert.deepEqual(names(hear,{world:s}),[])
  s.phase='finished';s.winner='1'
  assert.deepEqual(names(hear,{world:s}),['defeat'])
})
test('placing ticks for each ant, and undo sounds different',()=>{
  const hear=listener(),world=newWorld(3,2,8,0)
  hear({...quiet,world,left:4})
  assert.deepEqual(names(hear,{world,left:3}),['drop'])
  assert.deepEqual(names(hear,{world,left:4}),['lift'])
})
test('a mini game counts down, and each hit, lost life and point is heard once',()=>{
  const hear=listener(),heard:string[]=[]
  const s=games.sumo.init(['0','1'].map(id=>({id,lives:5,speed:1,power:1,shield:0})),4)
  for(let t=180;t>=0;t--)heard.push(...names(hear,{arena:s,countdown:t}))
  assert.deepEqual(heard,['count','count','count','go'])
  s.tick=10
  s.effects.push({kind:'hit',id:'0',x:0,y:0,height:0,layer:0,dx:1,dz:0,strength:.7,tick:10},{kind:'hit',id:'1',x:0,y:0,height:0,layer:0,dx:-1,dz:0,strength:.6,tick:10})
  assert.deepEqual(hear({...quiet,arena:s}),[{name:'hit',strength:.7}])
  assert.deepEqual(names(hear,{arena:s}),[])
  s.tick=20;s.ants.find(p=>p.id==='0')!.lives=4
  assert.deepEqual(names(hear,{arena:s}),['hurt'])
  s.tick=30;s.scores={0:0,1:0};names(hear,{arena:s})
  s.tick=40;s.scores={0:1,1:0}
  assert.deepEqual(names(hear,{arena:s}),['point'])
  s.tick=60;s.scores={0:1.4,1:0}
  assert.deepEqual(names(hear,{arena:s}),[])
  assert.deepEqual(names(hear,{arena:s,winner:'1'}),['lose'])
})
