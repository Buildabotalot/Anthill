import test from 'node:test'
import assert from 'node:assert/strict'
import { drain,leaf,leafWidth,rim,width } from '../src/sim/minigames/drain.ts'
import { DT } from '../src/sim/random.ts'
import { stick } from '../src/sim/mini.ts'

const pair=['0','1'].map(id=>({id,speed:1,power:1,lives:5,shield:0}))
test('a single jump can take either route from each even landing',()=>{
  for(let k=1;k<rim;k+=2)for(const shortcut of [false,true]){
    const s=drain.init(pair,57),[p,q]=s.ants
    q.cooldown=200
    const near=s.ledges[k],far=leaf(s,k)!
    assert.equal(leaf(s,k+1),undefined)
    assert.ok(leafWidth<width/2)
    assert.ok(Math.abs(far-s.ledges[k-1])>Math.abs(near-s.ledges[k-1]))
    Object.assign(p,{x:s.ledges[k-1],height:2*(k-1),layer:k-1,safe:180})
    let bounced=false
    for(let i=0;i<130;i++){
      const x=bounced?s.ledges[k+1]:shortcut?far:near
      drain.step(s,{0:stick(x-p.x,0,i===0)},DT)
      if(p.vh===0)break
      if(p.layer===k&&p.vh>0)bounced=true
    }
    assert.equal(bounced,shortcut)
    assert.equal(p.layer,k+Number(shortcut))
    assert.equal(p.vh,0)
    assert.equal(s.best[0],p.layer*2)
  }
})
test('missing the narrow edge leaves the climber falling unless bark catches it',()=>{
  for(const bark of [0,1]){
    const s=drain.init(pair,19),p=s.ants[0]
    Object.assign(p,{x:leaf(s,1)!-leafWidth-.2,height:2.01,vh:-1,shield:bark})
    drain.step(s,{},DT)
    assert.equal(p.vh>0,!!bark)
    assert.equal(p.shield,0)
  }
})
