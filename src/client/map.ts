import { cap, hills, ids, spots, spotName } from '../sim/board.ts'
import { active, available, connected, goal, joinOptions, lives, neighbors, placements, score, sources, standings,
  type World, type Action } from '../sim/world.ts'
import { standing } from '../sim/walk.ts'
import { colony, color } from './art.ts'
import { drawDuel, show } from './arena.ts'
import { drawYard, project } from './yard.ts'
import { faceoff } from './stage.ts'
import { games } from '../sim/games.ts'
import { yaw } from './input.ts'

export const view={walk:false,from:'',to:'',kind:0,n:1,build:'',round:0,phase:'',names:[] as string[]}
export const name=(id:string)=>view.names[+id]||colony[+id]
export const button=(cmd:string,label:string,cls='',disabled=false)=>
  `<button data-cmd="${cmd}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
export function reset(){
  view.from=view.to=view.build='';view.n=1;view.kind=0
}
function options(s:World){
  if(s.phase==='harvest')return placements(s)
  if(s.phase!=='march'&&s.phase!=='regroup')return []
  if(!view.from)return sources(s,s.active)
  return s.phase==='regroup'?connected(s,view.from).filter(i=>s.posts[i].troops.length<cap):
    neighbors(s,view.from).filter(i=>s.posts[i].owner!==s.active&&(s.posts[i].owner||s.posts[i].troops.length<available(s,view.from)))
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
  if(s.phase==='harvest'){
    const g=s.grants[0]
    return `<h3>${g.hill?hills[g.hill].name:'Reserves'}</h3><p>${g.count?'Place '+g.count+' troops':'Choose income'}</p>
      ${g.kind<0?kindPicker():''}
      ${view.to?amount(s):''}
      ${button('place',!g.count||!placements(s).length?'Collect':view.to?'Place troops':'Pick a spot','primary',!view.to&&!!g.count&&!!placements(s).length)}`
  }
  if(s.phase==='build')return button('next','March →','primary')
  const march=s.phase==='march'
  if(p.reserve.length&&march)view.from='exile'
  const heading=view.from==='exile'?'Exiles':view.from?spotName(view.from):'Choose a post'
  const dest=view.to?s.posts[view.to]:null
  const kind=!march?'Move':!dest?.owner?'Take':view.n>=dest.troops.length*3?'Overrun':'Attack'
  return `<h3>${heading}</h3><p>${view.from?view.to?'→ '+spotName(view.to):'Pick a highlighted target':march?'Send troops to a neighbor':'Move through your territory'}</p>
    ${view.to?amount(s)+button('go',kind,'primary'):''}
    ${view.from&&view.from!=='exile'?button('cancel','Cancel'):''}
    ${march?button('next','Regroup →'):''}`
}
function kindPicker(){return '<div class="kinds">'+['Leaves','Sugar','Grit','Sap'].map((v,i)=>button('kind-'+i,v,i===view.kind?'selected':'')).join('')+'</div>'}
function pile(s:World,seats:number[]){
  const b=s.battle!
  return `<section class="tc battle"><h2>${Object.values(games)[Math.floor(s.timer/9)%2].name}</h2><span class="big">${spotName(b.to)} · Pile on · ${Math.ceil(s.timer/60)} s</span></section><section class="bc">
    <div class="stack">${b.armies.map((a,j)=>`<div class="row"> <b>${name(a.id)}</b>
    <span>${['Attacker','Defender'][j]??'Reinforcement'}</span><span>${a.troops.length} ants</span><span>${lives(s,a)} lives</span></div>`).join('')}
    ${s.players.map(p=>!seats[+p.id]?'':joinOptions(s,p.id).map(i=>button('join-'+p.id+'-'+i,name(p.id)+' · Send '+available(s,i)+' from '+spotName(i))).join('')).join('')}</div></section>`
}
function scoreboard(s:World,seats:number[]){
  return `<aside class="scores stack"><div class="card"><small>Round ${Math.ceil(s.turn/s.players.length)} of ${s.rounds}</small><br>Hold ${goal(s)} crowns</div>
  ${s.players.map(({id})=>{
    const n=score(s,id)
    return `<div class="card player ${s.active===id?'active':''}" style="--c:${color(id)}"><div>${name(id)}${!seats[+id]&&!view.names[+id]?' · Bot':''}<br><span>${n.spots} posts · ${n.crowns} ♛</span></div></div>`
  }).join('')}</aside>`
}
export function renderMap(s:World,seats:number[],now:number,follow:string){
  if(s.turn!==view.round||s.phase!==view.phase){
    reset();view.round=s.turn;view.phase=s.phase
    if(s.phase==='march'&&active(s).reserve.length)view.from='exile'
  }
  const b=s.battle
  if(b?.arena&&b.game){
    const id=b.game
    if(s.phase==='dive'){
      const u=1-s.timer/90,t=Math.min(1,u/.68)
      if(u<.68)drawYard(s,now,'',0,t*t*(3-2*t))
      else drawDuel(id,b.arena,seats,0,false,.2+.8*(1-((1-u)/.32)**3),false)
      show('dive',`<div class="flash" style="opacity:${Math.exp(-(((u-.68)*13)**2))}"></div>`)
    }else drawDuel(id,b.arena,seats,s.phase==='brief'?s.timer:0,s.phase==='result')
    return
  }
  const walking=view.walk&&s.phase!=='pile'&&s.phase!=='finished'
  if(s.phase!=='pile')drawYard(s,now,walking?follow:'',yaw)
  if(s.phase==='finished'){
    show('finished',`<section class="card center stack"><small>Backyard champion</small><h2> ${name(s.winner)} wins!</h2>
      ${standings(s).map(r=>`<div class="row">${name(r.id)} <b>${r.points} pts</b> ${r.troops} ants</div>`).join('')}${button('home','Back to lobby','primary')}</section>`)
    return
  }
  if(s.phase==='pile'){faceoff(s.battle!.armies,now);show('pile',pile(s,seats));return}
  const mine=!!seats[+s.active]
  const choices=mine?options(s):[]
  const clock=document.getElementById('seconds')
  if(clock)clock.textContent=String(Math.ceil(s.remaining/60))
  const hud=`<div class="bar card"> ${name(s.active)} · ${s.phase} &nbsp; <span id="seconds"></span> s ${button('map',walking?'Map · M':'Walk · M')}${button('exit','Quit')}</div>`
  if(walking){
    const a=s.players[+follow].ant,at=standing(a)
    show('walk',hud+`<div class="hint">${at?spotName(at)+' · ':''}${a.count} following · ${a.crumbs} crumbs &nbsp; / &nbsp; F jump · Shift dash · Q/E turn · Hold Space to gather</div>`)
    return
  }
  const labels=ids.map(i=>{
    const {x,y,z,level}=spots[i],p=s.posts[i],focus=i===view.to||i===view.from
    return `<button data-cmd="spot-${i}" aria-label="${spotName(i)} ${i}" title="${spotName(i)} · ${p.owner?name(p.owner):'Wild'}"
      class="post ${focus?'chosen':choices.includes(i)?'valid':''}" style="${project(x,y+.36,z)};--c:${color(p.owner||'4')}"
      ${choices.includes(i)?'':'disabled'}>${level==='crown'?'<em>♛</em>':''}${p.wall?'▥ ':''}${p.troops.length}</button>`
  }).join('')
  const areas=Object.values(hills).map(h=>`<span class="area" style="${project(h.x,.3,h.z+(h.z<0?7.4:5.45))}">${h.name}</span>`).join('')
  const ordersHtml=mine?`<aside class="card orders stack"><small>${s.phase}</small>${orders(s)}${s.phase!=='harvest'?button('pass','End turn'):''}</aside>`:''
  const info=s.last?` ${name(s.last.id)} · ${s.last.mode} · ${spotName(s.last.to)} · ${s.last.kept} left`:'Select a highlighted post'
  show('yard',hud+areas+labels+scoreboard(s,seats)+ordersHtml+`<div class="hint">${info}</div>`)
}
export function mapCommand(s:World,cmd:string,send:(id:string,a:Action)=>void){
  const [key,i,j]=cmd.split('-'),id=s.active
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
  else if(key==='next'||key==='pass')send(id,{type:key})
  else if(key==='go'){
    send(id,{type:s.phase==='march'?'march':'regroup',from:view.from,to:view.to,count:view.n});reset()
  }else if(key==='join')send(i,{type:'join',from:j,to:s.battle!.to,count:available(s,j)})
}
