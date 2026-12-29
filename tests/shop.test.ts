import test from 'node:test'
import assert from 'node:assert/strict'
import {shop,explain} from '../src/client/shop.ts'
import {newWorld,apply} from '../src/sim/world.ts'

test('Build only lists purchases with a valid preview and explains a missing resource',()=>{
  const s=newWorld(5,4,8,0)
  s.turn=9;s.phase='build';s.players[0].stock=[3,0,1,0]
  const {offers,missing,short}=shop(s)
  assert.deepEqual(offers.map(o=>o.name),['Recruit'])
  assert.equal(missing,'Wall needs 1 more sap, from the Woodpile')
  assert.deepEqual(short.map(o=>o.name+' '+o.needs),['Wall needs 1 more sap, from the Woodpile'])
  assert.equal(explain(s,offers[0].orders[0]),'Recruit costs 2 of your 3 leaves.')
  s.turn=17;s.players[0].stock=[3,3,3,3]
  assert.deepEqual(shop(s).offers.map(o=>o.name),['Wall','Recruit','Tunnel','Rush','Power-up'])
  for(const o of shop(s).offers)for(const a of o.orders)assert.ok(apply(structuredClone(s),'0',a))
})

test('Build on foot distinguishes the current spot from other spots on the same hill',()=>{
  const s=newWorld(0,2,5,1)
  s.turn=7;s.phase='build';s.players[0].stock=[3,3,3,3]
  const walls=shop(s).offers.find(o=>o.id==='wall')!.orders
  const preview=(id:string)=>explain(s,walls.find(a=>a.to===id)!,true)
  assert.match(preview('p1'),/here/)
  assert.match(preview('p2'),/Picnic south foot/)
  assert.match(preview('p3'),/Picnic southwest foot/)
  assert.match(preview('p6'),/Picnic crown/)
})
