import test from 'node:test'
import assert from 'node:assert/strict'
import {shop,explain} from '../src/client/shop.ts'
import {newWorld,apply} from '../src/sim/world.ts'

test('Build only lists purchases with a valid preview and explains a missing resource',()=>{
  const s=newWorld(5,4,8,0)
  s.turn=9;s.phase='build';s.players[0].stock=[3,0,1,0]
  const {offers,missing}=shop(s)
  assert.deepEqual(offers.map(o=>o.name),['Recruit'])
  assert.equal(missing,'Wall needs 1 more sap')
  assert.equal(explain(s,offers[0].orders[0]),'Recruit: 1 more ant. Costs 2 of your 3 leaves.')
  s.turn=13;s.players[0].stock=[3,3,3,3]
  assert.deepEqual(shop(s).offers.map(o=>o.name),['Wall','Recruit','Tunnel','Rush','Power-up'])
  for(const o of shop(s).offers)for(const a of o.orders)assert.ok(apply(structuredClone(s),'0',a))
})
