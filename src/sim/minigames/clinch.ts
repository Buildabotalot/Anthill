import type { Ant,Arena } from '../mini.ts'

// For banked points only. Even a tie keeps play open. The ceiling must
// include in-flight points, head starts and every remaining legal attempt.
// Games with throws or jumps wait for them to land before asking.
export function clinched(s:Arena,ceiling:(p:Ant,i:number,bank:number)=>number){
  const scores=s.scores!
  let best=-Infinity,leader=-1
  for(let i=0;i<s.ants.length;i++){
    const n=scores[s.ants[i].id]
    if(n>best){best=n;leader=i}
    else if(n===best)leader=-1
  }
  if(leader<0)return false
  let open=false
  for(let i=0;i<s.ants.length;i++){
    if(i===leader)continue
    const p=s.ants[i],most=ceiling(p,i,scores[p.id])
    if(most>=best)return false
    open||=most>scores[p.id]
  }
  // With tries left, the result has to say why the fight stopped.
  if(open)s.clinched=true
  return true
}

// Even losing immediately and in every remaining round cannot erase
// this lead. Stop only between rounds, never with a fall unresolved.
function lifeLead(s:Arena,limit:number,spacing:number){
  const left=limit-s.tick
  const r=s.round!
  if(!r.rest&&!r.ready||s.ants.some(p=>p.falling||p.landed||p.offAt!==undefined||p.respawn))return false
  const losses=Math.ceil(Math.max(0,left-(r.ready??0)-Math.max(0,r.rest-1))/spacing)
  let high=0,second=0
  for(const p of s.ants){
    if(p.lives>high){second=high;high=p.lives}
    else second=Math.max(second,p.lives)
  }
  if(high<=second+losses)return false
  s.clinched=true
  return true
}

export function lifeClock(s:Arena,limit:number,spacing:number){
  return s.tick>=limit||lifeLead(s,limit,spacing)
}
