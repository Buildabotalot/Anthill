// Draw moving ants part of the way between the last two steps, so 60 steps a second look even on any screen.
// The real values go back after drawing, so the frame rate never changes a result.
// Method: https://gafferongames.com/post/fix_your_timestep/
import type { Arena } from '../sim/mini.ts'
import type { World } from '../sim/world.ts'

type Moving=Record<string,number>
const before=new WeakMap<object,Moving>()
function moving(world?:World|null,arena?:Arena|null){
  const duel=arena??world?.battle?.arena
  return [...world?.players.map(p=>[p.ant,['x','y','z','facing','walk']])??[],
    ...duel?[[duel,['tick']],...duel.ants.map(p=>[p,['x','y','height','facing']])]:[]] as [Moving,string[]][]
}
export function remember(world?:World|null,arena?:Arena|null){
  for(const [p] of moving(world,arena))before.set(p,{...p})
}
// Returns the function that puts the real values back.
export function blend(share:number,world?:World|null,arena?:Arena|null){
  const real:[Moving,Moving][]=[]
  for(const [p,keys] of moving(world,arena)){
    const old=before.get(p)
    // A new duel, a respawn or a longer hop than any ant can move is a cut.
    if(!old||old.respawn||Math.hypot(...['x','y','z','height'].map(k=>p[k]-old[k]||0))>2)continue
    real.push([p,Object.fromEntries(keys.map(k=>[k,p[k]]))])
    for(const k of keys){
      const change=p[k]-old[k]
      p[k]=old[k]+share*(k==='facing'?Math.atan2(Math.sin(change),Math.cos(change)):change)
    }
  }
  return ()=>{for(const [p,now] of real)Object.assign(p,now)}
}
