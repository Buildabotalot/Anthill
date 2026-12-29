// Your own ant in a room, from the keys to the picture: a host at 60 steps a second, updates 20 times a second and a delay both ways.
import test from 'node:test'
import assert from 'node:assert/strict'
import { Prediction } from '../src/client/prediction.ts'
import { RoomDuel } from '../src/client/roomDuel.ts'
import { games } from '../src/sim/games.ts'
import { idle, stepDuel, type Arena, type Input } from '../src/sim/mini.ts'

const step=1000/60
function play(id:'sumo'|'cookie'|'soccer'|'sap',way:number){
  const g=games[id],host=g.init(['0','1'].map(id=>({id,speed:1,power:1,lives:3,shield:0})),477)
  const prediction=new Prediction(),view=new RoomDuel()
  const up:[number,Input,number][]=[],down:[number,Arena,number][]=[]
  let input:Input=idle,since=0,sequence=0,frame=0,model:Arena|undefined,target:Arena|undefined,cuts=0
  const drawn:{x:number,y:number,out:boolean}[]=[]
  const out=(p:Arena['ants'][0])=>!!p.respawn||!p.lives&&!p.falling
  for(;frame<1500&&!g.over(host);){
    const now=frame*step
    while(up.length&&up[0][0]<=now){[,input,sequence]=up.shift()!;since=frame}
    frame++
    const {x,y}=host.ants[0],gone=out(host.ants[0])
    stepDuel(g,host,{0:input})
    if(!gone&&!out(host.ants[0])&&Math.hypot(host.ants[0].x-x,host.ants[0].y-y)>.6)cuts++
    if(frame%3===0)down.push([now+way,structuredClone(host),sequence+frame-since])
    while(down.length&&down[0][0]<=now){
      const [,update,seen]=down.shift()!,was=model?.ants[0]
      target=update;model=structuredClone(update)
      if(was)Object.assign(model.ants[0],{x:was.x,y:was.y,height:was.height,tilt:was.tilt})
      prediction.reconcile(id,target,seen)
    }
    if(!model||!target)continue
    const waiting=!target.ants[0].lives||target.round?.rest||target.round?.ready
    const v=waiting?idle:g.bot(structuredClone(target),'0')
    prediction.advance(now,{0:v})
    if(frame%2===0)up.push([now+way,v,prediction.sequence])
    assert.ok(prediction.place(model.ants[0],target.ants[0],model.round))
    const p=view.frame(model,[1,0],now).ants[0]
    drawn.push({x:p.x,y:p.y,out:out(p)})
  }
  let uneven=0,moving=0,jumps=0
  for(let i=3;i<drawn.length;i++){
    const four=drawn.slice(i-3,i+1)
    if(four.some(p=>p.out))continue
    const steps=[1,2,3].map(n=>Math.hypot(four[n].x-four[n-1].x,four[n].y-four[n-1].y))
    if(steps[2]>.6){jumps++;continue}
    if(Math.max(...steps)<.03)continue
    moving++
    if(Math.max(...steps)>3*Math.min(...steps))uneven++
  }
  return {share:uneven/moving,moving,jumps,cuts}
}
for(const id of ['sumo','cookie','soccer','sap'] as const)for(const way of [5,60])
  test(id+': your own ant moves evenly and only jumps when the host resets it, '+way+' ms each way',()=>{
    const {share,moving,jumps,cuts}=play(id,way)
    assert.ok(moving>100)
    assert.ok(share<.12,'uneven in '+(100*share).toFixed()+'%')
    assert.ok(jumps<=cuts+1,jumps+' jumps for '+cuts+' resets')
  })
