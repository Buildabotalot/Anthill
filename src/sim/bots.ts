// Choose legal colony orders and automate unoccupied seats between battles.
import { affordable,targets,useful } from './content.ts'
import { cap, spots } from './board.ts'
import { active, apply, available, returnTicks, victoryTicks, connected, destinations, joinOptions, neighbors, placements, sources, tick, travel,
  diveTicks, type Action, type World } from './world.ts'
import { HZ, random } from './random.ts'
import type { Input } from './mini.ts'
import { planned, plans } from './plan.ts'

// Rank reachable options by local pressure, breaking ties with seeded noise.
function front(s:World,i:string) {
  let best=0
  for(const n of neighbors(s,i)){
    const p=s.posts[n]
    if(p.owner===s.active)continue
    best=Math.max(best,(p.owner?9:5)+(spots[n].level==='crown'?5:0)-Math.min(5,p.troops.length*.45))
  }
  return best
}
function choose(s:World,list:string[],value:(id:string)=>number) {
  let best='',max=-Infinity
  for(const id of list){
    const score=value(id)+random(s)*2.5
    if(score>max){best=id;max=score}
  }
  return best
}
// Keep a garrison on crowns. Reinforce one first if an enemy has reached a slope.
function guard(s:World,i:string){
  if(i==='exile'||spots[i].level!=='crown')return 0
  return neighbors(s,i).some(n=>s.posts[n].owner&&s.posts[n].owner!==s.posts[i].owner)?4:2
}
function mobile(s:World,i:string){
  return Math.max(0,available(s,i)-guard(s,i))
}
// How a colony with a plan decides. A beginner's first rival has none.
export const decision=(s:World)=>s.brains[+s.active]<0?simple(s):planned(s,plans[s.brains[+s.active]])
function simple(s:World):Action {
  const p=active(s)
  if(s.phase==='harvest'){
    const g=s.grants[0]
    const to=choose(s,placements(s),i=>front(s,i)-Math.max(0,s.posts[i].troops.length-6)
      +(guard(s,i)===4&&s.posts[i].troops.length<5?6:0))
    const kind=g.kind<0?p.stock.indexOf(Math.min(...p.stock)):g.kind
    return {type:'place',to,count:to?Math.min(g.count,cap-s.posts[to].troops.length):0,kind}
  }
  if(s.phase==='build'){
    if(s.steps<8){
      const kind=p.stock.indexOf(Math.max(...p.stock))
      for(const build of ['rush','wall','dig','power','recruit']){
        if(!affordable(s,build,kind))continue
        if(build==='rush'||build==='power')return {type:'buy',build,kind,from:'',to:''}
        const list=targets(s,build,kind)
        if(!list.length)continue
        const first=choose(s,list,i=>front(s,i))
        if(build==='dig'){
          const to=choose(s,targets(s,build,kind,first),i=>s.posts[i].owner===p.id?-9:0)
          if(to)return {type:'buy',build,kind,from:first,to}
        }else return {type:'buy',build,kind,from:'',to:first}
      }
    }
    return {type:'next'}
  }
  if(s.phase==='march'){
    let best=-Infinity,action:Action={type:'next'}
    for(const from of p.reserve.length?['exile']:sources(s,s.active)){
      const count=mobile(s,from)
      if(!count)continue
      for(const to of destinations(s,from)){
        const target=s.posts[to],def=target.troops.length
        if(target.owner===s.active||(!target.owner&&count<=def))continue
        const rank=(spots[to].level==='crown'?6:spots[to].level==='slope'?2:0)
          + (target.owner?2:0)+Math.min(count-def,5)*1.25+random(s)*4
        if(rank>best){best=rank;action={type:'march',from,to,count}}
      }
    }
    return action
  }
  if(s.phase==='regroup'){
    const from=choose(s,sources(s,s.active).filter(i=>mobile(s,i)>0),i=>mobile(s,i)-front(s,i))
    if(from){
      const to=choose(s,connected(s,from).filter(i=>s.posts[i].troops.length<cap),i=>front(s,i))
      if(to&&front(s,to)>front(s,from))return {type:'regroup',from,to,count:Math.min(mobile(s,from),cap-s.posts[to].troops.length)}
    }
  }
  return {type:'pass'}
}
// Run the same duel in small batches on the map. Never shorten a human's chance to pile on.
function automaticBattle(s:World,humans:string[]){
  const b=s.battle!
  const hurry=s.botTicks>=7*HZ
  if(b.armies.some(a=>humans.includes(a.id))){b.automatic=false;return false}
  if(s.phase==='pile'){
    if(humans.some(id=>joinOptions(s,id).length))return false
    // Stop at the bot join tick so items and reinforcements are identical at either speed.
    b.automatic=true
    s.timer=Math.max(s.timer>260?261:1,s.timer-(hurry?90:14))
    tick(s)
    return true
  }
  if(!b.arena||!b.automatic&&s.phase!=='dive')return false
  b.automatic=true
  if(s.phase==='result'){
    // Even a one-round knockout needs time for the map result to register.
    s.timer=Math.min(hurry?6:HZ,s.timer)
    tick(s)
  }else{
    if(s.phase==='dive')s.phase='duel'
    for(let i=0;i<(hurry?128:28)&&s.phase==='duel';i++)tick(s)
  }
  return true
}
// Nobody waits on a clock once the people in a fight have answered it.
function hurry(s:World,humans:string[],input:Record<string,Input>){
  const b=s.battle!,inside=b.armies.filter(a=>humans.includes(a.id))
  if(s.phase==='pile'){
    const thinking=humans.some(id=>joinOptions(s,id).length)||inside.some(a=>
      a.item<0&&s.players[+a.id].items.some(item=>useful(b.game!,item)))
    if(s.timer<260&&!thinking)s.timer=Math.min(s.timer,30)
    return
  }
  // A new press from each of them starts the game, or moves the result along once it has been up for a second.
  // The title is up from a second into the dive.
  if(b.arena?.short&&s.phase!=='brief')return
  const brief=s.phase==='brief'||s.phase==='dive'&&!!b.arena&&s.timer<=diveTicks-HZ
  if(!brief&&(s.phase!=='result'||s.timer<=returnTicks||s.timer>returnTicks+victoryTicks-HZ)){delete b.ready;return}
  const ready=b.ready??={}
  for(const {id} of inside)if(!input[id]?.a)ready[id]||=1
  else if(ready[id]===1)ready[id]=2
  if(inside.length&&inside.every(a=>ready[a.id]===2)){
    if(brief)s.phase='brief'
    s.timer=brief?1:returnTicks;delete b.ready
  }
}
export function update(s:World,humans:string[],input:Record<string,Input>={}){
  s.people=humans
  // Keep long bot shopping trips and chains of captures from stretching the wait.
  if(!humans.includes(s.active)&&(!s.battle||s.battle.automatic)){
    if(++s.botTicks>=5*HZ)s.botDelay=1
  }
  if(s.intro>0&&!s.battle&&!s.winner){s.intro--;travel(s,input);return}
  const turn=s.turn
  if(s.phase==='pile'&&s.timer===260){
    for(const {id} of s.players){
      if(humans.includes(id))continue
      const from=choose(s,joinOptions(s,id).filter(i=>mobile(s,i)>0),i=>mobile(s,i))
      if(from && random(s)<.56)apply(s,id,{type:'join',from,to:s.battle!.to,count:mobile(s,from)})
      const index=s.players[+id].items.findIndex(item=>useful(s.battle!.game!,item))
      if(index>=0&&s.battle!.armies.some(a=>a.id===id))apply(s,id,{type:'item',index})
    }
  } else if(['harvest','build','march','regroup'].includes(s.phase)&&!humans.includes(s.active)&&--s.botDelay<=0) {
    const a=decision(s)
    if(!apply(s,s.active,a))throw new Error('Invalid bot action '+JSON.stringify(a))
  }
  if(s.battle&&automaticBattle(s,humans))return
  if(s.battle)hurry(s,humans,input)
  if(['harvest','build','march','regroup'].includes(s.phase))travel(s,input)
  // A bot can end its turn above. The next player's announcement needs the full clock.
  if(s.turn===turn)tick(s,input)
}
