const newWorld=(seed:number,count=4,rounds=8)=>setupWorld(seed,count,rounds,0)
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, neighbors, newWorld as setupWorld, tick } from '../src/sim/world.ts'
import { dominant, equip, items, useful } from '../src/sim/content.ts'
import { arena, contactMass, speed, size, power, type Fighter } from '../src/sim/mini.ts'

function setup(){
  const s=newWorld(12)
  s.turn=17;s.phase='build';s.players[0].stock=[12,12,12,12]
  const buy=(build:string,to='',from='',kind=0)=>apply(s,'0',{type:'buy',build,to,from,kind})
  return {s,buy}
}
test('recruit respects resource type, ownership, cost and post capacity',()=>{
  const {s,buy}=setup()
  assert.ok(!buy('recruit','g1','',1)&&!buy('recruit','p1'))
  for(let n=0;n<6;n++)assert.ok(buy('recruit','g1'))
  assert.ok(!buy('recruit','g1'))
  s.players[0].stock[0]=20
  for(let n=0;n<4;n++)assert.ok(buy('recruit','g1'))
  assert.ok(!buy('recruit','g1'))
  assert.equal(s.players[0].stock[0],12)
})
test('wall once, rush once, two power-ups at most and no double spend',()=>{
  const {s,buy}=setup()
  assert.ok(buy('wall','g2')&&!buy('wall','g2'))
  assert.ok(buy('rush')&&!buy('rush'))
  assert.equal(s.fights,2)
  assert.ok(buy('power')&&buy('power')&&!buy('power'))
  assert.deepEqual(s.players[0].stock,[10,9,11,10])
})
test('dig only from owned foot to neighboring slope, bidirectional, limit four',()=>{
  const {s,buy}=setup()
  assert.ok(!buy('dig','s4','g1')&&!buy('dig','c5','g6')&&!buy('dig','c7','g1'))
  assert.ok(buy('dig','c5','g1')&&!buy('dig','c5','g1'))
  assert.ok(neighbors(s,'g1').includes('c5')&&neighbors(s,'c5').includes('g1'))
  assert.ok(buy('dig','c6','g1')&&buy('dig','c6','g2')&&buy('dig','c5','g2'))
  assert.ok(!buy('dig','c5','g3'))
})
test('pile choice consumed on duel, engineer shield, soldier power and scout speed',()=>{
  const {s}=setup()
  s.duels=['sumo']
  s.players[0].items=['Honeydew']
  s.posts.w5.owner='2' // A third colony can reinforce w2.
  s.phase='march';s.posts.g2.troops=[0,2,2,2,1]
  apply(s,'0',{type:'march',from:'g2',to:'w2',count:4})
  assert.ok(apply(s,'0',{type:'item',index:0}))
  for(let n=0;n<360;n++)tick(s)
  const ants=s.battle!.arena!.ants
  const attack=ants.find(p=>!p.defender)!,defend=ants.find(p=>p.defender)!
  assert.equal(attack.lives,6)
  assert.equal(attack.power,1.25)
  assert.equal(attack.mass,1.1)
  assert.equal(defend.mass,1)
  assert.equal(defend.shield,1)
  assert.equal(s.players[0].items.length,0)
  assert.equal(dominant([1,1,2]),1)
  const f:Fighter={id:'0',speed:1,lives:1,shield:0,power:1}
  equip(s,{id:'0',troops:[1],item:-1,from:'p1'},f)
  assert.equal(f.speed,1.12)
  assert.equal(f.mass,1)
  const cap=s.battle!.arena!
  assert.equal(contactMass(cap,{...attack,power:1,mass:f.mass}),1)
  assert.ok(contactMass(cap,attack)>1&&contactMass(cap,attack)<=1.1)
})
test('crumbs trade off turn, twice per round',()=>{
  const {s}=setup()
  s.players[1].ant.crumbs=9
  const trade=()=>apply(s,'1',{type:'trade',kind:3})
  assert.ok(trade()&&trade()&&!trade())
  assert.equal(s.players[1].stock[3],2)
})

test('the same seed gives a Harvester the same free item without spending inventory',()=>{
  const run=()=>{
    const {s}=setup()
    s.players[0].items=['Honeydew']
    const f:Fighter={id:'0',lives:5,power:1,speed:1,shield:0}
    equip(s,{id:'0',from:'g2',troops:[0,2,0],item:-1},f)
    assert.deepEqual(s.players[0].items,['Honeydew'])
    assert.ok(f.item&&items.includes(f.item))
    return f
  }
  assert.deepEqual(run(),run())
})

test('each item applies once and timed boosts expire after eight seconds',()=>{
  const check=(item:string)=>{
    const {s}=setup()
    s.players[0].items=[item]
    const f:Fighter={id:'0',lives:5,power:1,speed:1,shield:0}
    equip(s,{id:'0',from:'g1',troops:[2],item:0},f)
    assert.deepEqual(s.players[0].items,[])
    const a=arena([f,{...f,id:'1'}],71,7)
    const p=a.ants[0]
    a.tick=480
    const last=[speed(a,p),size(a,p),power(a,p)]
    a.tick++
    assert.deepEqual([speed(a,p),size(a,p),power(a,p)],[1,1,1.25])
    return {last,lives:p.lives,shield:p.shield}
  }
  assert.equal(check('Honeydew').lives,6)
  assert.equal(check('Bark shield').shield,1)
  assert.deepEqual(check('Sugar rush').last,[1.3,1,1.25])
  assert.deepEqual(check('Growth spurt').last,[1,1.3,1.875])
})

test('Rush lets a colony fight two full duels, then forces regroup',()=>{
  const {s,buy}=setup()
  s.duels=['sumo','cookie']
  assert.ok(buy('rush'))
  assert.ok(apply(s,'0',{type:'next'}))
  s.posts.g2.troops=Array(9).fill(2)
  for(let n=0;n<2;n++){
    assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:4}))
    for(let t=0;t<648&&String(s.phase)!=='duel';t++)tick(s)
    assert.equal(s.phase,'duel')
    s.battle!.arena!.ants.find(p=>p.id===s.active)!.lives=0
    for(let t=0;t<1+120+72;t++)tick(s)
    assert.equal(s.phase,n?'regroup':'march')
  }
})

test('a middle hill pays once even when the harvest is split across posts',()=>{
  const s=newWorld(8)
  for(const id of ['c1','c2','c5','c6'])s.posts[id].owner='1'
  s.phase='build'
  assert.ok(apply(s,'0',{type:'pass'}))
  assert.equal(s.grants[0].resources,2)
  assert.ok(apply(s,'1',{type:'place',to:'c1',kind:3,count:1}))
  assert.ok(!apply(s,'1',{type:'place',to:'c2',kind:0,count:1}))
  assert.ok(apply(s,'1',{type:'place',to:'c2',kind:3,count:1}))
  assert.equal(s.players[1].stock[3],2)
  assert.equal(s.posts.c2.troops.at(-1),3)
})

test('another colony can march back through a permanent tunnel',()=>{
  const {s,buy}=setup()
  assert.ok(buy('dig','c5','g1'))
  s.posts.c5={owner:'1',troops:[1,1,1,1,1],wall:false}
  assert.ok(apply(s,'0',{type:'pass'}))
  assert.equal(s.active,'1')
  s.phase='march'
  assert.ok(apply(s,'1',{type:'march',from:'c5',to:'g1',count:4}))
  assert.equal(s.battle?.to,'g1')
  assert.deepEqual(s.tunnels,[['g1','c5']])
})

test('a crown taken from a third colony leaves its first owner’s stock alone',()=>{
  const {s}=setup()
  s.phase='march'
  s.posts.p4={owner:'0',troops:Array(10).fill(1),wall:false}
  s.posts.p6={owner:'2',troops:[1,1,1],wall:false}
  s.players[1].stock=[7,4,9,2]
  s.players[2].stock=[2,4,6,8]
  s.players[0].items=['Bark shield'];s.duels=['sumo']
  assert.ok(apply(s,'0',{type:'march',from:'p4',to:'p6',count:9}))
  assert.ok(apply(s,'0',{type:'item',index:0}))
  for(let i=0;i<900&&String(s.phase)!=='duel';i++)tick(s)
  for(const p of s.battle!.arena!.ants)if(p.id!=='0')p.lives=0
  for(let i=0;i<9000&&String(s.phase)!=='result';i++)tick(s)
  assert.equal(s.posts.p6.owner,'0')
  assert.deepEqual(s.players.map(p=>p.stock).slice(0,3),[[12,12,12,12],[7,4,9,2],[2,4,6,8]])
  assert.deepEqual(s.players[0].items,[])
})

test('builds open over three rounds, including for direct room orders',()=>{
  const {s,buy}=setup()
  s.turn=9
  assert.ok(!buy('dig','c5','g1')&&!buy('rush')&&!buy('power'))
  assert.ok(buy('recruit','g1')&&buy('wall','g2'))
  s.turn=13
  assert.ok(!buy('dig','c5','g1')&&buy('rush')&&buy('power'))
  s.turn=17
  assert.ok(buy('dig','c5','g1'))
})

test('each draw saves incompatible items and rolls only useful free items',()=>{
  const s=newWorld(42)
  for(const game of s.duels)for(const item of items){
    const a={id:'0',from:'g2',troops:[0],item:-1}
    s.battle={armies:[a],game,arena:null,to:'w2'}
    s.phase='pile'
    s.players[0].items=[item]
    const works=useful(game,item)
    assert.equal(apply(s,'0',{type:'item',index:0}),works)
    const f:Fighter={id:'0',speed:1,power:1,shield:0,lives:5}
    equip(s,a,f)
    const uses=f.item!.split(' + ')
    assert.equal(uses.length,1+Number(works))
    assert.ok(uses.every(i=>useful(game,i)))
    assert.ok(uses[0]!==uses[1]||uses[0]==='Honeydew')
    assert.deepEqual(s.players[0].items,works?[]:[item])
  }
})

test('a direct draw names the game before choosing and preserves the original slot numbers',()=>{
  const s=newWorld(7,2,5)
  s.turn=5;s.phase='march';s.people=['0','1'];s.duels=['draw']
  s.posts.w2={owner:'1',troops:[1,1],wall:false}
  s.players[1].items=['Growth spurt','Honeydew']
  assert.ok(apply(s,'0',{type:'march',from:'g2',to:'w2',count:1}))
  assert.equal(s.battle!.game,'draw')
  assert.ok(!apply(s,'1',{type:'item',index:0}))
  assert.ok(apply(s,'1',{type:'item',index:1}))
  while(String(s.phase)==='dive')tick(s)
  assert.deepEqual(s.players[1].items,['Growth spurt'])
  const p=s.battle!.arena!.ants.find(p=>p.id==='1')!
  assert.equal(p.perk,undefined)
  assert.equal(p.item,'Honeydew')
})
