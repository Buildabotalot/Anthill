// The shared rules, played without species powers. species.test.ts covers those.
const newWorld=(seed:number,count=4,rounds=8)=>setupWorld(seed,count,rounds,0,[])
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, catchUp, forecast, goal, lives, newWorld as setupWorld, score, threat, tick, turnTicks, type World } from '../src/sim/world.ts'
import { games } from '../src/sim/games.ts'
import { update } from '../src/sim/bots.ts'
import { base, ids, spots } from '../src/sim/board.ts'
import { standing } from '../src/sim/walk.ts'

function set(s:World,i:string,id:string,n:number){s.posts[i]={owner:id,troops:Array(n).fill(1),wall:false}}
function run(s:World,n:number){for(let i=0;i<n;i++)tick(s)}
function until(s:World,done:()=>boolean){for(let i=0;i<5000&&!done();i++)update(s,s.people)}
function march(s:World,from:string,to:string,count:number){return apply(s,s.active,{type:'march',from,to,count})}
test('map links, opposite setup and harvest placement',()=>{
  const s=newWorld(1,2)
  assert.equal(ids.length,38)
  for(const i of ids)for(const j of base[i])assert.ok(base[j].includes(i))
  assert.equal(s.posts.s6.owner,'1')
  assert.equal(s.posts.c7.troops.length,4)
  assert.deepEqual(s.players[0].stock,[3,0,0,0])
  assert.equal(s.grants[0].count,5)
  assert.equal(apply(s,'1',{type:'place',to:'g3',count:3,kind:0}),false)
  assert.equal(apply(s,'0',{type:'place',to:'g3',count:5,kind:0}),true)
  assert.equal(s.posts.g3.troops.length,7)
  assert.equal(s.phase,'march')
})
test('march, chain wild captures, leave one behind, connected regroup',()=>{
  const s=newWorld(2);s.phase='march';s.attacks=3;set(s,'g1','0',8)
  assert.ok(!march(s,'g1','c1',8)&&!march(s,'g1','c2',3))
  s.people=['0'];s.duels=['sumo']
  for(const [from,to] of [['g1','c1'],['c1','c5']]){
    assert.ok(march(s,from,to,s.posts[from].troops.length-1))
    until(s,()=>s.phase==='duel')
    s.battle!.arena!.ants.find(p=>p.id==='wild')!.lives=0
    until(s,()=>!s.battle)
    assert.equal(s.posts[from].troops.length,1)
    assert.equal(s.last!.lost,1)
  }
  assert.equal(s.posts.c5.troops.length,4);assert.equal(s.attacks,1)
  assert.equal(s.fights,1)
  apply(s,'0',{type:'next'})
  assert.ok(apply(s,'0',{type:'regroup',from:'c5',to:'g6',count:2}))
  assert.equal(s.turn,2)
})
test('taking a home crown removes its wall and steals half of each resource',()=>{
  const s=newWorld(2);s.turn=5;s.phase='march';s.attacks=2;s.duels=['sumo'];set(s,'p4','0',10);set(s,'p6','1',3);s.posts.p6.wall=true
  set(s,'p5','2',2) // A third colony can join but lets the clock expire.
  s.players[1].stock=[2,5,0,7]
  assert.deepEqual(forecast(s,'p4','p6',9),{attack:5,defend:4,fall:5,cost:3})
  assert.deepEqual(forecast(s,'p4','p6',5),{attack:5,defend:5,fall:3,cost:3})
  assert.ok(march(s,'p4','p6',9))
  run(s,359)
  assert.equal(s.phase,'pile')
  until(s,()=>s.phase==='duel')
  for(const p of s.battle!.arena!.ants)p.lives=Number(p.id==='0')
  until(s,()=>!s.battle)
  // One life of five left, but beating three ants costs three at most.
  assert.equal(s.posts.p6.troops.length,6)
  assert.equal(s.posts.p6.wall,false)
  assert.deepEqual(s.players[1].stock,[1,3,0,4])
  assert.equal(s.fights,0);assert.equal(s.attacks,1)
  assert.ok(apply(s,'0',{type:'pass'}))
  assert.deepEqual(s.report,{id:'0',taken:1,lost:3})
})
test('pile on, uphill wall lives, proportional losses, no repeat',()=>{
  const s=newWorld(3);s.turn=5;s.phase='march';s.attacks=2
  set(s,'c1','0',8);set(s,'c5','1',2);set(s,'c3','2',4);set(s,'c6','3',5)
  s.posts.c5.wall=true
  s.duels=['sumo','cookie']
  s.previous='cookie'
  assert.ok(march(s,'c1','c5',7))
  assert.equal(s.battle!.game,'sumo')
  for(const [id,from] of [['2','c3'],['3','c6']]){
    const a={type:'join',from,to:'c5',count:3} as const
    assert.ok(apply(s,id,a));assert.ok(!apply(s,id,a))
  }
  assert.deepEqual(s.battle!.armies.map(a=>lives(s,a)),[5,3,2,2])
  run(s,360)
  assert.equal(s.phase,'dive')
  assert.equal(s.timer,108)
  run(s,108)
  assert.equal(s.phase,'brief')
  run(s,180)
  assert.equal(s.phase,'duel')
  assert.equal(s.battle!.arena!.tick,0)
  assert.equal(s.battle!.game,'sumo')
  for(const p of s.battle!.arena!.ants)p.lives=Number(p.id==='2')
  tick(s)
  assert.equal(s.posts.c5.owner,'2')
  assert.equal(s.posts.c5.troops.length,2)
  // Half of each beaten attack ran home.
  assert.equal(s.posts.c1.troops.length,4)
  assert.equal(s.posts.c6.troops.length,3)
  assert.equal(s.last!.home,3)
  // The result line still needs to know how many went.
  assert.equal(s.battle!.armies[0].troops.length,s.lost+3)
  assert.ok(!s.posts.c5.wall)
  run(s,192)
  assert.equal(s.phase,'march')
  assert.equal(s.attacks,1);assert.equal(s.fights,0)
})
test('exiles attack only feet, then receive minimum income on their return',()=>{
  const s=newWorld(4); s.phase='build'
  for(const i of ids)if(s.posts[i].owner==='1')set(s,i,'',1)
  apply(s,'0',{type:'pass'})
  assert.equal(s.players[1].reserve.length,4)
  assert.ok(!march(s,'exile','p5',4)&&march(s,'exile','p1',4))
  assert.ok([0,3,4].includes(score(s,'1').troops))
  set(s,'p1','1',3)
  run(s,turnTicks*4)
  assert.equal(s.grants[0].count,3)
})
test('start-of-turn crowns and final round troop tiebreak',()=>{
  const s=newWorld(1);s.phase='build'
  set(s,'b7','1',2);set(s,'c7','1',2)
  apply(s,'0',{type:'pass'})
  assert.equal(s.winner,'1')
  const t=newWorld(0);t.phase='regroup';t.turn=32;set(t,'s1','2',9)
  apply(t,'0',{type:'pass'})
  assert.equal(t.winner,'2')
})
test('equal bots finish short and full games from all seat counts',()=>{
  for(const n of [2,3,4]){
    const s=newWorld(45,n,n===2?5:8)
    for(let i=0;i<500000 && !s.winner;i++)update(s,[])
    assert.ok(s.winner && s.turn<=s.rounds*n)
    for(const post of Object.values(s.posts))assert.ok(post.troops.length>0&&post.troops.length<=12)
  }
})
test('choose who comes along, lead them over, and fight wild ants in a mini game',()=>{
  const s=newWorld(3),a=s.players[0].ant
  s.phase='march';s.attacks=2;set(s,'g1','0',6);update(s,['0'])
  const gather=(from:string,count:number)=>apply(s,'0',{type:'gather',from,count})
  assert.ok(!gather('g1',6)&&!gather('g2',1)&&!gather('g1',-1))
  assert.ok(gather('g1',5)&&gather('g1',0)&&a.from===''&&gather('g1',4))
  assert.equal(s.posts.g1.troops.length,6)
  for(let n=0;n<240&&a.x<spots.c1.x*6-1;n++)update(s,['0'],{0:{x:1,y:0,a:false}})
  assert.equal(s.phase,'march')
  update(s,['0'],{0:{x:0,y:0,a:true}})
  assert.equal(s.phase,'dive')
  assert.deepEqual(s.battle!.armies.map(v=>[v.id,v.troops.length]),[['0',4],['wild',1]])
  assert.equal(s.posts.g1.troops.length,2)
  assert.equal(a.count,0)
  until(s,()=>s.phase==='duel')
  s.battle!.arena!.ants.find(p=>p.id==='wild')!.lives=0
  until(s,()=>!s.battle)
  assert.equal(s.posts.c1.owner,'0')
  assert.equal(s.phase,'march');assert.equal(s.fights,1)
})
test('wild ants keep a spot they defend, and nobody skips a fight with a person in it',()=>{
  const s=newWorld(3);s.phase='march';set(s,'g1','0',2);update(s,['0'])
  assert.ok(forecast(s,'g1','c1',1).attack)
  assert.ok(march(s,'g1','c1',1))
  until(s,()=>s.phase==='duel')
  s.battle!.arena!.ants.find(p=>p.id==='0')!.lives=0
  until(s,()=>!s.battle)
  assert.equal(s.posts.c1.owner,'');assert.ok(s.posts.c1.troops.length>0)
  const t=newWorld(2);t.turn=5;t.phase='march';set(t,'p4','0',10);set(t,'p6','1',1);update(t,['1'])
  assert.ok(march(t,'p4','p6',9));until(t,()=>t.phase!=='pile')
  assert.ok(t.battle?.arena)
})
test('a bot ending the round leaves the next player the full announcement and turn clock',()=>{
  const s=newWorld(13)
  s.turn=4;s.active=s.order[3];s.phase='regroup';s.intro=0
  update(s,['0'])
  assert.equal(s.turn,5)
  assert.equal(s.active,'0')
  assert.equal(s.intro,60)
  assert.equal(s.remaining,turnTicks)
  for(let i=0;i<60;i++)update(s,['0'])
  assert.equal(s.intro,0)
  assert.equal(s.remaining,turnTicks)
  update(s,['0'])
  assert.equal(s.remaining,turnTicks)
  update(s,['0','1'])
  assert.equal(s.remaining,turnTicks-1)
})
test('opening camera time is free, and confirmed auto-placement uses the timeout rules',()=>{
  const s=newWorld(13)
  for(let i=0;i<60;i++)update(s,['0'])
  assert.equal(s.remaining,turnTicks)
  assert.equal(s.intro,0)
  assert.ok(apply(s,'0',{type:'autoPlace'}))
  assert.equal(score(s,'0').troops,18)
  assert.equal(s.phase,'march')
  assert.ok(!apply(s,'0',{type:'autoPlace'}))
})
test('a walking regroup needs a second press at a friendly destination',()=>{
  const s=newWorld(8)
  const a=s.players[0].ant
  s.intro=0;s.phase='regroup'
  const step=(pressed:boolean)=>update(s,['0'],{0:{x:0,y:0,a:pressed}})
  assert.ok(apply(s,'0',{type:'gather',from:'g1',count:1}))
  step(true)
  assert.equal(a.count,1)
  a.x=spots.g2.x*6;a.z=spots.g2.z*6;a.y=spots.g2.y*6
  step(false)
  assert.equal(s.turn,1)
  step(true)
  assert.equal(s.turn,2)
  assert.equal(s.posts.g2.troops.length,3)
  assert.equal(s.posts.g1.troops.length,1)
  assert.equal(a.count,0)
})
test('extra ants on the home crown follow the dealt turn order',()=>{
  for(const count of [2,3,4]){
    const s=setupWorld(47,count)
    for(const [i,id] of s.order.entries()){
      const {home}=s.players[+id]
      const n=3+{2:[0,0],3:[0,1,2],4:[0,0,0,1]}[count as 2|3|4][i]
      assert.equal(s.posts[home+'6'].troops.length,n)
      assert.equal(score(s,id).troops,n+10)
    }
  }
})
test('all colonies save resources for two rounds before Build opens',()=>{
  for(const count of [2,3,4]){
    const s=newWorld(16,count)
    for(let turn=1;turn<=count*2+1;turn++){
      assert.ok(apply(s,s.active,{type:'autoPlace'}))
      if(turn===count*2+1){
        assert.equal(s.phase,'build')
        assert.equal(Math.max(...s.players[+s.active].stock),9)
      }else{
        assert.equal(s.phase,'march')
        assert.equal(apply(s,s.active,{type:'buy',build:'recruit',kind:0,from:'',to:'g1'}),false)
        assert.ok(apply(s,s.active,{type:'pass'}))
      }
    }
  }
})

test('the crown goal only awards victory at the start of the holding colony’s turn',()=>{
  for(const count of [2,3,4]){
    const s=newWorld(7,count)
    assert.equal(goal(s),count===2?4:3)
    const next=s.order[1]
    const crowns=ids.filter(i=>spots[i].level==='crown')
    for(const i of crowns)set(s,i,'',4)
    for(const i of crowns.slice(0,goal(s)))set(s,i,next,2)
    assert.equal(score(s,next).crowns,goal(s))
    assert.equal(s.winner,'')
    s.phase='regroup'
    assert.ok(apply(s,s.active,{type:'pass'}))
    assert.equal(s.winner,next)
    assert.equal(s.phase,'finished')
  }
})

test('the preview matches the fight against wild ants, rivals and walls',()=>{
  for(const [owner,wall] of [['',false],['1',false],['1',true]] as const)for(const defenders of [1,2,3])for(const count of [1,defenders+1,3*defenders]){
    const s=newWorld(2);s.people=['0']
    s.turn=5;s.phase='march'
    set(s,'p4','0',count+1);set(s,'p6',owner,defenders)
    s.posts.p6.wall=wall
    const estimate=forecast(s,'p4','p6',count)
    assert.ok(march(s,'p4','p6',count))
    until(s,()=>!!s.battle?.arena)
    const fighters=s.battle!.arena!.ants
    assert.equal(fighters.find(p=>p.id===s.active)!.initial,estimate.attack)
    assert.equal(fighters.find(p=>p.defender)!.initial,estimate.defend)
  }
})
test('bots fight wild ants on the board by the same rules, and can lose',()=>{
  let won=0
  for(let seed=0;seed<200;seed++){
    const s=newWorld(seed);s.phase='march';set(s,'g1','0',7)
    assert.ok(march(s,'g1','c1',6));assert.equal(s.battle,null)
    const {owner,troops}=s.posts.c1
    if(owner==='0'){won++;assert.ok(troops.length>=5)}
    else{assert.equal(s.posts.g1.troops.length,4);assert.equal(troops.length,1)}
  }
  assert.ok(won>150&&won<185,String(won))
})

for(const game of ['tunnels','toss'] as const)test(game+' plays on the map even when the only choice just played',()=>{
  const s=newWorld(2,2)
  s.people=['0'];s.phase='march';s.turn=5;s.duels=[game];s.previous=game
  set(s,'p4','0',8);set(s,'p6','1',5)
  assert.ok(march(s,'p4','p6',5))
  while(String(s.phase)!=='duel')tick(s)
  assert.equal(s.battle?.game,game)
  assert.ok(s.battle?.arena?.scores)
  for(let n=0;n<games[game].seconds*60&&!s.last;n++)tick(s)
  assert.ok(s.last)
})
test('one attack in round one, two in round two and three after that, with one of them on a rival',()=>{
  const s=newWorld(2,2)
  const limit=[]
  for(let turn=1;turn<=8;turn++){limit.push(s.attacks);s.phase='build';assert.ok(apply(s,s.active,{type:'pass'}))}
  assert.deepEqual(limit,[1,1,2,2,3,3,3,3])
  const t=newWorld(3);t.turn=9;t.active='0';t.phase='march';t.attacks=3
  set(t,'g1','0',9);set(t,'c1','1',1);set(t,'g2','0',9);set(t,'w2','3',1)
  assert.ok(march(t,'g1','c1',2));until(t,()=>!t.battle)
  assert.equal(t.phase,'march');assert.equal(t.attacks,2);assert.equal(t.fights,0)
  assert.ok(!march(t,'g2','w2',2))
  t.attacks=0
  assert.ok(!march(t,'g3','b3',1))
})
test('a win costs no more ants than you beat, and wild fights give one life per ant',()=>{
  const s=newWorld(3);s.phase='march';set(s,'g1','0',11);s.people=['0'];s.duels=['sumo']
  assert.deepEqual(forecast(s,'g1','c1',2),{attack:2,defend:1,fall:1,cost:1})
  assert.deepEqual(forecast(s,'g1','c1',10),{attack:5,defend:1,fall:5,cost:1})
  assert.ok(march(s,'g1','c1',10));until(s,()=>s.phase==='duel')
  const [mine,wild]=[s.battle!.arena!.ants.find(p=>p.id==='0')!,s.battle!.arena!.ants.find(p=>p.id==='wild')!]
  assert.deepEqual([mine.lives,wild.lives],[5,1])
  mine.lives=1;wild.lives=0
  until(s,()=>s.phase==='result')
  assert.equal(s.posts.c1.troops.length,9)
})
test('each bot colony gets its own style, the same ones for the same seed',()=>{
  const deals=new Set<string>()
  for(let seed=0;seed<40;seed++){
    const {brains}=newWorld(seed,4)
    assert.equal(new Set(brains).size,4)
    assert.ok(brains.every(b=>b>=0&&b<5))
    assert.deepEqual(brains,newWorld(seed,4).brains)
    deals.add(brains.join())
  }
  assert.ok(deals.size>20)
})
test('an attack on foot starts with your biggest group that can fight',()=>{
  const s=newWorld(5);s.people=['0'];s.turn=5;s.phase='build'
  const ant=s.players[0].ant,g1=spots.g1
  Object.assign(ant,{x:g1.x*6,y:g1.y*6,z:g1.z*6})
  set(s,'g1','0',2);set(s,'g2','0',7)
  assert.ok(apply(s,'0',{type:'next'}))
  assert.equal(standing(ant),'g2')
  s.phase='build';set(s,'g1','0',7);Object.assign(ant,{x:g1.x*6,y:g1.y*6,z:g1.z*6})
  assert.ok(apply(s,'0',{type:'next'}))
  assert.equal(standing(ant),'g1')
})
test('with two colonies the one behind gets up to three extra ants, and nobody does with more',()=>{
  const s=newWorld(1,2),foot=ids.filter(i=>spots[i].level==='foot'&&!s.posts[i].owner)
  assert.equal(catchUp(s),0)
  for(const i of foot.slice(0,9))set(s,i,'1',1)
  assert.equal(catchUp(s),2)
  for(const i of foot)set(s,i,'1',1)
  assert.equal(catchUp(s),3)
  s.active='1'
  assert.equal(catchUp(s),0)
  const four=newWorld(1)
  for(const i of ids.filter(i=>!four.posts[i].owner))set(four,i,'1',1)
  assert.equal(catchUp(four),0)
})
test('everyone is warned about a rival who holds enough crowns',()=>{
  const s=newWorld(1)
  assert.equal(threat(s,'0'),'')
  for(const i of ids.filter(i=>spots[i].level==='crown').slice(0,3))set(s,i,'2',2)
  assert.equal(threat(s,'0'),'2')
  assert.equal(threat(s,'2'),'')
})
test('an Easy rival brings at most 3 lives, and a person on Easy still brings 5',()=>{
  const at=(easy:boolean)=>{
    const s=newWorld(2)
    if(easy)s.brains=[-1,-1]
    s.turn=5;s.phase='march';s.people=['0'];s.duels=['sumo'];s.attacks=1;s.fights=1
    set(s,'p4','0',6);set(s,'p6','1',5)
    const seen=forecast(s,'p4','p6',5)
    assert.ok(march(s,'p4','p6',5))
    until(s,()=>s.phase==='duel')
    assert.deepEqual(s.battle!.arena!.ants.map(p=>[p.id,p.initial]).sort(),[['0',seen.attack],['1',seen.defend]])
    return [seen.attack,seen.defend]
  }
  assert.deepEqual(at(true),[5,3])
  assert.deepEqual(at(false),[5,6])
})

test('a crown warning expires when the rival has no turn left before scoring',()=>{
  const s=newWorld(1)
  s.order=['3','2','0','1']
  for(const i of ids.filter(i=>spots[i].level==='crown').slice(0,3))set(s,i,'2',2)
  s.turn=s.rounds*4-3;s.active='3'
  assert.equal(threat(s,'0'),'2')
  s.turn++;s.active='2'
  assert.equal(threat(s,'0'),'')
  s.turn+=2;s.active='1'
  assert.equal(threat(s,'0'),'')
})

test('only the very last turn skips regroup after attacks',()=>{
  for(const turn of [15,16])for(const mode of ['skip','wild','duel']){
    const s=newWorld(7,2)
    s.turn=turn;s.active=s.order[(turn-1)%2];s.phase='march';s.attacks=1
    if(mode==='skip')assert.ok(apply(s,s.active,{type:'next'}))
    else {
      set(s,'g2',s.active,5);set(s,'w2','',1)
      if(mode==='duel'){s.people=[s.active];s.duels=['draw']}
      assert.ok(march(s,'g2','w2',4))
      if(mode==='duel'){
        assert.ok(s.battle)
        while(s.battle)tick(s)
      }
    }
    if(mode==='wild'&&turn===15)assert.ok(apply(s,s.active,{type:'next'}))
    assert.equal(s.phase,turn===16?'finished':'regroup')
    assert.equal(!!s.winner,turn===16)
  }
})

test('with three colonies the middle corner is dealt out and the empty corner is better held',()=>{
  const middle=new Set<string>(),seats=['g','p','s','w']
  for(let seed=1;seed<40;seed++){
    const s=setupWorld(seed,3),empty=seats.findIndex(h=>!s.players.some(p=>p.home===h))
    middle.add(s.players.find(p=>p.home===seats[(empty+2)%4])!.id)
    for(const [id,post] of Object.entries(s.posts))if(id.startsWith(seats[empty]))
      assert.equal(post.troops.length,2+({crown:4,slope:2,foot:1} as Record<string,number>)[spots[id].level])
  }
  assert.equal(middle.size,3)
})
