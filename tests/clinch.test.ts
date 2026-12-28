import test from 'node:test'
import assert from 'node:assert/strict'
import { games } from '../src/sim/games.ts'
import { hoops,cross } from '../src/sim/minigames/hoops.ts'
import { toss } from '../src/sim/minigames/toss.ts'
import { sprint,beats } from '../src/sim/minigames/sprint.ts'
import { tug,exchanges } from '../src/sim/minigames/tug.ts'
import { jump } from '../src/sim/minigames/jump.ts'
import { tunnels } from '../src/sim/minigames/tunnels.ts'
import { bubble } from '../src/sim/minigames/bubble.ts'
import { crumb } from '../src/sim/minigames/crumb.ts'
import { soccer,regulation } from '../src/sim/minigames/soccer.ts'
import { snail } from '../src/sim/minigames/snail.ts'
import { curl } from '../src/sim/minigames/curl.ts'
import type { Arena,MiniGame } from '../src/sim/mini.ts'
const pair=['0','1'].map(id=>({id,lives:4,speed:1,power:1,shield:0}))
function edge<S extends Arena>(g:MiniGame<S>,s:S,amount:number){
  s.scores![0]=s.scores![1]+amount
  assert.ok(!g.over(s),g.id+' still allows a tie')
  s.scores![0]++
  assert.ok(g.over(s),g.id+' cannot be caught')
}
test('attempt ceilings include the last nut, cap and run, and nothing is cut off in the air',()=>{
  const h=hoops.init(pair,3)
  Object.assign(h.nuts[1],{left:1})
  edge(hoops,h,3)
  h.nuts[1].age=1
  assert.equal(hoops.over(h),false)
  const t=toss.init(pair,4)
  t.scores={0:101,1:0}
  assert.equal(toss.over(t),true)
  t.discs[1].age=1
  assert.equal(toss.over(t),false)
  const j=jump.init(pair,5)
  j.runs[1].left=1
  edge(jump,j,120)
  j.ants[0].height=1
  assert.equal(jump.over(j),false)
})
test('timing games count unplayed signals, including late packets',()=>{
  const s=sprint.init(pair,7)
  s.pulse=beats;s.tick=327;s.cue=300;s.delay={1:8}
  edge(sprint,s,3)
  s.tick=s.cue+36;s.ants[1].shield=1
  edge(sprint,s,1)
  const t=tug.init(pair,7)
  t.exchange=exchanges-1
  edge(tug,t,3)
  const d=snail.init(pair,7)
  d.tick=820;d.delay={1:9};d.next[1]=818
  edge(snail,d,5)
})
test('remaining goals, prizes, floating bubbles, bagged and future crumbs count',()=>{
  const t=tunnels.init(pair,9)
  t.history=[[],[],[],[]]
  edge(tunnels,t,3)
  const f=bubble.init(pair,9)
  f.tick=600
  edge(bubble,f,f.bubbles.length+1)
  const c=crumb.init(pair,9)
  c.tick=1690;c.food=[];c.bags[0]=[3]
  edge(crumb,c,4)
  const s=soccer.init(pair,9)
  s.pause=20;s.tick=regulation-52
  edge(soccer,s,2)
})
test('a third challenger keeps the game live and a stone can displace a leader',()=>{
  const s=hoops.init([...pair,{...pair[0],id:'2'}],1)
  s.nuts[1].left=0;s.scores![0]=7
  assert.ok(!hoops.over(s))
  s.nuts[2].left=2
  assert.ok(hoops.over(s))
  const c=curl.init(pair,11)
  c.scores![0]=10;c.sliders[1].left=1
  assert.ok(!curl.over(c))
  c.tick=1150;c.stones.push({id:'1',x:0,y:0,vx:.1,vy:0})
  assert.ok(!curl.over(c))
  c.stones[0].vx=0
  assert.ok(curl.over(c))
})
test('survival leaders must survive every possible remaining round',()=>{
  for(const id of ['draw','cookie','hose','berry','twig','sumo'] as const){
    const game=games[id],s=game.init(pair,8)
    s.tick=Math.round((game.seconds+(id==='berry'?0:game.overtime??0))*60)-1
    s.round!.ready=0;s.round!.rest=1
    s.ants[1].lives=3
    assert.ok(!game.over(s),id)
    s.ants[1].lives=2
    s.round!.rest=0
    assert.ok(!game.over(s),id+' plays out the round')
    s.round!.rest=1
    assert.ok(game.over(s),id)
  }
})

test('only a tie earns a final Berry throw',()=>{
  const g=games.berry,s=g.init(pair,84)
  s.tick=g.seconds*60
  s.ants[1].lives=s.ants[0].lives
  assert.ok(!g.over(s))
  s.ants[1].lives--
  assert.ok(g.over(s))
  s.ants[1].lives++
  s.tick+=180
  assert.ok(g.over(s))
})
