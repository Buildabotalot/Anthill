// Strategic HUD and input commands shared by the ground and overhead cameras.
import { view3 } from './follow.ts'
import { guideTrail, orderArrow } from './markers.ts'
import { decision } from '../sim/bots.ts'
import { hillKind, affordable, builds, cost, kinds, resourceName, targets, dominant } from '../sim/content.ts'
import { around, cap, hills, ids, spots, spotName } from '../sim/board.ts'
import { progress, ease, reduced } from './motion.ts'
import { storesOpen, canBuild, headStart, diveTicks, returnTicks, victoryTicks, active, available, connected, forecast, goal, joinOptions, lives, destinations, placements, score, sources, standings, truce,
  type World, type Action } from '../sim/world.ts'
import { standing, type WalkInput } from '../sim/walk.ts'
import { colony, color } from './art.ts'
import { camera, drawDuel, prepare, show, ui } from './arena.ts'
import { drawYard, project } from './yard.ts'
import { faceoff } from './stage.ts'
import { games } from '../sim/games.ts'
import { held } from './input.ts'

const icon: Record<string, string> = {
  leaf: '<svg viewBox="0 0 20 20"><path d="M3 17C2 8 8 2 18 2c0 10-5 16-13 14z" fill="#8ed04b"/><path d="M3 18 13 7" stroke="#4b7f22" stroke-width="1.3" fill="none"/></svg>',
  sugar: '<svg viewBox="0 0 20 20"><path d="M10 2l7 4v8l-7 4-7-4V6z" fill="#fff"/><path d="M10 10l7-4v8l-7 4z" fill="#d9dfe6"/><path d="M10 10L3 6v8l7 4z" fill="#eef1f5"/></svg>',
  grit: '<svg viewBox="0 0 20 20"><path d="M4 14l2-8 6-3 5 5-1 7-7 3z" fill="#d9b27c"/><path d="M12 3l5 5-1 7-5-5z" fill="#b98d57"/></svg>',
  sap: '<svg viewBox="0 0 20 20"><path d="M10 2c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#f2a01e"/><path d="M8 11c-1 2-.5 4 1 5" stroke="#ffe0a0" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>' }

function stock(s:World,id:string){
  const p=s.players[+id]
  const trade=p.ant.crumbs>=3&&p.ant.trades<2
  return '<div class="bl stock">'+p.stock.map((n,k)=>{
    const html=Object.values(icon)[k]+n
    return trade?button('trade-'+p.id+'-'+k,html):'<span title="'+resourceName(k)+'">'+html+'</span>'
  }).join('')+(trade?'<small>Trade 3 crumbs</small>':'')+'</div>'
}
export const view={mode:3,hill:'',get walk(){return this.mode===1},set walk(on:boolean){this.mode=on?1:3},confirm:'',from:'',to:'',kind:0,n:1,build:'',round:0,phase:'',names:[] as string[]}
export const name=(id:string)=>view.names[+id]||colony[+id]
export const button=(cmd:string,label:string,cls='',disabled=false)=>
  `<button data-cmd="${cmd}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
export function reset(){
  view.confirm=view.from=view.to=view.build='';view.n=1;view.kind=0
}
function options(s:World){
  if(s.phase==='build')return targets(s,view.build,view.kind,view.from)
  if(s.phase==='harvest')return placements(s)
  if(s.phase!=='march'&&s.phase!=='regroup')return []
  if(!view.from)return sources(s,s.active).filter(i=>s.phase==='regroup'?connected(s,i).some(j=>s.posts[j].troops.length<cap):
    destinations(s,i).some(j=>s.posts[j].owner||s.posts[j].troops.length<available(s,i)))
  return s.phase==='regroup'?connected(s,view.from).filter(i=>s.posts[i].troops.length<cap):
    destinations(s,view.from).filter(i=>s.posts[i].owner||s.posts[i].troops.length<available(s,view.from))
}
export function maxSend(s:World){
  if(s.phase==='harvest')return Math.min(s.grants[0].count,view.to?cap-s.posts[view.to].troops.length:0)
  return Math.min(available(s,view.from),s.phase==='regroup'&&view.to?cap-s.posts[view.to].troops.length:cap)
}
function amount(s:World){
  const min=view.from==='exile'?view.n:s.phase==='march'&&!s.posts[view.to].owner?s.posts[view.to].troops.length+1:1
  return `<div class="row">${button('less','−','',view.n<=min)}<b>${view.n}</b>${button('more','+','',view.n>=maxSend(s))}</div>`
}
function orders(s:World){
  const p=active(s)
  if(view.confirm)return button('keep','Go back','primary')+button('confirm','Confirm')
  if(s.phase==='harvest'){
    const g=s.grants[0]
    return `
      ${g.kind<0?kindPicker(s):''}
      ${view.to?amount(s):''}
      ${!g.count||!placements(s).length?button('place','Collect','primary'):view.to?button('place','Place ants','primary'):''}`
  }
  if(s.phase==='build'){
    if(view.build){
      const recruit=view.build==='recruit'
      return '<h3>'+builds.find(b=>b.id===view.build)!.name+'</h3>'+
        (recruit?kindPicker(s)+'<p>2 '+resourceName(view.kind)+'</p>':'')+
        '<p>'+(view.build==='dig'?view.from?'Choose a slope':'Choose a foot':'Choose a spot')+'</p>'+
        button('cancel','Cancel')
    }
    return builds.map(b=>{
      const can=(k:number)=>affordable(s,b.id,k)&&(b.target==='self'||targets(s,b.id,k).length>0)
      const label=b.id==='recruit'?'2 of a kind':cost(b.id,0).map(k=>
        '<span class="price '+(p.stock[k]?'':'missing')+'" title="'+resourceName(k)+'">'+Object.values(icon)[k]+(p.stock[k]?'':' '+resourceName(k))+'</span>').join(' ')
      return button('buy-'+b.id,b.name+'<small>'+label+'</small>','',!kinds.some((_,k)=>can(k)))
    }).join('')
  }
  const march=s.phase==='march'
  if(p.reserve.length&&march)view.from='exile'
  const dest=view.to?s.posts[view.to]:null
  const kind=!march?'Move':!dest?.owner?'Take':view.n>=dest.troops.length*3?'Overrun':'Attack'
  return `
    ${view.to?amount(s)+button('go',kind,'primary'):''}
    ${view.from&&view.from!=='exile'?button('cancel','Cancel'):''}
`
}
function kindPicker(s:World){return '<div class="kinds">'+kinds.map((v,i)=>button('kind-'+i,v.resource,i===view.kind?'selected':'',view.build==='recruit'&&(!affordable(s,'recruit',i)||!targets(s,'recruit',i).length))).join('')+'</div>'}
function pile(s:World,seats:number[]){
  const b=s.battle!
  return `<section class="tc battle"><h2 id="rolling">Battle</h2><span class="big">${spotName(b.to)} Pile on <span id="pileTime"></span> s</span></section><section class="bc">
    <div class="armies">${b.armies.map((a,j)=>`<div class="army"> <b>${name(a.id)}</b>
    <span>${['Attacker','Defender'][j]??'Reinforcement'}</span><span><strong>${ants(a.troops.length)}</strong> ${kinds[dominant(a.troops)].troop}</span><span>${lives(s,a)} lives</span>
    ${seats[+a.id]?s.players[+a.id].items.map((item,n)=>button('item-'+a.id+'-'+n,(a.item===n?'✓ ':'')+item)).join(''):''}</div>`).join('')}
    ${s.players.map(p=>!seats[+p.id]?'':joinOptions(s,p.id).map(i=>button('join-'+p.id+'-'+i,name(p.id)+' Send '+available(s,i)+' from '+spotName(i))).join('')).join('')}</div></section>`
}
function scoreboard(s:World,seats:number[]){
  if(!held('Tab'))return '<div class="tr leaders">'+s.order.map(id=>{
    const crowns=score(s,id).crowns
    const title=name(id)+(!seats[+id]&&!view.names[+id]?' Bot':'')
    return '<div class="'+(seats[+id]?'mine':'')+'" style="--c:'+color(id)+'"><i></i>'+title+
      '<span aria-label="'+crowns+' crowns"><b>'+'♛'.repeat(crowns)+'</b>'+'♛'.repeat(Math.max(0,goal(s)-crowns))+'</span></div>'
  }).join('')+'</div>'
  return `<table class="tr who"><tr><td></td><td>Spots</td><td>Crowns</td><td>Ants</td>${Object.values(icon).map(v=>'<td>'+v+'</td>').join('')}</tr>
  ${s.order.map(id=>{
    const n=score(s,id)
    return `<tr class="${s.active===id?'on':''}" style="--c:${color(id)}"><td><u></u>${name(id)}${!seats[+id]&&!view.names[+id]?' Bot':''}</td>
      <td>${n.spots}</td><td>${n.crowns}</td><td>${n.troops}</td>${s.players[+id].stock.map(v=>'<td>'+v+'</td>').join('')}</tr>`
  }).join('')}</table>`
}
function production(hill:string){
  const kind=hillKind(hill),icons=Object.values(icon)
  const count=around[hill].filter(i=>spots[i].level==='foot').length
  return '<b>'+hills[hill].name+'</b> '+(kind>=0?icons[kind]:'<span class="any">'+icons.join('')+'</span>')+count
}
function describe(s:World,id:string){
  const p=s.posts[id],spot=spots[id],k=hillKind(spot.hill)
  const stock=spot.level==='foot'?(k<0?'resource':resourceName(k)):'ant'
  return [spotName(id),p.owner?name(p.owner):'Wild',
    ...kinds.flatMap((kind,i)=>{
      const n=p.troops.filter(t=>t===i).length
      return n?[n+' '+kind.troop+(n===1?'':'s')]:[]
    }),p.wall?'Wall':'','+1 '+stock].filter(Boolean).join(' ')
}
export function changeView(s:World,mode:number){
  if(s.battle||s.winner)return
  if(mode===2){
    const selected=view.to||view.from||ui.querySelector<HTMLElement>('.post:hover,.post.picked')?.dataset.cmd?.slice(5)
    view.hill=spots[selected??'']?.hill??active(s).home
  }
  view.mode=mode
}
export function changeHill(dir:number){
  const list=Object.keys(hills).sort((a,b)=>hills[a].z-hills[b].z||hills[a].x-hills[b].x)
  view.hill=list[(list.indexOf(view.hill)+dir+list.length)%list.length]
}
const ants=(n:number)=>n+(n===1?' ant':' ants')
function odds(s:World,from:string,to:string,n:number){
  const r=forecast(s,from,to,n)
  if(r.loss!==undefined)return 'Easy win, lose '+ants(r.loss)
  return 'Duel, your '+r.attack+' lives against '+r.defend
}
// Bot choice uses seeded tie-breaks. Sample on a copy to leave the real draw intact.
function suggestion(s:World){
  return decision({...s})
}
function preferred(s:World){
  if(view.confirm)return 'confirm'
  if(view.to)return s.phase==='harvest'?'place':'go'
  const a=suggestion(s)
  if(a.type==='place')return a.to?'spot-'+a.to:'place'
  if(a.type==='buy')return !view.build?'buy-'+a.build:'spot-'+(a.from&&!view.from?a.from:a.to)
  if(a.type==='march'||a.type==='regroup')return 'spot-'+(view.from?a.to:a.from)
  return a.type
}
function highlight(s:World){
  const pick=preferred(s)
  ui.querySelector('[data-main]')?.removeAttribute('data-main')
  const target=ui.querySelector('[data-cmd="'+pick+'"]:enabled')
  if(target)target.setAttribute('data-main','')
}
function instruction(s:World,mine:boolean){
  if(!mine){
    const r=s.last
    return r?name(r.id)+' took the '+spotName(r.to)+' and lost '+r.lost:name(s.active)+' is planning'
  }
  if(view.confirm)return s.phase==='harvest'?'Place the remaining ants automatically?':'Leave your remaining duel unused?'
  if(s.phase==='harvest'){
    const g=s.grants[0]
    return !g.count?'Choose '+g.resources+' resources from '+hills[g.hill].name:
      'Place '+ants(view.to?view.n:g.count)+(g.hill?' on '+hills[g.hill].name:'')+'. They defend that spot and attack from it.'
  }
  if(s.phase==='build'){
    if(!view.build)return 'Spend what you gathered'
    if(view.build==='dig')return view.from?'Choose a neighboring slope':'Choose a foot you hold'
    return 'Choose a spot for '+(view.build==='wall'?'a wall':'a '+kinds[view.kind].troop)
  }
  if(!view.from)return s.phase==='march'?'Pick a spot to attack from. Leave one ant behind.':'Move ants once to guard what you hold.'
  if(!view.to)return view.from==='exile'?'Attack any foot with four exiles':'Choose a destination from '+spotName(view.from)
  return s.phase==='march'?odds(s,view.from,view.to,view.n):'Move '+ants(view.n)+' to '+spotName(view.to)
}
let skipped:World|null=null,skippedAt=-1
export function skipEmpty(s:World,send:(id:string,a:Action)=>void){
  if(s.intro||s.battle||s.winner||s.phase==='harvest'||skipped===s&&skippedAt===s.revision)return
  if(s.phase==='build'&&canBuild(s))return
  if(s.phase==='march'&&(active(s).reserve.length||sources(s,s.active).some(i=>
    destinations(s,i).some(j=>s.posts[j].owner||s.posts[j].troops.length<available(s,i)))))return
  if(s.phase==='regroup'&&sources(s,s.active).some(i=>connected(s,i).some(j=>s.posts[j].troops.length<cap)))return
  skipped=s;skippedAt=s.revision
  send(s.active,{type:s.phase==='regroup'?'pass':'next'})
}
function canFight(s:World){
  return s.fights>0&&(active(s).reserve.length?['exile']:sources(s,s.active))
    .some(i=>destinations(s,i).some(j=>s.posts[j].owner))
}
function hud(s:World,mine:boolean){
  const sec=Math.ceil(s.remaining/60)
  const clock=ui.querySelector('.clock')
  const time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
  if(clock&&clock.textContent!==time){
    clock.textContent=time;clock.classList.toggle('urgent',sec<=10)
  }
  const phases=[['harvest','Place'],['build','Build'],['march','Attack'],['regroup','Move']]
  const steps=phases.filter(([id])=>id!=='build'||storesOpen(s)).map(([id,title])=>id===s.phase?'<b>'+title+'</b>':'<span>'+title+'</span>').join('')
  const next=s.phase==='regroup'?'End turn':'Next'
  const advance=mine&&!view.confirm?button(s.phase==='regroup'?'pass':'next','N '+next,s.phase==='build'&&!view.build?'primary':''):''
  return '<div class="tl turn"><b class="big">'+(mine?'Your turn':name(s.active)+'’s turn')+'</b><br>Round '+Math.ceil(s.turn/s.players.length)+' of '+s.rounds+
    '</div><div class="tc steps">'+steps+'<span class="clock">'+time+'</span>'+advance+'</div>'
}
function switcher(){
  const lock=!view.walk?'':view3.locked?'Y Unlock camera ':'Y Lock camera Arrows Move it WASD Walk '
  return '<div class="br views">'+lock+button('map','V <span class="'+(view.walk?'on':'')+'">Third person</span> <span class="'+(!view.walk?'on':'')+'">Bird’s-eye</span>')+'</div>'
}
function cue(s:World,mine:boolean,line=instruction(s,mine)){
  const keys=!mine||s.turn>s.players.length*2?[]:view.walk?['Arrows Walk','Space Act','N Next']:['Enter Select','N Next','Hold Tab for details']
  return '<div class="bc cue"><b class="big">'+line+'</b><div class="keys dim">'+keys.map(k=>'<span>'+k+'</span>').join('')+'</div></div>'+switcher()
}
function announcement(s:World,seats:number[]){
  const round=Math.ceil(s.turn/s.players.length),report=s.report
  const leader=s.players.find(p=>score(s,p.id).crowns===goal(s)-1)
  const bonus=round===1&&s.players.length===4?headStart[s.turn-1]:0
  const reason=bonus?'<p class="big">Going '+['first','second','third'][s.turn-1]+': '+bonus+' extra ants on the crown</p>':''
  const news=truce(s)?'Grab wild spots. Nobody can attack you yet.':
    round===2&&s.players.length>2?'The truce is over. Attack a rival to start a mini game.':
    round===3?'Your stores are open. Build with what you’ve gathered.':
    round===s.rounds-1?'Last 2 rounds':leader?name(leader.id)+' needs 1 more crown':'Round '+round
  return '<section class="center"><h1>'+(seats[+s.active]?'Your turn':name(s.active)+'’s turn')+'</h1><p class="big">'+news+'</p>'+reason+
    (report?'<p>'+(seats[+report.id]?'You':name(report.id))+' took '+report.taken+(report.taken===1?' spot':' spots')+' and lost '+ants(report.lost)+'</p>':'')+'</section>'
}
function orderMenu(s:World){
  const contents=orders(s).trim()
  if(!contents)return ''
  if(!view.walk&&view.to&&!view.confirm){
    const {x,y,z}=spots[view.to]
    return '<aside class="orders selection" style="'+project(x,y+.13,z)+'">'+contents+'</aside>'
  }
  return '<aside class="orders stack">'+contents+'</aside>'
}
// Walking uses the same commands and legality checks as the overhead map.
let tap=false
export function applyWalkingButton(s:World,values:Record<string,WalkInput>){
  const value=values[s.active]
  if(value&&view.walk&&(s.phase==='march'||s.phase==='regroup'))value.a=value.a||held('Enter')||tap
  tap=false
}
export function useSpot(s:World,send:(id:string,a:Action)=>void){
  if(view.confirm||s.battle||s.winner||s.intro)return
  const a=active(s).ant,at=standing(a)
  if(!at)return
  if(s.phase==='harvest'){
    if(s.grants[0].count&&!placements(s).includes(at))return
    view.to=s.grants[0].count?at:''
    view.n=maxSend(s)
    mapCommand(s,'place',send)
  }else if(s.phase==='build'&&view.build&&options(s).includes(at))mapCommand(s,'spot-'+at,send)
  else if((s.phase==='march'||s.phase==='regroup')&&view.from&&options(s).includes(at)){
    view.to=at;view.n=maxSend(s)
    mapCommand(s,'go',send)
  }else if(s.phase==='march'||s.phase==='regroup')tap=true
}
export function renderMap(s:World,seats:number[],now:number,follow:string,exploring=false){
  if(s.turn!==view.round||s.phase!==view.phase){
    reset();view.round=s.turn;view.phase=s.phase
    if(s.phase==='march'&&active(s).reserve.length)view.from='exile'
    if(s.phase==='harvest'&&s.grants[0].kind<0){
      const a=suggestion(s)
      if(a.type==='place')view.kind=a.kind
    }
  }
  const mine=!!seats[+s.active]
  const choices=mine&&!view.confirm&&!s.winner&&!s.battle?options(s):[]
  const a=s.players[+follow].ant
  let glowing=choices
  if(view.walk&&a.count&&a.from){
    if(s.phase==='march')glowing=destinations(s,a.from).filter(i=>s.posts[i].owner||s.posts[i].troops.length<a.count)
    else if(s.phase==='regroup')glowing=connected(s,a.from).filter(i=>s.posts[i].troops.length<cap)
  }
  guideTrail(a,view.walk&&mine&&!exploring&&!s.battle&&!s.winner&&!view.confirm?glowing:[],now)
  const b=s.battle
  if(b?.arena&&b.game){
    const id=b.game
    prepare(id)
    if(s.phase==='dive'){
      const u=1-s.timer/diveTicks,t=Math.min(1,u/.68)
      if(reduced())drawDuel(id,b.arena,seats,0,false,1,false)
      else if(u<.68)drawYard(s,now,'',t*t*(3-2*t))
      else drawDuel(id,b.arena,seats,0,false,.2+.8*(1-((1-u)/.32)**3),false)
      show('dive',`<div class="flash" style="opacity:${Math.exp(-(((u-.68)*13)**2))}"></div>`)
    }else if(s.phase==='result'&&s.timer<=returnTicks){
      const u=1-s.timer/returnTicks
      drawYard(s,now,'',reduced()?0:1-ease(u))
      show('return','')
    }else drawDuel(id,b.arena,seats,s.phase==='brief'?s.timer:0,s.phase==='result',1,true,view.names,
      progress((victoryTicks+returnTicks-s.timer)/60,'view'))
    return
  }
  const walking=view.walk&&s.phase!=='pile'&&s.phase!=='finished'
  const hill=view.mode===2?view.hill:''
  if(s.phase!=='pile')drawYard(s,now,walking?follow:'',0,false,hill)
  if(s.phase==='finished'){
    show('finished',`<section class="card center stack"><small>Backyard champion</small><h2> ${name(s.winner)} wins!</h2>
      ${standings(s).map(r=>`<div class="row">${name(r.id)} <b>${r.points} pts</b> ${r.troops} ants</div>`).join('')}${button('home','Back to lobby','primary')}</section>`)
    return
  }
  if(s.phase==='pile'){faceoff(s.battle!.armies,now);show('pile',pile(s,seats))
    for(const id of Object.keys(games))prepare(id as keyof typeof games)
    const list=Object.values(games)
    document.getElementById('rolling')!.textContent=list[Math.floor(s.timer/9)%list.length].name
    document.getElementById('pileTime')!.textContent=String(Math.ceil(s.timer/60))
    return}
  if(s.intro>0&&s.remaining===4500&&!walking){
    show('turn',announcement(s,seats))
    return
  }
  const top=exploring?'':hud(s,mine)
  ui.dataset.step=[s.turn,s.phase,view.from,view.to,view.build,view.confirm].join('/')
  const ordersHtml=mine&&!exploring?orderMenu(s):''
  if(walking||exploring){
    const a=s.players[+follow].ant,at=standing(a)
    const close=exploring&&walking?'':ids.filter(i=>!walking?(!hill||spots[i].hill===hill):Math.hypot(a.x/6-spots[i].x,a.z/6-spots[i].z)<9).map(i=>{
      const {x,y,z}=spots[i]
      return '<span class="at big" style="'+project(x,y+.56,z)+'">'+s.posts[i].troops.length+'</span>'
    }).join('')
    let line=instruction(s,mine)
    if(mine&&!view.confirm){
      if(s.phase==='harvest'&&choices.length)line=choices.includes(at)?'Space '+line:'Walk to a glowing spot to place your ants.'
      if(s.phase==='build'&&view.build)line=choices.includes(at)?'Space Build here':'Walk to a glowing spot to build.'
      if(s.phase==='march'||s.phase==='regroup'){
        if(a.count&&at&&s.phase==='march'&&destinations(s,a.from).includes(at)){
          line=!s.posts[at].owner&&a.count<=s.posts[at].troops.length?'Gather more ants': 'Space '+odds(s,a.from,at,a.count)
        }else if(a.count)line='Lead '+ants(a.count)+' to a spot and press Space'
        else if(!view.from)line=choices.includes(at)?'Hold Space or Enter to gather ants':'Walk to a glowing spot to gather ants.'
      }
    }
    const controls=exploring?'<div class="tc keys">Arrows Run F Jump Shift Dash '+button('pause','Esc Menu')+'</div>'+switcher():cue(s,mine,line)
    show('walk',top+controls+(exploring||storesOpen(s)||a.crumbs>=3?stock(s,follow):'')+close+ordersHtml+'<div class="br party">'+(at?spotName(at)+' ':'')+a.count+' following '+a.crumbs+' crumbs</div>')
    return
  }
  const labels=(hill?around[hill]:ids).map(i=>{
    const {x,y,z,level}=spots[i],p=s.posts[i],focus=i===view.to||i===view.from
    const visible=held('Tab')||focus||choices.includes(i)
    return `<button data-cmd="spot-${i}" aria-label="${spotName(i)} ${i}"
      class="post ${p.owner?'':'wild'} ${focus?'chosen':choices.includes(i)?'valid':''}" style="${project(x,y+.13,z)};--c:${color(p.owner||'4')}"
      ${choices.includes(i)?'':'disabled'}>${visible?(level==='crown'?'<em>♛</em>':'')+(p.wall?'<i>▥</i>':'')+p.troops.length:''}</button>`
  }).join('')
  const areas=hill?`<div class="hill hill-name">${button('prevHill','←')} ${production(hill)} ${button('nextHill','→')}</div>`:
    Object.entries(hills).map(([id,h])=>`<span class="area hill" data-hill="${id}" style="${project(h.x,.3,h.z+(h.z<0?-6.7:4.85))}">${held('Tab')?production(id):''}</span>`).join('')
  const inspected=ui.querySelector<HTMLElement>('.post:hover')?.dataset.cmd?.slice(5)
  const detail=inspected
  const trade=storesOpen(s)||s.players[+follow].ant.crumbs>=3?stock(s,follow):''
  const selected=ui.querySelector<HTMLElement>('.post.picked')?.dataset.cmd?.slice(5)??''
  const arrow=orderArrow(view.from,view.to||(choices.includes(selected)?selected:''),camera)
  show('yard',top+trade+areas+'<div class="route">'+arrow+'</div>'+labels+scoreboard(s,seats)+ordersHtml+cue(s,mine)+'<span class="detail"></span>')
  const label=ui.querySelector('.detail')!
  const region=ui.querySelector<HTMLElement>('.area:hover')?.dataset.hill
  const text=detail?describe(s,detail):region?hills[region].name+' '+(hillKind(region)<0?'Any resource':resourceName(hillKind(region))):''
  if(text!==label.textContent)label.textContent=text
  if(mine)highlight(s)
}
export function mapCommand(s:World,cmd:string,send:(id:string,a:Action)=>void){
  const [key,i,j]=cmd.split('-'),id=s.active
  if(key==='nextHill'||key==='prevHill'){changeHill(key==='nextHill'?1:-1);return}
  if(key==='keep'){view.confirm='';return}
  if(key==='confirm'&&view.confirm){
    send(id,{type:view.confirm as 'autoPlace'|'next'|'pass'});reset();return
  }
  if(key==='next'||key==='pass'){
    if(s.phase==='harvest')view.confirm='autoPlace'
    else if((s.phase==='march'||key==='pass'&&s.phase==='build')&&canFight(s))view.confirm=key
    else send(id,{type:key})
    return
  }
  if(key==='trade'){send(i,{type:'trade',kind:+j});return}
  if(key==='item'){
    const army=s.battle?.armies.find(a=>a.id===i)
    send(i,{type:'item',index:army?.item===+j?-1:+j});return
  }
  if(key==='buy'){
    reset()
    if(i==='rush'||i==='power')send(id,{type:'buy',build:i,to:'',from:'',kind:0})
    else {
      view.build=i
      if(i==='recruit')view.kind=kinds.findIndex((_,k)=>affordable(s,i,k)&&targets(s,i,k).length)
    }
    return
  }
  if(key==='spot'&&s.phase==='build'){
    if(view.build==='dig'&&!view.from)view.from=i
    else {send(id,{type:'buy',build:view.build,kind:view.kind,from:view.from,to:i});reset()}
    return
  }
  if(key==='spot'){
    if(s.phase==='harvest'||view.from){
      view.to=i;view.n=maxSend(s)
      const a=suggestion(s)
      if((a.type==='march'||a.type==='regroup')&&a.from===view.from&&a.to===i)view.n=a.count
    }
    else view.from=i
  }else if(key==='kind')view.kind=+i
  else if(key==='less')view.n--
  else if(key==='more')view.n++
  else if(key==='place'){
    const g=s.grants[0]
    send(id,{type:'place',to:view.to,count:view.to?view.n:0,kind:g.kind<0?view.kind:g.kind});reset()
  }else if(key==='cancel')reset()
  else if(key==='go'){
    send(id,{type:s.phase==='march'?'march':'regroup',from:view.from,to:view.to,count:view.n});reset()
  }else if(key==='join')send(i,{type:'join',from:j,to:s.battle!.to,count:available(s,j)})
}
