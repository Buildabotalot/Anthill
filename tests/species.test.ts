import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, forecast, newWorld, type World } from '../src/sim/world.ts'
import { update } from '../src/sim/bots.ts'
import { type Species } from '../src/sim/species.ts'

// The first colony plays the species under test, and nobody else has a power.
const play=(key?:Species)=>newWorld(3,4,8,0,key?[key]:[])
function set(s:World,i:string,id:string,n:number){s.posts[i]={owner:id,troops:Array(n).fill(1),wall:false}}
function turnOf(s:World,turn:number){s.turn=turn-1;s.phase='regroup';assert.ok(apply(s,s.active,{type:'pass'}));assert.equal(s.turn,turn)}
function until(s:World,done:()=>boolean){for(let i=0;i<5000&&!done();i++)update(s,s.people)}
function fight(s:World,from:string,to:string,count:number,win:boolean){
  s.people=['0'];s.duels=['sumo'];s.phase='march';s.attacks=3
  assert.ok(apply(s,'0',{type:'march',from,to,count}))
  until(s,()=>!!s.battle?.arena)
  for(const p of s.battle!.arena!.ants)p.lives=(p.id==='0')===win?5:0
  until(s,()=>!s.battle)
}
test('fire ants get two thirds of a beaten attack home, and other species half',()=>{
  for(const [key,fall] of [['fire',3],[undefined,4]] as const){
    const s=play(key);set(s,'g1','0',8);set(s,'c1','',3)
    assert.equal(forecast(s,'g1','c1',7).fall,fall)
    fight(s,'g1','c1',7,false)
    assert.equal(s.posts.g1.troops.length,8-fall)
  }
})
test('bullet ants defend slopes and crowns with an extra life, and the ground without one',()=>{
  const s=play('bullet');s.active='1'
  set(s,'c5','0',3);set(s,'c1','1',4);set(s,'g1','0',3)
  const plain=play();plain.active='1'
  set(plain,'c5','0',3);set(plain,'c1','1',4);set(plain,'g1','0',3)
  assert.equal(forecast(s,'c1','c5',3).defend,forecast(plain,'c1','c5',3).defend+1)
  assert.equal(forecast(s,'c1','g1',3).defend,forecast(plain,'c1','g1',3).defend)
})
test('steel blue ants can attack two rivals a turn from round 5',()=>{
  const s=play('blue'),fights=[]
  for(let turn=1;turn<=17;turn+=4){turnOf(s,turn);fights.push(s.fights)}
  assert.deepEqual(fights,[1,1,1,1,2])
})
test('a honeypot home hill stores one extra resource every turn',()=>{
  const s=play('honeypot'),plain=play()
  for(const turn of [5,9]){turnOf(s,turn);turnOf(plain,turn)}
  assert.deepEqual(s.players[0].stock.map((n,k)=>n-plain.players[0].stock[k]),[3,0,0,0])
})
test('weaver ants wall their highest bare spot every turn',()=>{
  const s=play('weaver'),walls=()=>Object.values(s.posts).filter(p=>p.wall&&p.owner==='0').length
  assert.equal(walls(),1)
  turnOf(s,5)
  assert.equal(walls(),2)
})
test('silver ants gain one ant on the first wild spot they take each turn',()=>{
  const s=play('silver');set(s,'g1','0',12);set(s,'c1','',1);set(s,'c5','',1)
  fight(s,'g1','c1',10,true)
  assert.equal(s.last!.kept,9)
  assert.equal(s.posts.c1.troops.length,s.last!.kept+1)
  fight(s,'c1','c5',9,true)
  assert.equal(s.last!.kept,8)
  assert.equal(s.posts.c5.troops.length,s.last!.kept)
})
