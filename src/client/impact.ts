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
