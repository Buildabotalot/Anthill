// Draw moving ants part of the way between the last two steps, so 60 steps a second look even on any screen.
// The real values go back after drawing, so the frame rate never changes a result.
// Method: https://gafferongames.com/post/fix_your_timestep/
import type { Ant, Arena, Rotation } from '../sim/mini.ts'
import type { World } from '../sim/world.ts'

// Normalized interpolation along the short arc between two nearby physics steps.
const upright={x:0,y:0,z:0,w:1}
export function blendTilt(a:Rotation|null,b:Rotation|null,t:number){
  if(!a&&!b)return null
  a??=upright;b??=upright
  const f=a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w<0?-t:t
  const x=a.x*(1-t)+b.x*f,y=a.y*(1-t)+b.y*f,z=a.z*(1-t)+b.z*f,w=a.w*(1-t)+b.w*f
  const length=Math.hypot(x,y,z,w)
  return {x:x/length,y:y/length,z:z/length,w:w/length}
}
type Moving=Record<string,number>
const previousTilt=new WeakMap<Ant,Rotation|null>()
const before=new WeakMap<object,Moving>()
function moving(world?:World|null,arena?:Arena|null){
  const duel=arena??world?.battle?.arena
  return [...world?.players.map(p=>[p.ant,['x','y','z','facing','walk']])??[],
    ...duel?.rock?[[duel.rock,['x','z']]]:[],
    ...duel?[[duel,['tick']],...duel.ants.map(p=>[p,['x','y','height','facing']])]:[]] as [Moving,string[]][]
}
export function remember(world?:World|null,arena?:Arena|null){
  for(const [p] of moving(world,arena))before.set(p,{...p})
  for(const p of (arena??world?.battle?.arena)?.ants??[])previousTilt.set(p,p.tilt)
}
// Returns the function that puts the real values back.
export function blend(share:number,world?:World|null,arena?:Arena|null){
  const real:[Moving,Moving][]=[]
  for(const [p,keys] of moving(world,arena)){
    const old=before.get(p)
    // A new duel, a respawn or a longer hop than any ant can move is a cut.
    if(!old||old.respawn&&p.offAt===undefined||Math.hypot(...['x','y','z','height'].map(k=>p[k]-old[k]||0))>2)continue
    real.push([p,Object.fromEntries(keys.map(k=>[k,p[k]]))])
    for(const k of keys){
      const change=p[k]-old[k]
      p[k]=old[k]+share*(k==='facing'?Math.atan2(Math.sin(change),Math.cos(change)):change)
    }
  }
  const tilts:[Ant,Rotation|null][]=[]
  for(const p of (arena??world?.battle?.arena)?.ants??[]){
    const old=previousTilt.get(p)
    if(old===undefined||p.respawn&&p.offAt===undefined||(!old&&!p.tilt))continue
    tilts.push([p,p.tilt])
    p.tilt=blendTilt(old,p.tilt,share)
  }
  return ()=>{
    for(const [p,now] of real)Object.assign(p,now)
    for(const [p,q] of tilts)p.tilt=q
  }
}
