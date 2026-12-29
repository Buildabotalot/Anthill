import type { Arena } from '../sim/mini.ts'

// The server has already settled the spot. Describe the same tiebreak in
// ranking order. Practice has no defender or spot to award.
export function duelResult(s:Arena,ranking:string[],name:(id:string)=>string){
  const [first,second]=ranking
  const a=s.ants.find(p=>p.id===first)!,b=s.ants.find(p=>p.id===second)!
  const win=name(first)+(first==='wild'?' win':' wins')
  if(s.timingWinner===first)return {title:win,detail:'Better timing broke the tie, +1 point'}
  if(s.clinched)return {title:win,detail:'Too far ahead to catch'}
  const value=s.scores?.[first]??a.lives
  if(value!==(s.scores?.[second]??b.lives))return {title:win,detail:''}
  const unit=s.scores?value===1?'point':'points':value===1?'life':'lives'
  const tie='Tied at '+value+' '+unit
  if(first===s.lastRoundWinner)return {title:win,detail:tie+'. Won the last round'}
  if(!s.ants.some(p=>p.defender))return {title:'Draw',detail:tie}
  const reason=a.defender?'The defender wins ties':(a.troops??a.initial)<(b.troops??b.initial)?
    'The smaller army wins ties':'Drawn by lot'
  return {title:win,detail:tie+'. '+reason}
}
