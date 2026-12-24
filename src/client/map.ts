import { hillKind, affordable, builds, cost, kinds, resourceName, targets, dominant } from '../sim/content.ts'
import { around, cap, hills, ids, spots, spotName } from '../sim/board.ts'
import { active, available, connected, goal, joinOptions, lives, destinations, placements, score, sources, standings, truce,
  type World, type Action } from '../sim/world.ts'
import { standing } from '../sim/walk.ts'
import { colony, color } from './art.ts'
import { drawDuel, prepare, show, ui } from './arena.ts'
import { drawYard, project } from './yard.ts'
import { faceoff } from './stage.ts'
import { games } from '../sim/games.ts'
import { yaw } from './input.ts'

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
export const view={mode:3,hill:'',roam:false,get walk(){return this.mode===1},set walk(on:boolean){this.mode=on?1:3;this.roam=on},confirm:'',from:'',to:'',kind:0,n:1,build:'',round:0,phase:'',names:[] as string[]}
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
  if(!view.from)return sources(s,s.active)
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
      ${button('place',!g.count||!placements(s).length?'Collect':view.to?'Place ants':'Pick a spot','primary',!view.to&&!!g.count&&!!placements(s).length)}`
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
      const label=b.id==='recruit'?'2 of a kind':cost(b.id,0).map(resourceName).join(' + ')
      return button('buy-'+b.id,b.name+'<small>'+label+'</small>','',!kinds.some((_,k)=>can(k)))
    }).join('')+button('next','March →','primary')
  }
  const march=s.phase==='march'
  if(p.reserve.length&&march)view.from='exile'
  const dest=view.to?s.posts[view.to]:null
  const kind=!march?'Move':!dest?.owner?'Take':view.n>=dest.troops.length*3?'Overrun':'Attack'
  return `
    ${view.to?amount(s)+button('go',kind,'primary'):''}
    ${view.from&&view.from!=='exile'?button('cancel','Cancel'):''}
    ${march?button('next','Regroup →'):''}`
}
function kindPicker(s:World){return '<div class="kinds">'+kinds.map((v,i)=>button('kind-'+i,v.resource,i===view.kind?'selected':'',view.build==='recruit'&&(!affordable(s,'recruit',i)||!targets(s,'recruit',i).length))).join('')+'</div>'}
function pile(s:World,seats:number[]){
  const b=s.battle!
  return `<section class="tc battle"><h2 id="rolling">Battle</h2><span class="big">${spotName(b.to)} Pile on <span id="pileTime"></span> s</span></section><section class="bc">
    <div class="stack">${b.armies.map((a,j)=>`<div class="row"> <b>${name(a.id)}</b>
    <span>${['Attacker','Defender'][j]??'Reinforcement'}</span><span>${a.troops.length} ants ${kinds[dominant(a.troops)].troop}</span><span>${lives(s,a)} lives</span>
    ${seats[+a.id]?s.players[+a.id].items.map((item,n)=>button('item-'+a.id+'-'+n,(a.item===n?'✓ ':'')+item)).join(''):''}</div>`).join('')}
    ${s.players.map(p=>!seats[+p.id]?'':joinOptions(s,p.id).map(i=>button('join-'+p.id+'-'+i,name(p.id)+' Send '+available(s,i)+' from '+spotName(i))).join('')).join('')}</div></section>`
}
function scoreboard(s:World,seats:number[]){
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
    }),p.wall?'Wall':'','+1 '+stock].filter(Boolean).join(' · ')
}
export function changeView(s:World,mode:number){
  if(s.battle||s.winner)return
  if(mode===2){
    const selected=view.to||view.from||ui.querySelector<HTMLElement>('.post.picked')?.dataset.cmd?.slice(5)
    view.hill=spots[selected??'']?.hill??active(s).home
  }
  view.mode=mode;view.roam=mode===1
}
export function changeHill(dir:number){
  const list=Object.keys(hills).sort((a,b)=>hills[a].z-hills[b].z||hills[a].x-hills[b].x)
  view.hill=list[(list.indexOf(view.hill)+dir+list.length)%list.length]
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
      'Place '+(view.to?view.n:g.count)+' ants '+(g.hill?'on '+hills[g.hill].name:'on any spot you hold')
  }
  if(s.phase==='build'){
    if(!view.build)return 'Choose a build or move on'
    if(view.build==='dig')return view.from?'Choose a neighboring slope':'Choose a foot you hold'
    return 'Choose a spot for '+(view.build==='wall'?'a wall':'a '+kinds[view.kind].troop)
  }
  if(!view.from)return 'Choose a spot to send ants from'
  if(!view.to)return view.from==='exile'?'Attack any foot with four exiles':'Choose a destination from '+spotName(view.from)
  return (s.phase==='march'?'March ':'Move ')+view.n+' ants to the '+spotName(view.to)
}
let skipped:World|null=null,skippedAt=-1
export function skipEmpty(s:World,send:(id:string,a:Action)=>void){
  if(s.intro||s.battle||s.winner||s.phase==='harvest'||skipped===s&&skippedAt===s.revision)return
  if(s.phase==='build'&&builds.some(b=>kinds.some((_,k)=>affordable(s,b.id,k)&&
    (b.target==='self'||targets(s,b.id,k).length))))return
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
  const steps=['Harvest','Build','March','Regroup'].map(n=>n.toLowerCase()===s.phase?'<b>'+n+'</b>':'<span>'+n+'</span>').join('')
  return '<div class="tl turn"><b class="big">'+(mine?'Your turn':name(s.active)+'’s turn')+'</b><br>Round '+Math.ceil(s.turn/s.players.length)+' of '+s.rounds+
    (truce(s)?' Truce':'')+'</div><div class="tc steps">'+steps+'<span class="clock"></span></div>'
}
function cue(s:World,mine:boolean){
  const keys=[view.to?'← → Amount':mine?'Arrows to choose':'Hold Space to speed up',mine?'Enter to select':'',mine?'N '+(s.phase==='regroup'?'end turn':'next step'):'']
  return '<div class="bc cue"><b class="big">'+instruction(s,mine)+'</b><div class="keys dim">'+keys.filter(Boolean).map(k=>'<span>'+k+'</span>').join('')+button('roam','Tab Walk')+button('map','V View')+button('pause','Esc Menu')+'</div></div>'
}
export function renderMap(s:World,seats:number[],now:number,follow:string,exploring=false){
  if(s.turn!==view.round||s.phase!==view.phase){
    reset();view.round=s.turn;view.phase=s.phase
    if(s.phase==='march'&&active(s).reserve.length)view.from='exile'
  }
  const b=s.battle
  if(b?.arena&&b.game){
    const id=b.game
    prepare(id)
    if(s.phase==='dive'){
      const u=1-s.timer/90,t=Math.min(1,u/.68)
      if(u<.68)drawYard(s,now,'',0,t*t*(3-2*t))
      else drawDuel(id,b.arena,seats,0,false,.2+.8*(1-((1-u)/.32)**3),false)
      show('dive',`<div class="flash" style="opacity:${Math.exp(-(((u-.68)*13)**2))}"></div>`)
    }else drawDuel(id,b.arena,seats,s.phase==='brief'?s.timer:0,s.phase==='result',1,true,view.names)
    return
  }
  const walking=view.walk&&s.phase!=='pile'&&s.phase!=='finished'
  const hill=view.mode===2?view.hill:''
  if(s.phase!=='pile')drawYard(s,now,walking?follow:'',yaw,0,false,hill)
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
  const mine=!!seats[+s.active]
  const choices=mine&&!view.confirm?options(s):[]
  if(s.intro>0&&s.remaining===4500&&!walking){
    show('turn','<h1 class="center">'+(mine?'Your turn':name(s.active)+'’s turn')+'</h1>')
    return
  }
  const top=exploring?'':hud(s,mine)
  if(view.roam){
    const a=s.players[+follow].ant,at=standing(a)
    const close=ids.filter(i=>!walking?(!hill||spots[i].hill===hill):Math.hypot(a.x/6-spots[i].x,a.z/6-spots[i].z)<9).map(i=>{
      const {x,y,z}=spots[i]
      return '<span class="at big" style="'+project(x,y+.56,z)+'">'+s.posts[i].troops.length+'</span>'
    }).join('')
    const left=Math.min(1,Math.max(0,(s.remaining-4050)/90))
    const controls=exploring?'<div class="bc keys">'+button('map','V View')+button('pause','Esc Menu')+'</div>':
      '<div class="bc cue"><b class="big">'+instruction(s,mine)+'</b><div class="keys">'+button('roam','Tab Orders')+button('map','V View')+(mine?button('next','N Next step'):'')+'</div></div>'
    show('walk',top+controls+stock(s,follow)+close+`<div class="br big">${at?spotName(at)+' ':''}${a.count} following ${a.crumbs} crumbs</div><div class="tc" style="top:6em;opacity:${left}">F jump Shift dash Q and E turn Hold Space to gather</div>`)
    return
  }
  ui.dataset.step=[s.turn,s.phase,view.from,view.to,view.build,view.confirm].join('/')
  const labels=walking?'<div class="tl nearby stack">'+choices.map(i=>button('spot-'+i,spotName(i)+' · '+i+' · '+s.posts[i].troops.length,'valid')).join('')+'</div>':
    (hill?around[hill]:ids).map(i=>{
    const {x,y,z,level}=spots[i],p=s.posts[i],focus=i===view.to||i===view.from
    return `<button data-cmd="spot-${i}" aria-label="${spotName(i)} ${i}" title="${spotName(i)} ${p.owner?name(p.owner):'Wild'}"
      class="post ${p.owner?'':'wild'} ${focus?'chosen':choices.includes(i)?'valid':''}" style="${project(x,y+.13,z)};--c:${color(p.owner||'4')}"
      ${choices.includes(i)?'':'disabled'}>${level==='crown'?'<em>♛</em>':''}${p.wall?'<i>▥</i>':''}${p.troops.length}</button>`
  }).join('')
  const areas=walking?'':hill?`<div class="hill hill-name">${button('prevHill','←')} ${production(hill)} ${button('nextHill','→')}</div>`:
    Object.entries(hills).map(([id,h])=>`<span class="area hill" style="${project(h.x,.3,h.z+(h.z<0?-6.7:4.85))}">${production(id)}</span>`).join('')
  const ordersHtml=mine?`<aside class="card orders stack">${orders(s)}${view.confirm?'':s.phase!=='harvest'?button('pass','End turn'):button('next','Auto-place')}</aside>`:''
  const inspected=ui.querySelector<HTMLElement>('.post:hover,.post.picked,.nearby .picked')?.dataset.cmd?.slice(5)
  const detail=inspected||view.to
  const trade=s.players[+follow].ant.crumbs>=3?stock(s,follow):''
  show('yard',top+trade+areas+labels+scoreboard(s,seats)+ordersHtml+cue(s,mine)+'<span class="detail"></span>')
  const label=ui.querySelector('.detail')!
  const text=detail?describe(s,detail):''
  if(text!==label.textContent)label.textContent=text
  if(view.to)ui.querySelector('.primary')?.setAttribute('data-main','')
}
export function mapCommand(s:World,cmd:string,send:(id:string,a:Action)=>void){
  const [key,i,j]=cmd.split('-'),id=s.active
  if(key==='next'&&view.roam)changeView(s,3)
  if(key==='roam'){view.roam=!view.roam;return}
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
    if(s.phase==='harvest'||view.from){view.to=i;view.n=maxSend(s)}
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
