// Simultaneous choices. Only read the controls at the bell, never publish intentions.
import { atan2 } from '../trig.ts'
import { HZ, random } from '../random.ts'
import { arena, idle, noise, result, startTick, stick, type Arena, type Input, type MiniGame } from '../mini.ts'

const rounds=7,choose=4*HZ,reveal=48,cycle=choose+reveal
export const tunnelX=[-4.6,0,4.6]
export interface Tunnels extends Arena {
  prizes:number[]
  picks:number[]
  previous:number[]
  banked:number[]
}

function shuffle(s:Tunnels){
  for(let i=2;i>0;i--){
    const j=Math.floor(random(s)*(i+1))
    const old=s.prizes[i];s.prizes[i]=s.prizes[j];s.prizes[j]=old
  }
}
export function tunnelClock(tick:number){
  const phase=tick%cycle
  return {round:Math.min(rounds,1+Math.floor(tick/cycle)),remaining:Math.max(0,choose-phase),showing:phase>=choose||tick===cycle*rounds}
}
function lane(v:Input){
  if(-v.y>.35&&-v.y>=Math.abs(v.x))return 1
  return Math.abs(v.x)>.35?(v.x<0?0:2):-1
}
function score(s:Tunnels,inputs:Record<string,Input>){
  const picks=s.picks=s.ants.map(p=>lane(inputs[p.id]??idle))
  s.previous=picks.map(pick=>s.prizes[pick]??0)
  s.banked=picks.map((pick,i)=>{
    if(pick<0||picks.some((k,j)=>j!==i&&pick===k))return 0
    const won=s.prizes[pick]
    s.scores![s.ants[i].id]+=won
    return won
  })
}
// Run up together after the bell. Leave a gap between rivals at a contested hole.
function run(s:Tunnels,t:number){
  const u=Math.min(1,Math.max(0,t/24))
  const travel=u*u*(3-2*u)
  s.ants.forEach((p,i)=>{
    const pick=s.picks[i]
    if(pick<0)return
    const group=s.picks.filter(k=>k===pick).length
    const slot=s.picks.slice(0,i).filter(k=>k===pick).length-(group-1)/2
    const [x,y]=p.start
    const nx=x+(tunnelX[pick]+slot*1.3-x)*travel
    const ny=y+(-.7+.32*Math.abs(slot)-y)*travel
    p.vx=(nx-p.x)*HZ;p.vy=(ny-p.y)*HZ
    p.x=nx;p.y=ny
    if(t===0){p.vx=p.vy=0}
    p.facing=p.vx||p.vy?atan2(p.vx,p.vy):Math.PI
  })
}

export const tunnels:MiniGame<Tunnels>={
  id:'tunnels',name:'Three Tunnels',category:'outsmart',seconds:cycle*rounds/HZ,
  howTo:'Hold left, up or right at zero. Pick alone to score.',
  init(fighters,seed){
    const s:Tunnels={...arena(fighters,seed,8,f=>f.lives-1),prizes:[1,2,3],picks:[],previous:[],banked:[]}
    shuffle(s)
    s.ants.forEach((p,i)=>{
      p.x=(i-(s.ants.length-1)/2)*2.4;p.y=3.1
      p.start=[p.x,p.y];p.facing=Math.PI
    })
    return s
  },
  step(s,inputs){
    startTick(s)
    const t=s.tick%cycle
    if(t===choose)score(s,inputs)
    if(t===0&&s.tick<rounds*cycle){shuffle(s);s.banked=[]}
    if(s.picks.length){
      if(t>=choose)run(s,t-choose)
      else if(s.tick<rounds*cycle&&t<=24)run(s,24-t)
    }
  },
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const clock=tunnelClock(s.tick)
    if(clock.showing)return idle
    // Only use the last public reveal. Take the big prize if the other
    // player left it open, otherwise risk a clash or try a quieter tunnel.
    const crowded=s.ants.length>2
    const open=!crowded&&s.previous.some((value,i)=>s.ants[i]!==p&&value<3)
    const read=noise(s,p,cycle,71)
    const high=crowded?.4:open?.85:.6
    const prize=read<high?3:read<(crowded?.76:.875)?2:1
    const pick=s.prizes.indexOf(prize)
    return stick(pick-1,pick===1?-1:0)
  },
  over:s=>s.tick>=rounds*cycle,result
}
