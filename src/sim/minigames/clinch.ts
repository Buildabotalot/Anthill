import type { Ant,Arena } from '../mini.ts'

// For banked points only. Even a tie keeps play open. The ceiling must
// include in-flight points, head starts and every remaining legal attempt.
export function clinched(s:Arena,ceiling:(p:Ant,i:number,bank:number)=>number){
  const scores=s.scores!
  let best=-Infinity,leader=-1
  for(let i=0;i<s.ants.length;i++){
    const n=scores[s.ants[i].id]
    if(n>best){best=n;leader=i}
    else if(n===best)leader=-1
  }
  if(leader<0)return false
  for(let i=0;i<s.ants.length;i++){
    const p=s.ants[i]
    if(i!==leader&&ceiling(p,i,scores[p.id])>=best)return false
  }
  return true
}

// Even losing immediately and in every remaining round cannot erase
// this lead. Leave any unresolved fall or simultaneous replay alone.
export function lifeLead(s:Arena,limit:number,spacing:number){
  const left=limit-s.tick
  if(s.ants.some(p=>p.falling||p.landed||p.offAt!==undefined||p.respawn))return false
  const r=s.round!
  const losses=Math.ceil(Math.max(0,left-(r.ready??0)-Math.max(0,r.rest-1))/spacing)
  let high=0,second=0
  for(const p of s.ants){
    if(p.lives>high){second=high;high=p.lives}
    else second=Math.max(second,p.lives)
  }
  return high>second+losses
}
