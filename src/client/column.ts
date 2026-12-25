// Gives the ants you see on foot some weight. For looks only: the game's own positions never change.

// Pushing something heavy holds the drawn ant back a little. It never falls further behind than half its length, so
// what you see and where you are still agree.
const most=.34
const held=new Map<string,{x:number;z:number;ox:number;oz:number;strain:number}>()
export function heave(id:string,x:number,z:number,load:number,dt:number){
  let h=held.get(id)
  if(!h||Math.hypot(x-h.x,z-h.z)>.6)held.set(id,h={x,z,ox:0,oz:0,strain:0})
  const dx=x-h.x,dz=z-h.z,moved=Math.hypot(dx,dz)
  // Seeds and crumbs hardly count. A bottle cap is about .04 and a sugar cube .1.
  h.strain+=(1-Math.exp(-Math.max(0,load-.008)/.035)-h.strain)*(1-Math.exp(-14*dt))
  const slow=.75*h.strain*(1-Math.hypot(h.ox,h.oz)/most)
  h.ox-=dx*slow;h.oz-=dz*slow
  // It catches up while it walks, so an ant that has stopped stays put.
  const back=Math.hypot(h.ox,h.oz),keep=back?Math.max(0,1-.3*moved*(1-h.strain)/back):0
  h.ox*=keep;h.oz*=keep;h.x=x;h.z=z
  return {x:x+h.ox,z:z+h.oz,strain:h.strain}
}
export function forget(){held.clear()}
