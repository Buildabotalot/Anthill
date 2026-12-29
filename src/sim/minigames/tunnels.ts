import { clinched } from './clinch.ts'
// Shuffle once so players can watch each other instead of relearning the keys.
import { atan2,sin } from '../trig.ts'
import { HZ, random } from '../random.ts'
import { arena, lead, idle, noise, result, startTick, stick, type Arena, type Input, type MiniGame } from '../mini.ts'

export const rounds=5
export const plays=(s:Arena)=>s.short?4:rounds
const cycle=4*HZ,rematch=2.5*HZ,hold=18
export const tunnelX=[-4.6,0,4.6]
export interface Tunnels extends Arena {
  began:number
  prizes:number[]
  picks:number[]
  history:number[][]
  privatePicks?:number[]
  banked:number[]
}

function shuffle(s:Tunnels){
  for(let i=2;i>0;i--){
    const j=Math.floor(random(s)*(i+1))
    const old=s.prizes[i];s.prizes[i]=s.prizes[j];s.prizes[j]=old
  }
}
function duration(s:Tunnels){
  const shared=s.picks.some((k,i)=>k>=0&&s.picks.indexOf(k)!==i)
  return shared&&!s.banked.some(Boolean)?(s.short?120:rematch):(s.short?144:cycle)
}
const grace=(s:Tunnels)=>s.delay?Math.max(0,...Object.values(s.delay)):0
export function tunnelClock(s:Tunnels){
  const elapsed=s.tick-s.began
  return {round:Math.min(plays(s),s.history.length+1),remaining:s.history.length===plays(s)?0:Math.max(0,duration(s)-elapsed),
    clash:duration(s)===(s.short?120:rematch),showing:s.history.length>0&&elapsed<reveal(s),out:elapsed>=reveal(s)/2}
}
function lane(v:Input){
  if(-v.y>.35&&-v.y>=Math.abs(v.x))return 1
  return Math.abs(v.x)>.35?(v.x<0?0:2):-1
}
function counter(prize:number){return prize%3+1}

function score(s:Tunnels){
  const picks=s.picks=s.privatePicks!
  delete s.privatePicks
  const prizes=picks.map(k=>s.prizes[k]??0)
  s.history.push(prizes)
  // Shared tunnels cancel first. Two remaining picks face off, with 1 stealing 3.
  const solo=prizes.filter(n=>n&&prizes.indexOf(n)===prizes.lastIndexOf(n))
  s.banked=prizes.map((n,i)=>{
    const p=s.ants[i]
    if(n&&p.shield&&!solo.includes(n)){
      p.shield--;s.scores![p.id]++
      return 1
    }
    if(!solo.includes(n)||solo.length===2&&solo.includes(counter(n)))return 0
    const won=solo.length===2?Math.max(...solo):n
    s.scores![s.ants[i].id]+=won
    return won
  })
}
// How long the ants take to dive in and come back out with what they won.
export const reveal=(s:Tunnels)=>Math.min(90,duration(s)-54)
export const mouthZ=-2.55
// The rim is a low bank of soil, and past it the hole drops away.
const slope=(d:number)=>.45*Math.max(0,1-((d-1.23)/.8)**2)**2-Math.max(0,1-d/.99)*2.6
// Everyone runs together after the bell. Alone, you go in and come back out. Ants that picked the same hole jam in the mouth and bounce off.
function run(s:Tunnels,t:number){
  const end=reveal(s),ease=(u:number)=>{const v=Math.min(1,Math.max(0,u));return v*v*(3-2*v)}
  s.ants.forEach((p,i)=>{
    const pick=s.picks[i]
    if(pick<0)return
    const group=s.picks.filter(k=>k===pick).length,jam=group>1
    const slot=s.picks.slice(0,i).filter(k=>k===pick).length-(group-1)/2
    const [x,y]=p.start,reach=jam?.32:.4,far=mouthZ+(jam?1.55+.2*Math.abs(slot):0)
    const travel=t<end/2?ease(t/(end*reach)):1-ease((t-end*(1-reach))/(end*reach))
    const nx=x+(tunnelX[pick]+slot*1.05-x)*travel,ny=y+(far-y)*travel
    const bump=jam?.28*Math.max(0,sin((t-end*reach)/8*Math.PI))*Number(t>end*reach&&t<end*reach+8):0
    p.vx=(nx-p.x)*HZ;p.vy=(ny-p.y)*HZ
    p.x=nx;p.y=ny;p.height=slope(Math.hypot(nx-tunnelX[pick],ny-mouthZ))+bump
    if(t===0||t>=end){p.vx=p.vy=0;p.height=0}
    // Down the hole on the way in, back to your place on the way out.
    p.facing=t>=end||jam&&t>=end*reach&&t<end*(1-reach)?Math.PI:p.vx||p.vy?atan2(p.vx,p.vy):p.facing
  })
}

export const tunnels:MiniGame<Tunnels>={
  id:'tunnels',name:'Three Tunnels',category:'outsmart',seconds:cycle*rounds/HZ,
  howTo:'Hold through zero. 3 beats 2, 2 beats 1, 1 steals 3. Same pick scores 0.',
  init(fighters,seed){
    const s:Tunnels={...arena(fighters,seed,8,f=>f.lives-1+Number(lead(fighters,f)>=2)),began:0,prizes:[1,2,3],picks:[],history:[],banked:[]}
    shuffle(s)
    s.ants.forEach((p,i)=>{
      p.x=(i-(s.ants.length-1)/2)*2.4;p.y=3.1
      p.start=[p.x,p.y];p.facing=Math.PI
    })
    return s
  },
  step(s,inputs){
    startTick(s)
    const t=s.tick-s.began,limit=duration(s)
    if(t>limit-hold){
      // A steady direction through the bell qualifies. Never send this buffer to rivals.
      s.privatePicks=s.ants.map((p,i)=>{
        // Check the same 18 ticks for everyone, including releases just
        // before zero. Wait for the last credited input before revealing.
        const at=t-(s.delay?.[p.id]??0)
        if(at<=limit-hold||at>limit)return s.privatePicks?.[i]??-1
        const k=lane(inputs[p.id]??idle)
        return at===limit-hold+1||s.privatePicks?.[i]===k?k:-1
      })
    }
    if(t===limit+grace(s)){score(s);s.began=s.tick}
    if(s.picks.length&&t<=reveal(s))run(s,t)
  },
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const last=s.history.at(-1),prev=s.history.at(-2)
    const rivals=s.ants.flatMap((a,i)=>a!==p&&last?.[i]?[i]:[])
    const rival=rivals[Math.floor(noise(s,p,1e6,s.history.length*101+42)*rivals.length)]
    const n=last?.[rival]
    // Read only revealed choices. Repeats invite a counter, which can itself be baited.
    const predict=n&&noise(s,p,1e6,s.history.length*101+71)<(prev?.[rival]===n ? .62 : .15)
    const prize=predict?counter(n):[1,1,1,2,2,2,3,3][Math.floor(noise(s,p,1e6,s.history.length*101+93)*8)]
    const pick=s.prizes.indexOf(prize)
    return stick(pick-1,pick===1?-1:0)
  },
  over:s=>s.history.length===plays(s)||s.tick>=rounds*(cycle+grace(s))||
    clinched(s,(_p,_i,n)=>n+3*(plays(s)-s.history.length)),result
}
