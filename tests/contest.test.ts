import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { berry, flight, splash } from '../src/sim/minigames/berry.ts'
import { stepDuel, stick } from '../src/sim/mini.ts'
import { DT } from '../src/sim/random.ts'
const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))

test('the hose starts clear of every mark for the first three seconds',()=>{
  for(let n=2;n<=4;n++)for(let seed=1;seed<=12;seed++){
    const g=games.hose,s=g.init(Array.from({length:n},(_,i)=>({...pair[0],id:String(i)})),seed)
    while(s.tick<180)g.step(s,{},DT)
    assert.ok(s.ants.every(p=>p.lives===5&&!p.respawn))
    while(s.tick<240)g.step(s,{},DT)
    assert.ok(s.ants.some(p=>p.offAt!==undefined||p.lives<5))
  }
})

test('jumping over the hose saves a life, then both start planted again',()=>{
  const g=games.hose,s=g.init(pair,9)
  while(!s.round!.rest&&s.tick<250)g.step(s,{0:{x:0,y:0,a:s.tick===183}},DT)
  assert.equal(s.round!.winner,'0')
  assert.equal(s.ants[1].lives,4)
  while(s.round!.rest)stepDuel(g,s,{})
  assert.ok(s.ants.every(p=>!p.respawn&&!p.cooldown&&!p.height))
})

test('moving while throwing still hits a rival in the two keyboard pattern',()=>{
  const s=berry.init(pair,10)
  const keys=(d:string,a:boolean)=>stick(+d.includes('d')-+d.includes('a'),+d.includes('s')-+d.includes('w'),a)
  for(let i=0;i<90&&!berry.over(s);i++){
    const a=i%2===0,b=i%3===1
    const red=['w','w','wd','d','a','s','a','w'][i%8],blue=['a','d','w','s'][Math.floor(i%8/2)]
    for(let t=0;t<8+(a||b?25:0);t++){
      stepDuel(berry,s,{0:keys(red,a&&t<25),1:keys(blue,b&&t<25)})
      if(s.tick<180)assert.ok(s.ants.every(p=>p.lives===5))
    }
  }
  assert.ok(berry.over(s)&&s.tick<=22*60)
  assert.ok(s.ants[0].lives+s.ants[1].lives<=7)
})

test('the splash ring is the hit boundary even for a one-life defender',()=>{
  for(const lives of [1,3,5])for(const offset of [-.01,.01]){
    const s=berry.init([pair[0],{...pair[1],lives}],13)
    const p=s.ants[1]
    p.safe=0
    s.shots.push({x:splash+offset,y:p.y,from:{x:0,y:5},id:'0',age:flight-1})
    berry.step(s,{},DT)
    assert.equal(p.lives,lives-Number(offset<0))
  }
})

test('a berry follows its advertised arc, cracks cover, and a fresh round restores it',()=>{
  const g=berry,s=g.init(pair,23)
  const p=s.ants[0]
  for(let i=0;i<3;i++){
    s.shots.push({...s.cubes[3],from:{x:0,y:5},id:p.id,age:flight-1})
    g.step(s,{},DT)
    assert.equal(s.cubes[3].hp,2-i)
  }
  const q=s.ants[1];q.safe=0
  s.shots.push({x:q.x,y:q.y,from:{x:0,y:5},id:p.id,age:flight-1})
  g.step(s,{},DT)
  assert.equal(q.lives,4)
  while(s.round!.rest)g.step(s,{},DT)
  assert.equal(s.cubes[3].hp,3)
  assert.equal(s.shots.length,0)
})

test('the golden crumb is worth three back at the nest, and can be stolen',()=>{
  const g=games.crumb,s=g.init(pair,68) as import('../src/sim/minigames/crumb.ts').Rush
  const [a,b]=s.ants
  s.tick=899;s.food=[]
  a.x=a.y=0
  g.step(s,{},DT)
  assert.deepEqual(s.bags[0],[3])
  b.x=2.5;b.y=0
  g.step(s,{1:{x:0,y:0,a:true}},DT)
  assert.deepEqual(s.bags[0],[3])
  b.x=1.4
  g.step(s,{1:{x:1,y:0,a:true}},DT)
  assert.deepEqual(s.bags[0],[3])
  g.step(s,{1:{x:-1,y:0,a:true}},DT)
  g.step(s,{1:{x:-1,y:0,a:true}},DT)
  assert.equal(s.bags[0].length,0)
  assert.equal(s.food[0].value,3)
  b.x=b.start[0];b.y=b.start[1];s.bags[1]=[3]
  g.step(s,{},DT)
  assert.equal(s.scores![1],7)
})

test('the whole short climb fits eight ledges and ends on the rim',async()=>{
  const {drain,rim}=await import('../src/sim/minigames/drain.ts')
  const s=drain.init(pair,32)
  assert.equal(s.ledges.length,9)
  Object.assign(s.ants[0],{x:0,height:2*rim+.01,vh:-2,layer:rim-1})
  drain.step(s,{},DT)
  assert.equal(s.scores![0],16)
  assert.ok(drain.over(s))
})

test('drain ledges are shared, smaller armies wait at the bottom and water washes back two ledges',()=>{
  const g=games.drain,s=g.init([pair[0],{...pair[1],lives:2}],4)
  const [a,b]=s.ants
  assert.equal(a.cooldown,0)
  assert.equal(b.cooldown,20)
  Object.assign(a,{height:8,layer:4,x:0})
  s.tick=1080
  g.step(s,{},DT)
  assert.equal(a.stun,30)
  for(let k=0;k<30;k++)g.step(s,{},DT)
  assert.equal(a.height,4)
  assert.equal(b.cooldown,0)
})

test('flooding ends the climb when the only free climber holds the best landing',async()=>{
  const {drain,flooded,rim}=await import('../src/sim/minigames/drain.ts')
  const s=drain.init(pair,34)
  const p=s.ants[0]
  Object.assign(p,{layer:2,height:4,x:s.ledges[2]})
  stepDuel(drain,s,{0:{x:0,y:0,a:false},1:{x:0,y:0,a:false}})
  assert.equal(s.best[0],4)
  while(!drain.over(s)&&s.tick<1500)drain.step(s,{},DT)
  assert.ok(drain.over(s)&&!flooded(s))
  assert.ok(s.water<2*rim)
  assert.deepEqual(s.scores,{0:4,1:0})
  assert.equal(drain.result(s).ranking[0],'0')
  const end=s.tick
  stepDuel(drain,s,{})
  assert.equal(s.tick,end)
})

test('a climber can still reach the rim until the water covers it',async()=>{
  const {drain,rim,stranded}=await import('../src/sim/minigames/drain.ts')
  const s=drain.init(pair,8)
  s.tick=Math.round(drain.seconds*60)-2
  const [a,b]=s.ants
  Object.assign(a,{height:14,layer:7,x:s.ledges[7],safe:10})
  s.best[b.id]=14 // The remaining climber must escape to win outright.
  b.safe=10
  drain.step(s,{},DT)
  assert.ok(!drain.over(s)&&stranded(s,b))
  drain.step(s,{1:{x:0,y:0,a:true}},DT)
  assert.equal(b.vh,0)
  assert.equal(s.water,2*rim)
  assert.ok(drain.over(s))
})

test('three extra acorns buy three shots without also scoring a point',async()=>{
  const {hoops}=await import('../src/sim/minigames/hoops.ts')
  const s=hoops.init([pair[0],{...pair[1],lives:2}],8)
  assert.equal(s.nuts[0].left-s.nuts[1].left,3)
  assert.deepEqual(s.scores,{0:0,1:0})
})

test('acorn points are earned on the downward crossing, never on release',async()=>{
  const {hoops,cross,hoop}=await import('../src/sim/minigames/hoops.ts')
  const s=hoops.init(pair,71)
  Object.assign(s.nuts[0],{...hoop(s,cross),age:0})
  for(let t=0;t<cross-1;t++)hoops.step(s,{},DT)
  assert.equal(s.scores![0],0)
  hoops.step(s,{},DT)
  assert.equal(s.scores![0],3)
})

for(const id of ['draw','twig'] as const)test(id+' gives everyone three safe seconds even on a held input',()=>{
  const g=games[id]
  for(let n=2;n<=4;n++)for(let seed=0;seed<16;seed++){
    const s=g.init(Array.from({length:n},(_,i)=>({...pair[0],id:String(i)})),seed)
    const held={0:{x:0,y:1,a:true}}
    while(s.tick<180)stepDuel(g,s,held)
    assert.ok(s.ants.every(p=>p.lives===5&&p.offAt===undefined))
    assert.equal(s.round!.n,1)
    if(id==='twig')assert.notEqual((s as import('../src/sim/minigames/twig.ts').Twig).angle,0)
    while(s.tick<(id==='twig'?600:360)&&!s.round!.rest)stepDuel(g,s,held)
    assert.ok(s.round!.rest)
  }
})

test('Quick Draw punishes false starts, accepts the signal tick and ignores a held button',async()=>{
  const {draw}=await import('../src/sim/minigames/draw.ts')
  const s=draw.init(pair,22),a={x:0,y:0,a:true}
  while(s.round!.ready)draw.step(s,{},DT)
  draw.step(s,{0:a},DT)
  assert.equal(s.ants[0].lives,4)
  do draw.step(s,{0:a},DT)
  while(s.round!.rest||s.round!.ready)
  while(s.tick<s.dropAt-1)draw.step(s,{0:a},DT)
  assert.equal(s.ants[0].lives,4)
  draw.step(s,{0:a,1:a},DT)
  assert.equal(s.round!.winner,'1')
})

test('twig rolls under jumping ants and carries grounded ants into the water',()=>{
  const g=games.twig,s=g.init(pair,36)
  s.tick=s.round!.began+30
  const [a,b]=s.ants
  a.y=b.y=0
  g.step(s,{0:{x:0,y:0,a:true}},DT)
  assert.equal(a.y,0)
  assert.notEqual(b.y,0)
  for(let i=0;i<160&&!s.round!.rest;i++)g.step(s,{},DT)
  assert.ok(s.round!.rest)
  for(let i=0;i<22;i++)g.step(s,{},DT)
  assert.ok(s.ants.some(p=>p.height<=-3.4))
})

test('pea crosses the line only inside a goal, then the kickoff resets every position',async()=>{
  const {soccer}=await import('../src/sim/minigames/soccer.ts')
  const s=soccer.init(pair,82)
  Object.assign(s.pea,{x:9.48,y:4,vx:15,last:'0'})
  soccer.step(s,{},DT)
  assert.ok(s.pea.vx<0)
  assert.equal(s.scores![0],4)
  Object.assign(s.pea,{y:1,vx:15})
  soccer.step(s,{},DT)
  assert.equal(s.scores![0],5)
  assert.ok(s.pause)
  while(s.pause)soccer.step(s,{},DT)
  assert.equal(s.pea.x,0)
  assert.equal(s.pea.last,'')
})

test('only a tie at the top earns up to five more seconds of Pea Soccer',async()=>{
  const {soccer,pitch,regulation,finalWhistle}=await import('../src/sim/minigames/soccer.ts')
  const s=soccer.init([...pair,{...pair[0],id:'2'}],9)
  s.tick=regulation
  s.scores={0:5,1:4,2:4}
  assert.ok(soccer.over(s))
  s.scores[1]=5
  assert.ok(!soccer.over(s))
  const goal=pitch(3)[1]
  Object.assign(s.pea,{x:goal.x*.92,y:goal.y*.92,vx:2*goal.x,vy:2*goal.y,last:'0'})
  soccer.step(s,{},DT)
  assert.ok(soccer.over(s))
  assert.equal(soccer.result(s).ranking[0],'0')
  const tie=soccer.init([pair[0],{...pair[1],defender:true}],11)
  tie.tick=regulation
  while(tie.tick<finalWhistle){
    assert.ok(!soccer.over(tie))
    soccer.step(tie,{},DT)
  }
  assert.ok(soccer.over(tie))
  assert.equal(soccer.result(tie).ranking[0],'1')
})

test('a fresh press in midair delays takeoff even if the ant lands immediately',()=>{
  const g=games.drain,s=g.init(pair,10)
  for(const p of s.ants)Object.assign(p,{height:.01,vh:-1})
  const jump={x:0,y:0,a:true}
  g.step(s,{0:jump},DT)
  g.step(s,{},DT)
  g.step(s,{0:jump,1:jump},DT)
  assert.equal(s.ants[0].vh,0)
  assert.ok(s.ants[1].vh>0)
  assert.ok(s.ants[0].hop>0)
})

test('watching the roll and jumping before each reversal buys four seconds on average',async()=>{
  const {twig}=await import('../src/sim/minigames/twig.ts')
  let ticks=0
  for(let seed=1;seed<=40;seed++){
    const s=twig.init(pair,seed),p=s.ants[0],history:number[]=[]
    s.tick=180
    p.y=0
    while(!p.offAt&&s.tick<720){
      const age=s.tick-180
      history.push(s.spin)
      const need=-(history[Math.max(0,age-12)]+p.y*4.5)
      const stride=.22+5.38*Math.min(1,Math.max(0,age-12)/50)
      const y=Math.abs(need)<stride*.35?0:Math.sign(need)
      const input={x:0,y,a:s.reverse-age===5}
      // Keep the other rider aboard to measure a single run through the reversals.
      Object.assign(s.ants[1],{y:0,vy:0,hop:15})
      twig.step(s,{0:input},DT)
    }
    ticks+=s.tick-180
  }
  assert.ok(ticks>=40*4*60)
})

test('late in a round the hose clears a jump just past its peak but catches a low one',()=>{
  const g=games.hose,s=g.init(pair,99)
  // The arm crosses both marks exactly halfway through this tick.
  Object.assign(s,{tick:360,angle:-.02,rate:.04,direction:1})
  Object.assign(s.ants[0],{x:4.5,y:0,hop:10})
  Object.assign(s.ants[1],{x:-4.5,y:0,hop:9})
  g.step(s,{},DT)
  assert.equal(s.ants[0].lives,5)
  assert.equal(s.ants[1].lives,4)
})
