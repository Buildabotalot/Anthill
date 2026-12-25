// When you walk up to a spot that isn't yours, the ants on it notice you and turn to face you. For looks only.
interface Mind { way:number; spin:number; sees:boolean; turning:boolean }
const minds=new Map<number,Mind>()
const chance=(n:number)=>{const v=Math.sin(n*127.1)*43758.5453;return v-Math.floor(v)}
// Some notice you sooner than others, so a troop doesn't turn as one.
export const notices=(seat:number)=>3+1.4*chance(seat+.2)
// way is where this ant would look if you weren't there, and the answer is where it looks now.
export function watch(seat:number,x:number,z:number,way:number,foe:{x:number;z:number}|null,dt:number){
  const dx=foe?foe.x-x:0,dz=foe?foe.z-z:0,far=foe?Math.hypot(dx,dz):Infinity
  let m=minds.get(seat)
  if(!m){
    if(far>notices(seat))return way
    minds.set(seat,m={way,spin:0,sees:true,turning:true})
  }
  m.sees=far<notices(seat)+(m.sees?.7:0)
  const to=(m.sees?Math.atan2(dx,dz):way)-m.way,gap=Math.atan2(Math.sin(to),Math.cos(to))
  // It lets you move a little before it turns again, so its feet aren't always shuffling.
  m.turning=!m.sees||Math.abs(gap)>(m.turning?.03:.22)
  m.spin+=((m.turning?Math.max(-4.6,Math.min(4.6,gap*7)):0)-m.spin)*(1-Math.exp(-14*dt))
  if(!m.turning&&Math.abs(m.spin)<.01)m.spin=0
  m.way+=m.spin*dt
  if(!m.sees&&Math.abs(gap)<.01&&Math.abs(m.spin)<.05)minds.delete(seat)
  return m.way
}
