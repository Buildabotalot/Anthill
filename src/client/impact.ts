import type { Arena, Hit } from '../sim/mini.ts'

// A second, lighter tap shouldn't cancel a knockback that's still visible.
export function recoil(s:Arena,id:string){
  let hit:Hit|undefined,amount=0
  for(const e of s.effects){
    if(e.kind!=='hit'||e.id!==id)continue
    const t=(s.tick-e.tick)/(7+9*e.strength)
    if(t<0||t>=1)continue
    const kick=4*t*(1-t)*e.strength
    if(kick>amount){amount=kick;hit=e}
  }
  return hit&&{hit,amount}
}

// Two sides of one collision, repeated frames and resent snapshots get one sound.
export function impactTrack(play:(strength:number)=>void){
  let seen=-1
  return (s:Arena)=>{
    if(s.tick<seen)seen=-1
    let peak=0
    for(const e of s.effects){
      if(e.kind==='hit'&&e.tick>seen&&s.tick-e.tick<7)peak=Math.max(peak,e.strength)
    }
    seen=s.tick
    if(peak)play(peak)
  }
}

export function playImpacts(url?:string){
  if(!url)return ()=>{}
  const pool=Array.from({length:4},()=>new Audio(url))
  let next=0
  return impactTrack(strength=>{
    const clip=pool[next++%pool.length]
    clip.currentTime=0
    clip.volume=.7*strength**1.4
    clip.preservesPitch=false
    clip.playbackRate=1.28-.48*strength
    void clip.play().catch(()=>{}) // Autoplay can be blocked until the first gesture.
  })
}
