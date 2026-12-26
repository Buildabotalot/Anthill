import test from 'node:test'
import assert from 'node:assert/strict'
import { games, type GameId } from '../src/sim/games.ts'
import { initDuel, stepDuel, type Input } from '../src/sim/mini.ts'
import { apply, newWorld } from '../src/sim/world.ts'
import { update } from '../src/sim/bots.ts'

const still:Input={x:0,y:0,a:false}
// Plays one bot against someone who never moves, and records when its button changes.
function presses(id:GameId,easy:boolean){
  const game=games[id],wanted:number[]=[],given:number[]=[]
  const watched={...game,
    bot(s:any,p:string){const v=game.bot(s,p);if(v.a!==(wanted.length%2===1))wanted.push(s.tick);return v},
    step(s:any,inputs:Record<string,Input>,dt:number){if(inputs['1'].a!==(given.length%2===1))given.push(s.tick);game.step(s,inputs,dt)}}
  const s=initDuel(watched as any,['0','1'].map(id=>({id,lives:3,speed:1,power:1,shield:0,easy:easy&&id==='1'})),5) as any
  while(!game.over(s)&&s.tick<900)stepDuel(watched as any,s,{0:still})
  return {wanted,given}
}
test('an Easy bot presses late, never early, and never skips a press',()=>{
  const {wanted,given}=presses('sprint',true),slips=given.map((t,i)=>t-wanted[i])
  assert.ok(given.length>8&&wanted.length-given.length<=1)
  assert.ok(Math.min(...slips)>=0&&Math.max(...slips)>0&&Math.max(...slips)<=9)
  const sharp=presses('sprint',false)
  assert.deepEqual(sharp.given,sharp.wanted.slice(0,sharp.given.length))
})
test('only Easy bots and the wild ants in an Easy match slip',()=>{
  for(const easy of [true,false]){
    const s=newWorld(2);if(easy)s.brains=[-1,-1,-1,-1]
    s.active='0';s.phase='march';s.attacks=3;s.people=['0'];s.duels=['sumo']
    s.posts.g1={owner:'0',troops:Array(6).fill(1),wall:false}
    assert.ok(apply(s,'0',{type:'march',from:'g1',to:'c1',count:5}))
    for(let i=0;i<5000&&!s.battle?.arena;i++)update(s,['0'])
    const slips=Object.fromEntries(s.battle!.arena!.ants.map(p=>[p.id,!!p.easy]))
    assert.deepEqual(slips,{0:false,wild:easy})
  }
})
