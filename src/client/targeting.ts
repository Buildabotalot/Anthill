// Aiming, dragging and keyboard troop counts for the overhead Attack and Move steps.
import { spots } from '../sim/board.ts'
import type { Action, World } from '../sim/world.ts'
import { marches, rankTarget, expected, type March } from './marches.ts'
import { orderArrow } from './markers.ts'
import { camera, ui } from './arena.ts'
import { reduced } from './motion.ts'
import { project } from './yard.ts'

let list=new Map<string,March>(),key='',aim='',amount=0,choice='',turn=0,hint='',left=''
let drag:{from:string;x:number;y:number;startX:number;startY:number;moving:boolean;step:string}|undefined
let receipt:{text:string;until:number;from:string;to:string;phase:World['phase'];ran:'on'|'home'|''}|undefined
let sent:{to:string;from:string;count:number}|undefined
export function cancelDrag(){const had=!!drag;drag=undefined;return had}
export const pulling=()=>!!drag?.moving
const step=(s:World)=>[s.turn,s.phase,s.revision].join('/')
export const lifted=()=>!!drag
export function resetTargets(){
  list.clear();key=aim=choice=hint=left='';turn=0;sent=receipt=drag=undefined
}
const post=(x:number,y:number)=>document.elementFromPoint(x,y)?.closest<HTMLElement>('.post')?.dataset.cmd?.slice(5)??''
export function lift(s:World,x:number,y:number){
  const from=post(x,y)
  if(!from||!marches(s,from).size)return false
  drag={from,x,y,startX:x,startY:y,moving:false,step:step(s)}
  return true
}
export function pull(x:number,y:number){
  if(!drag)return
  if(Math.hypot(x-drag.startX,y-drag.startY)>6)drag.moving=true
  drag.x=x;drag.y=y
}
export function drop(s:World,x:number,y:number,send:(id:string,a:Action)=>void){
  pull(x,y)
  const hand=drag
  drag=undefined
  if(!hand?.moving)return false
  if(hand.step===step(s)){
    const move=marches(s,hand.from).get(post(x,y))
    if(move)submit(s,move,move.max,send)
  }
  return true
}
function submit(s:World,m:March,count:number,send:(id:string,a:Action)=>void){
  if(s.phase!=='march'&&s.phase!=='regroup')return
  send(s.active,{type:s.phase,from:m.from,to:m.to,count})
}
export function sendTo(s:World,to:string,send:(id:string,a:Action)=>void){
  const m=marches(s).get(to)
  if(!m)return
  if(receipt){receipt=undefined;return}
  const count=to===aim?amount:s.phase==='regroup'?1:m.max
  submit(s,m,Math.max(m.min,Math.min(m.max,count)),send)
}
export function aimKey(dir:string,cmd:string){
  if(!['left','right','up','down'].includes(dir))return false
  const ids=[...list.keys()]
  if(!ids.length)return false
  const selected=cmd.startsWith('spot-')?cmd.slice(5):''
  const focus=(find:string)=>ui.querySelector<HTMLButtonElement>(find)?.focus({preventScroll:true})
  if(dir==='left'||dir==='right'){
    const i=ids.indexOf(selected||aim)
    const next=ids[(i<0?0:i+(dir==='left'?-1:1)+ids.length)%ids.length]
    focus('[data-cmd="spot-'+next+'"]')
  }else{
    const m=list.get(selected)
    // Down past the fewest ants goes on to the way out of the step. Up comes back to the spot you left.
    if(!m){if(dir==='up')focus('[data-cmd="spot-'+aim+'"]')}
    else if(dir==='down'&&amount===m.min){left=selected;focus('.keys button')}
    else amount=Math.max(m.min,Math.min(m.max,amount+(dir==='up'?1:-1)))
  }
  receipt=undefined
  return true
}
// Observe the accepted order so walking and online attacks get the same result as a board click.
export function attackResult(s:World,now:number){
  if(s.turn!==turn){resetTargets();turn=s.turn}
  if(s.battle){
    const attacker=s.battle.armies[0]
    sent={from:attacker.from,to:s.battle.to,count:attacker.troops.length}
    receipt=undefined
  }else if(sent){
    if(s.last?.to===sent.to){
      const {id,lost,home=0}=s.last,fell=sent.count-home
      const text=id===s.active?'You took it, and lost '+(lost?lost+(lost===1?' ant':' ants'):'no ants'):
        'You lost the attack and '+fell+(fell===1?' ant':' ants')+(home?'. '+home+' ran home':'')
      receipt={text,until:now+2.6,from:sent.from,to:sent.to,phase:s.phase,ran:id===s.active?'on':home?'home':''}
    }
    sent=undefined
  }
  if(receipt&&(now>=receipt.until||drag?.moving||receipt.phase!==s.phase))receipt=undefined
  return receipt?.text
}
export function targetBoard(s:World,picked:string){
  if(drag&&drag.step!==step(s))cancelDrag()
  const hand=drag?.moving?drag:undefined
  const next=step(s)+'/'+(hand?.from??'')
  if(next!==key){
    key=next
    list=new Map([...marches(s,hand?.from)].sort(([a],[b])=>spots[a].x-spots[b].x||spots[a].z-spots[b].z))
    hint=rankTarget(s,list)
    choice=left=''
  }
  if(picked)left=''
  aim=hand?post(hand.x,hand.y):list.has(picked)?picked:left||hint
  const m=list.get(aim)
  if(hand){
    aim=m?.to??''
    amount=m?.max??s.posts[hand.from].troops.length-1
  }else if(choice!==aim){choice=aim;amount=m?(s.phase==='regroup'?1:m.max):0}
  const active=receipt??m
  let arrow='',preview=''
  if(active){
    // After a lost attack the arrow follows the survivors home. Pointing at the spot you lost to would look like another attack.
    const [a,b]=receipt?.ran==='home'?[active.to,active.from]:[active.from,active.to]
    if(receipt?.ran!=='')arrow=orderArrow(a,b,camera,!!receipt&&!reduced())
    if(m&&!receipt){
      const {x,y,z}=spots[m.to]
      const at='<div class="forecast" style="'+project(x,y+.13,z)+'">'
      if(s.phase==='regroup')preview=at+'<b>Move '+amount+' here</b></div>'
      else{
        const {attack,defend,say,win,lose}=expected(s,m,amount),dots=(n:number)=>'<span class="lives">'+'<i></i>'.repeat(n)+'</span>'
        preview=at+'<b>'+say+'</b><div class="versus"><span>Head start: you '+dots(attack)+(attack===5&&amount>5?' max':'')+'</span><span>them '+dots(defend)+'</span></div>'+
          '<div><em>Win</em> '+win+'</div><div><em>Lose</em> '+lose+'</div></div>'
      }
    }
  }
  if(hand&&!m)arrow=orderArrow(hand.from,hand,camera)
  const carried=hand?{x:hand.x,y:hand.y,owner:s.active,troops:s.posts[hand.from].troops.slice(-amount)}:null
  return {hint,choices:[...list.keys()],amount,aim,arrow,preview,carried,from:hand?.from??active?.from,landed:receipt?.to,report:receipt?.text}
}
