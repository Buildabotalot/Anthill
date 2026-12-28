// Strategic HUD and input commands shared by the ground and overhead cameras.
import { canRestart } from './online.ts'
import { Vector3 } from 'three'
import * as target from './targeting.ts'
import { danger, dots, expected } from './marches.ts'
import { lookToward, view3 } from './follow.ts'
import { guideTrail, orderArrow } from './markers.ts'
import * as row from './row.ts'
import { decision } from '../sim/bots.ts'
import { shop, explain, effect, spotLocation } from './shop.ts'
import { cost, hillKind, kinds, resourceName, targets, dominant, useful } from '../sim/content.ts'
import { around, cap, hills, ids, spots, spotName } from '../sim/board.ts'
import { shortFight, briefing, diveTicks, neighbors, storesOpen, canBuild, headStart, returnTicks, active, available, camps, connected, goal, wild, joinOptions, choosingItems, lives, destinations, score, sources, standings, threat, truce, turnTicks, catchUp, roundOf,
  type World, type Action } from '../sim/world.ts'
import { ground, standing, type WalkInput } from '../sim/walk.ts'
import { colony, color } from './art.ts'
import { RoomDuel } from './roomDuel.ts'
import { dissolve } from './motion.ts'
import { camera, decides, drawDuel, keyHints, prepare, ready, show, ui } from './arena.ts'
import { aimYard, cutYard, drawYard, project } from './yard.ts'
import { soften } from './sharp.ts'
import { attend, between, edges, flyHome, flyToHill, flyToSpot, framed, hillInView, isHome, pixels, resetZoom, slideTo, tucked, zoomKey } from './zoom.ts'
import { beside, side, stands } from './crowd.ts'
import { faceoff, podium } from './stage.ts'
import { games } from '../sim/games.ts'
import { visit } from './spectate.ts'
import { species } from '../sim/species.ts'
import { alone, buttons, device, devices, held, walking, zoomKeys } from './input.ts'

const icon: Record<string, string> = {
  leaf: '<svg viewBox="0 0 20 20"><path d="M3 17C2 8 8 2 18 2c0 10-5 16-13 14z" fill="#8ed04b"/><path d="M3 18 13 7" stroke="#4b7f22" stroke-width="1.3" fill="none"/></svg>',
  sugar: '<svg viewBox="0 0 20 20"><path d="M10 2l7 4v8l-7 4-7-4V6z" fill="#fff"/><path d="M10 10l7-4v8l-7 4z" fill="#d9dfe6"/><path d="M10 10L3 6v8l7 4z" fill="#eef1f5"/></svg>',
  grit: '<svg viewBox="0 0 20 20"><path d="M4 14l2-8 6-3 5 5-1 7-7 3z" fill="#d9b27c"/><path d="M12 3l5 5-1 7-5-5z" fill="#b98d57"/></svg>',
  sap: '<svg viewBox="0 0 20 20"><path d="M10 2c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#f2a01e"/><path d="M8 11c-1 2-.5 4 1 5" stroke="#ffe0a0" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>' }

function stock(s:World,id:string){
  const p=s.players[+id]
  const trade=p.ant.crumbs>=3&&p.ant.trades<2
  return '<div class="bl stock'+(s.phase==='build'?' stores':'')+'">'+(s.phase==='build'?'<b>From your hills</b>':'')+p.stock.map((n,k)=>{
    const html=Object.values(icon)[k]+n+(s.phase==='build'?' <small>'+resourceName(k).toLowerCase()+'</small>':'')
    return trade?button('trade-'+p.id+'-'+k,html):'<span title="'+resourceName(k)+'">'+html+'</span>'
  }).join('')+(trade?'<small>Trade 3 crumbs</small>':'')+'</div>'
}
export const view={mode:3,get walk(){return this.mode===1},set walk(on:boolean){this.mode=on?1:3},confirm:'',from:'',to:'',kind:0,n:1,build:'',gather:null as {from:string;count:number}|null,lead:true,dropped:false,round:0,phase:'',names:[] as string[]}
const marked=(id:string)=>view.names[+id]||colony[+id]||'Wild ants'
// Only the scoreboard says who's a bot now. In a sentence it's just the name.
export const name=(id:string)=>marked(id).replace('\u2003Bot','')
export const button=(cmd:string,label:string,cls='',disabled=false)=>
  `<button data-cmd="${cmd}" class="${cls}" ${disabled?'disabled':''}>${label}</button>`
export function reset(){
  pouring=false;view.gather=null
  view.confirm=view.from=view.to=view.build='';view.n=1;view.kind=0
}
function options(s:World){
  if(s.phase==='build')return targets(s,view.build,view.kind,view.from)
  if(s.phase==='harvest')return row.choices()
  if(s.phase!=='march'&&s.phase!=='regroup')return []
  if(!view.from)return sources(s,s.active).filter(i=>s.phase==='regroup'?connected(s,i).some(j=>s.posts[j].troops.length<cap):
    !!destinations(s,i).length)
  return s.phase==='regroup'?connected(s,view.from).filter(i=>s.posts[i].troops.length<cap):
    destinations(s,view.from)
}
export function maxSend(s:World){
  return Math.min(available(s,view.from),s.phase==='regroup'&&view.to?cap-s.posts[view.to].troops.length:cap)
}
function amount(s:World){
  const min=view.from==='exile'?view.n:1
  return `<div class="row">${button('less','−','',view.n<=min)}<b>${view.n}</b>${button('more','+','',view.n>=maxSend(s))}</div>`
}
function orders(s:World){
  const p=active(s)
  if(view.confirm||s.phase==='harvest')return ''
  if(s.phase==='build')return ''
  const march=s.phase==='march'
  if(p.reserve.length&&march)view.from='exile'
  const kind=march?'Attack':'Move'
  return view.to?amount(s)+button('go',kind,'primary'):''
}
function pile(s:World,seats:number[]){
  const b=s.battle!
  const solo=seats.filter(Boolean).length===1
  const label=(id:string)=>solo&&seats[+id]?'You':name(id)
  const invites=s.players.flatMap(p=>{
    if(!seats[+p.id])return []
    const options=joinOptions(s,p.id)
    return options.map(i=>{
      const {x,z,hill}=spots[i]
      const dir=Math.round(Math.atan2(x-hills[hill].x,hills[hill].z-z)*4/Math.PI)
      const side=options.some(j=>i!==j&&spotName(i)===spotName(j))?
        ' ('+['north','northeast','east','southeast','south','southwest','west','northwest'][(dir+8)%8]+')':''
      return button('join-'+p.id+'-'+i,label(p.id)+' can join with '+available(s,i)+' from '+spotName(i)+side)
    }).concat(options.length?button('stay-'+p.id,'Stay out'):[])
  })
  const armies=b.armies.map((a,j)=>{
    const n=lives(s,a)
    const held=seats[+a.id]?s.players[+a.id].items:[]
    const items=held.map((item,k)=>useful(b.game!,item)?
      button('item-'+a.id+'-'+k,(a.item===k?'✓ ':'')+item):'<span>'+item+' saved for another game</span>').join('')
    const role=['Attacker','Defender'][j]??'Reinforcement'
    return `<div class="army">
      ${items?'<div class="powers">'+items+'</div>':''}
      <strong>${ants(a.troops.length)}</strong><b>${label(a.id)}</b>
      <span>${role} ${kinds[dominant(a.troops)].troop} ${n} ${n===1?'life':'lives'}</span>
    </div>`
  })
  const canUse=b.armies.some(a=>seats[+a.id]&&s.players[+a.id].items.some(item=>useful(b.game!,item)))
  return `<section class="tc battle"><h2>${b.armies[1].id===wild?'Short fight, ':''}${games[b.game!].name}</h2><span class="big">${spotName(b.to)} ${s.phase==='pile'?'Pile on':canUse?'Choose a power-up':'Get ready'} <span id="pileTime"></span> s</span></section>
    <section class="bc armies">${armies.join('')}${invites.length?'<div class="invitations">'+invites.join('')+'</div>':''}</section>`
}
function scoreboard(s:World,seats:number[]){
  if(!held('Tab'))return '<div class="tr leaders">'+s.order.map(id=>{
    const {crowns,points}=score(s,id)
    return '<div class="'+(seats[+id]?'mine':'')+'" style="--c:'+color(id)+'"><i></i>'+marked(id)+
      '<span aria-label="'+crowns+' crowns"><b>'+'♛'.repeat(crowns)+'</b>'+'♛'.repeat(Math.max(0,goal(s)-crowns))+'</span><em aria-label="'+points+' points">'+points+' <small>'+(points===1?'point':'points')+'</small></em></div>'
  }).join('')+'</div>'
  return `<table class="tr who"><tr><td>Round ${Math.ceil(s.turn/s.players.length)} of ${s.rounds}</td><td>Points</td><td>Spots</td><td>Crowns</td><td>Ants</td>${Object.values(icon).map(v=>'<td>'+v+'</td>').join('')}</tr>
  ${s.order.map(id=>{
    const n=score(s,id)
    return `<tr class="${s.active===id?'on':''}" style="--c:${color(id)}"><td><u></u>${marked(id)}${!seats[+id]&&!view.names[+id]?' Bot':''}</td>
      <td>${n.points}</td><td>${n.spots}</td><td>${n.crowns}</td><td>${n.troops}</td>${s.players[+id].stock.map(v=>'<td>'+v+'</td>').join('')}</tr>`
  }).join('')}</table>`
}
function production(hill:string){
  const kind=hillKind(hill)
  const count=around[hill].filter(i=>spots[i].level==='foot').length
  return '<b>'+hills[hill].name+'</b> makes '+(kind>=0?count+' '+resourceName(kind).toLowerCase():'any '+count)
}
function crowned(s:World,hill:string){
  const {owner}=s.posts[Object.keys(spots).find(i=>spots[i].hill===hill&&spots[i].level==='crown')!]
  return '<b style="color:'+(owner?color(owner):'#fff')+'">♛</b> '
}
// One line about a spot or a hill you point at.
function describe(s:World,id:string){
  const p=s.posts[id],spot=spots[id],k=hillKind(spot.hill)
  const troops=kinds.flatMap((kind,i)=>{
    const n=p.troops.filter(t=>t===i).length
    return n?[n+' '+kind.troop+(n===1?'':'s')]:[]
  }).join(', ')
  return spotName(id)+'. '+(p.owner?name(p.owner)+', '+troops:ants(p.troops.length).replace(' ',' wild '))+(p.wall?', behind a wall':'')+'. '+
    (spot.level==='foot'?'Gives '+(k<0?'any resource':resourceName(k).toLowerCase()):'Makes 1 new ant')+' every turn.'
}
function describeHill(id:string){
  const k=hillKind(id)
  return hills[id].name+' gives '+(k<0?'any resource you like':resourceName(k).toLowerCase())+'. Hold all of it for '+(hills[id].home?2:3)+' extra ants a turn.'
}
const chosen=()=>view.to||ui.querySelector<HTMLElement>('.post.picked')?.dataset.cmd?.slice(5)||view.from
export function changeView(s:World,mode:number){
  if(s.battle||s.winner)return
  row.cancel();target.cancelDrag()
  if(mode===2)flyToHill(spots[chosen()]?.hill??active(s).home)
  view.mode=mode===1?1:3
  // From above, the arrows pick a target again.
  if(!view.walk)view.gather=null
}
// Fly in to the spot you've picked, or back out.
export function flyIn(s:World){
  if(s.battle||s.winner)return
  if(!view.walk&&!isHome())flyHome()
  else flyToSpot(chosen()||around[active(s).home].find(i=>spots[i].level==='crown')!)
  changeView(s,3)
}
function changeHill(dir:number){
  const list=Object.keys(hills).sort((a,b)=>hills[a].z-hills[b].z||hills[a].x-hills[b].x)
  flyToHill(list[(list.indexOf(hillInView())+dir+list.length)%list.length])
}
// A click inside a spot's ring is a click on the spot.
export function tapGround(x:number,z:number){
  const id=ids.find(i=>Math.hypot(spots[i].x-x,spots[i].z-z)<1.25)
  if(id)ui.querySelector<HTMLButtonElement>('[data-cmd=spot-'+id+']:enabled')?.click()
}
const ants=(n:number)=>n+(n===1?' ant':' ants')
const attacksLeft=(s:World)=>s.attacks+(s.attacks===1?' attack left':' attacks left')
// The same forecast as the view from above, in words that fit on foot.
function odds(s:World,from:string,to:string,n:number,stakes=false){
  const {attack,defend,say,lose}=expected(s,{from,to,min:1,max:n},n)
  return say+'. Head start: you '+dots(attack)+' them '+dots(defend)+(stakes?'<br>If you lose: '+lose+'.':'')
}
// Bot choice uses seeded tie-breaks. Sample on a copy to leave the real draw intact.
function suggestion(s:World){
  return decision({...s})
}
function preferred(s:World){
  if(view.confirm)return 'confirm'
  if(view.to)return 'go'
  if(s.phase==='harvest'&&!row.left())return 'next'
  const a=suggestion(s.phase==='harvest'?row.future():s)
  if(a.type==='place')return 'spot-'+a.to
  if(a.type==='buy')return !view.build?'buy-'+a.build:'spot-'+(a.from&&!view.from?a.from:a.to)
  if(a.type==='march'||a.type==='regroup')return 'spot-'+(view.from?a.to:a.from)
  return a.type
}
function highlight(s:World,pick=preferred(s)){
  ui.querySelector('[data-main]')?.removeAttribute('data-main')
  const target=ui.querySelector('[data-cmd="'+pick+'"]:enabled')
  if(target)target.setAttribute('data-main','')
}
// What to do now: one instruction, one reason, and what each key does.
type Key=[key:string,does:string,cmd?:string]
interface Prompt { say:string; why:string; keys:Key[] }
const nextStep=(s:World)=>s.phase==='harvest'&&canBuild(row.future())?'Start building':'Start attacking'
const endStep=(s:World):Key=>s.phase==='regroup'?['N','End turn','pass']:['N',s.phase==='build'?'Done building':'Done attacking','next']
// Every selectable word has at least one legal purchase. Keep the board preview and the order together.
let shelf:ReturnType<typeof shop>,slot=0,selected='',purchase:Extract<Action,{type:'buy'}>|undefined
function compare(s:World){
  shelf=shop(s)
  // With the way out of the step picked, keep showing what you left.
  const cmd=ui.querySelector<HTMLElement>('.builds .picked')?.dataset.cmd??(ui.querySelector('.keys .picked')&&'buy-'+purchase?.build)
  const offer=shelf.offers.find(o=>'buy-'+o.id===cmd)??shelf.offers[0]
  if(!offer){purchase=undefined;return}
  const key=[s.turn,s.revision,offer.id].join('/')
  if(key!==selected){slot=0;selected=key}
  purchase=offer.orders[slot%offer.orders.length]
}
export function buildKey(dir:string){
  if(!purchase||!['left','right','up','down'].includes(dir))return false
  const list=[...ui.querySelectorAll<HTMLButtonElement>('.builds button')],i=list.findIndex(el=>el.classList.contains('picked'))
  if(i<0){if(dir!=='down')list.find(el=>el.dataset.cmd==='buy-'+purchase!.build)?.focus({preventScroll:true})}
  else if(dir==='left'||dir==='right'){
    list[(i+(dir==='left'?-1:1)+list.length)%list.length]?.focus({preventScroll:true})
  }else{
    const count=shelf.offers.find(o=>o.id===purchase?.build)!.orders.length
    // Down past the last spot goes on to the way out of the step.
    if(dir==='down'&&slot===count-1)ui.querySelector<HTMLButtonElement>('.keys button')?.focus({preventScroll:true})
    else slot=(slot+count+(dir==='down'?1:-1))%count
  }
  return true
}
function buildLine(s:World):Prompt{
  if(!purchase)return {say:'Done building',why:'',keys:[endStep(s)]}
  // Everything you can build, with what it does and its price, or what you still need for it.
  const pictures=Object.values(icon),item=(name:string,does:string,price:string)=>'<b>'+name+'</b><span>'+does+'</span><small>'+price+'</small>'
  const bill=({build,kind}:Pick<Extract<Action,{type:'buy'}>,'build'|'kind'>)=>{
    const price=cost(build,kind)
    return [...new Set(price)].map(k=>pictures[k]+price.filter(i=>i===k).length).join(' ')
  }
  const words=shelf.offers.map(o=>button('buy-'+o.id,item(o.name,effect[o.id],bill(o.id===purchase!.build?purchase!:o.orders[0])))).join('')+
    shelf.short.map(o=>'<span class="short">'+item(o.name,effect[o.id],(o.id==='recruit'?'':bill({build:o.id,kind:0})+' ')+o.needs)+'</span>').join('')
  const keys:Key[]=[['← →','Choose']]
  if(purchase.to)keys.push(['↑ ↓','Pick a spot'])
  keys.push(['Enter','Buy'],endStep(s))
  return {say:'<span class="builds">'+words+'</span>',why:explain(s,purchase,view.walk),keys}
}
function buildPreview(s:World){
  if(!purchase?.to||s.phase!=='build'||view.build||view.confirm)return ''
  const {from,to,build}=purchase,{x,y,z}=spots[to]
  const mark=build==='recruit'?'+1':build==='wall'?'▥':'Tunnel'
  // On foot the mark is left out where the list of builds would cover it.
  const at=projected.set(x,y+.18,z).project(camera),clear=!view.walk||Math.abs(at.x)<.95&&(1-at.y)*innerHeight/2/em()>11
  return orderArrow(from,to,camera)+(clear?'<b class="proposed" style="'+project(x,y+.18,z)+';--out:'+side(to)+'">'+mark+'</b>':'')
}
// Who held each spot before it was taken, because a rival's move matters most when the spot was yours.
let you='',turn=0,holders:Record<string,string>={},taken={to:'',from:'',turn:0}
function watch(s:World,seats:number[]){
  you=several(seats)?'':String(seats.findIndex(Boolean))
  watchClock(s)
  if(s.turn<turn)holders={}
  turn=s.turn
  for(const i of ids){
    const now=s.posts[i].owner,was=holders[i]
    if(was!==undefined&&was!==now&&now===s.active)taken={to:i,from:was,turn}
    holders[i]=now
  }
}
// A turn that ends with nothing left on the clock ran out of time. Rooms report every snapshot, so it's caught behind a pause too.
let clock={turn:0,left:0,id:''},late=''
export function watchClock(s:World){
  if(s.turn!==clock.turn)late=s.turn===clock.turn+1&&clock.left<30?clock.id:''
  clock={turn:s.turn,left:s.remaining,id:s.active}
}
const ranOut=()=>late&&'Time ran out, so '+(late===you?'your':name(late)+'’s')+' turn ended.'
const whose=(id:string)=>!id||id===wild?'a wild spot':id===you?'your spot':name(id)+'’s spot'
// The last spot taken by the colony whose turn it is.
const raid=(s:World)=>s.steps&&s.last?.id===s.active&&taken.to===s.last.to&&taken.turn===s.turn?{...s.last,from:taken.from}:null
// Which of your spots need ants, said the same way in every step.
function guard(s:World,id:string){
  const near=ids.filter(i=>s.posts[i].owner===id).map(i=>danger(s,i).count-s.posts[i].troops.length+1)
  const reach=ids.some(i=>s.posts[i].owner===id&&danger(s,i).count>=0)
  return truce(s)?'Rivals can’t attack yet.':!reach?'No rival can reach your spots yet.':near.some(n=>n>0)?'A rival has enough ants to take the marked spots.':'You have more ants than the rivals next door.'
}
function prompt(s:World,mine:boolean):Prompt{
  if(!mine){
    const r=raid(s)
    return {say:r?name(r.id)+' took '+whose(r.from)+' and lost '+(r.lost?ants(r.lost):'no ants'):name(s.active)+' is planning',
      why:ranOut()||(you&&s.players[+you]?guard(s,you):''),keys:s.people.includes(s.active)?[]:[['Hold Space','Go faster']]}
  }
  if(view.confirm){
    const back:Key=['Esc','Go back','keep']
    if(s.phase==='harvest')return {say:'Place your other '+ants(row.left())+' for you?',why:'They go where rivals are closest.',keys:[['Enter','Yes, place them','confirm'],back]}
    return {say:'Stop with '+attacksLeft(s)+'?',
      why:'You can still fight a rival this turn.',
      keys:[['Enter',view.confirm==='pass'?'End turn':'Stop attacking','confirm'],back]}
  }
  const tab:Key[]=s.turn>s.players.length*2?[]:[['Hold Tab','Details']]
  if(s.phase==='harvest'){
    const n=row.left(),undo:Key[]=row.placed()?[['Esc','Take one back','undo']]:[]
    const gift=row.gifts().map(g=>hills[g.hill].name+' makes '+kinds.map((k,i)=>button('gift-'+g.grant+'-'+i,k.resource,i===g.kind?'on':'')).join(' ')).join('<br>')
    if(row.spare())return {say:'No room for '+ants(row.spare()).replace(' ',' more '),why:gift||cap+' ants fit on a spot.',keys:[['Enter',nextStep(s),'next'],...undo]}
    if(!n)return {say:row.placed()?'All placed':'Choose what your hill makes',why:gift||'Drag an ant back if you change your mind.',keys:[['Enter',nextStep(s),'next'],...undo]}
    return {say:n===1?'Drag your '+(row.placed()?'last':'new')+' ant onto a spot':'Drag your <i class="n">'+n+'</i> new ants onto your spots',
      why:gift||'More ants on a spot make it harder to take, and stronger when it attacks.',
      keys:[['Arrows','Pick a spot'],['Enter',ui.querySelector('.cue .picked')?'Choose':'Place 1'],...(n>1?[['Hold Enter','Place all','all'] as Key]:[]),...undo,...tab]}
  }
  const done=endStep(s)
  if(s.phase==='build'&&!view.build)return buildLine(s)
  if(s.phase==='build')return {
    say:view.build==='dig'?view.from?'Choose a slope next door':'Choose a foot you hold':'Choose a spot for '+(view.build==='wall'?'a wall':'a '+kinds[view.kind].troop),
    why:'Every build uses resources from your hills.',keys:[['Enter','Choose'],...(view.build?[['Esc','Back','cancel'] as Key]:[]),done]}
  const attack=s.phase==='march'
  if(view.to)return {say:attack?odds(s,view.from,view.to,view.n):'Move '+ants(view.n)+' to '+spotName(view.to),
    why:attack?'You fight it out in a mini game. One ant always stays behind.':'You move once, then your turn ends.',keys:[['← →','How many'],['Enter','Send '+ants(view.n),'go'],['Esc','Back','cancel']]}
  const rival=view.from&&options(s).some(i=>s.posts[i].owner)
  return {say:view.from==='exile'?'Attack any foot with your 4 exiles':attack?view.from?'Pick a glowing spot to attack':'Pick a spot to attack from':view.from?'Pick where they go':'Move ants between your spots, or end your turn',
    why:!attack?guard(s,s.active):attacksLeft(s)+'. '+(rival?'Only '+(s.fights===1?'one':s.fights)+' can be against a rival.':'Every fight is a mini game, and more ants give you a bigger head start.'),
    keys:[['Arrows','Pick a spot'],['Enter','Choose'],...(view.from&&view.from!=='exile'?[['Esc','Back','cancel'] as Key]:[]),done,...tab]}
}
function targetPrompt(s:World,t:ReturnType<typeof target.targetBoard>):Prompt{
  const attack=s.phase==='march',rival=s.posts[t.aim]?.owner
  const done=endStep(s)
  if(attack&&active(s).reserve.length)return {
    say:'Attack any foot with your '+active(s).reserve.length+' exiles',
    why:'Win to get a spot back. '+t.odds,
    keys:[['← →','Pick a target'],['Enter','Send '+ants(t.amount)],done]}
  const keys:Key[]=[['← →',attack?'Pick a target':'Pick a spot'],['↑ ↓','How many'],['Enter',(attack?'Send ':'Move ')+ants(t.amount)],done]
  if(t.carried&&!t.aim)return {say:'Drag '+ants(t.amount)+' to a glowing spot',why:'Let go anywhere else to cancel.',keys:[['Esc','Cancel']]}
  if(t.carried)return {say:'Release to '+(attack?'attack with ':'move ')+ants(t.amount),why:t.odds||'Let go anywhere else to cancel.',keys:[['Esc','Cancel']]}
  if(!t.amount)return {say:attack?'Pick a spot to attack':'Move ants between your spots, or end your turn',why:'',keys:[done]}
  if(t.report)return {say:t.report,why:attack?'Attack again, or press N to move on.':'Next, move ants between your spots once. '+guard(s,s.active),keys}
  const n=s.posts[t.aim]?.troops.length??0
  return {say:attack?'Attack '+(rival?name(rival)+'’s ':'')+n+(rival?'':' wild')+(n===1?' ant':' ants')+' with '+t.amount+'?':'Move ants between your spots, or end your turn',
    why:!attack?guard(s,s.active):(roundOf(s)<3?'Every fight is a mini game. ':attacksLeft(s)+'. ')+t.odds,keys}
}
const lead=(n:number,attack:boolean)=>'Lead your '+ants(n)+(attack?' into a gold ring to attack':' to a gold ring')
// On foot you use the spot you're standing on, so Enter is only listed when it does something there.
function walkPrompt(s:World,mine:boolean,a:World['players'][number]['ant'],at:string,legal:string[]):Prompt{
  const p=prompt(s,mine),keys:Key[]=[['WASD','Walk']],here=legal.includes(at)
  const act=(does:string):Key[]=>[['Enter',does,'use'],...keys]
  if(!mine)return {...p,keys}
  if(view.confirm||view.to||s.phase==='build'&&!view.build)return p
  if(s.phase==='harvest'){
    const n=row.left()
    if(!n)return row.gifts().length||row.spare()?p:{...p,why:'You can still take one back.'}
    return here?{...p,say:'Place '+ants(n)+' here?',keys:act('Place '+(n>1?'them':'it'))}:{...p,say:'Walk to a glowing spot to place '+(n>1?'your '+n+' new ants':'your new ant'),keys}
  }
  const end=endStep(s)
  if(s.phase==='build')return here?{...p,say:'Build here?',keys:[...act('Build'),end]}:{...p,say:'Walk to a glowing spot to build',keys:[...keys,end]}
  const attack=s.phase==='march',home=s.posts[at]?.owner===s.active
  if(attack&&active(s).reserve.length){
    const n=active(s).reserve.length
    return here?{say:'Attack with your '+n+' exiles?',why:odds(s,'exile',at,n,true),keys:[...act('Attack'),end]}:
      {say:'Lead your '+n+' exiles to any glowing foot',why:'Win the fight to get a spot back.',keys:[...keys,end]}
  }
  if(view.gather){
    const {count}=view.gather,stay=s.posts[at].troops.length-count
    // The spot the gold trail will lead to.
    const far=(i:string)=>Math.hypot(a.x/6-spots[i].x,a.z/6-spots[i].z)
    const to=attack?destinations(s,at).sort((i,j)=>far(i)-far(j))[0]:'',p=to&&s.posts[to]
    return {say:(attack?'Attack with ':'Bring ')+'<i class="n">'+count+'</i> '+(count===1?'ant':'ants')+(attack?'?':' with you?'),why:(p?odds(s,at,to,count)+'<br>Against '+p.troops.length+(p.owner?'':' wild')+' at the '+spotName(to)+'. ':'')+(stay===1?'1 ant stays':stay+' ants stay')+' here.',
      keys:[['← →','How many'],['Enter','Go','use'],['Esc','Back','cancel']]}
  }
  if(a.route.length)return {say:'Your ant is on its way',why:'Steer any time to take over.',keys:[...keys,end]}
  if(!a.count)return at&&home&&here?
    {say:'Choose who comes with you',why:attack?'More ants give you a bigger head start.':'They follow you to the next spot.',keys:[...act('Gather ants'),end]}:
    {...p,say:'Walk to a glowing spot to gather ants',keys:[...keys,end]}
  if(attack&&at&&destinations(s,a.from).includes(at)){
    const p=s.posts[at],n=p.troops.length
    return {say:'Attack '+(p.owner?name(p.owner)+'’s '+ants(n):n+' wild '+(n===1?'ant':'ants'))+'?',why:odds(s,a.from,at,a.count,true),keys:[...act('Attack'),end]}
  }
  if(!attack&&here){
    const count=Math.min(a.count,cap-s.posts[at].troops.length)
    return {say:'Leave your '+ants(count)+' here?',why:p.why,keys:[...act('Leave them'),end]}
  }
  if(at===a.from)return {say:lead(a.count,attack),why:'Follow the gold trail.',keys:[...keys,['Esc','Change count','cancel'],end]}
  return {say:lead(a.count,attack),why:attack?'Step inside it, then press Enter to fight.':'That’s where they stay.',keys:[...keys,end]}
}
// When an attack puts you on the ground beside your ants, go straight to how many come along.
let muster=false
export function gatherFirst(s:World,send:(id:string,a:Action)=>void){
  if(!muster||!view.walk||s.battle||s.intro||view.confirm)return
  const a=active(s).ant,at=standing(a)
  if(s.phase!=='march'||a.count||view.gather||active(s).reserve.length)muster=false
  else if(at&&camps(s).includes(at)){muster=false;useSpot(s,send)}
}
let skipped:World|null=null,skippedAt=-1
export function skipEmpty(s:World,send:(id:string,a:Action)=>void){
  // Out of time: send what's been placed before the rules place it all in one heap.
  if(s.phase==='harvest'&&s.remaining<90&&row.placed())row.send(s.active,send)
  if(s.intro||s.battle||s.winner||s.phase==='harvest'||skipped===s&&skippedAt===s.revision)return
  if(s.phase==='build'&&canBuild(s))return
  if(s.phase==='march'&&(active(s).reserve.length||sources(s,s.active).some(i=>
    destinations(s,i).length>0)))return
  if(s.phase==='regroup'&&sources(s,s.active).some(i=>connected(s,i).some(j=>s.posts[j].troops.length<cap)))return
  skipped=s;skippedAt=s.revision
  send(s.active,{type:s.phase==='regroup'?'pass':'next'})
}
function canFight(s:World){
  return s.fights>0&&(active(s).reserve.length?['exile']:sources(s,s.active))
    .some(i=>destinations(s,i).some(j=>s.posts[j].owner))
}
// Which picture is up around a fight, how long the camera takes to move in, and how close it gets to the spot.
let stage:'yard'|'faces'|'duel'='yard'
let seen:{seed:number;follow:string}|undefined
const approach=60,close=.8
const pointsRule='A spot is 1 point, or 4 with a crown.'
const winning=(s:World,id:string)=>name(id)+' holds '+score(s,id).crowns+' crowns and wins next turn. Take one back.'
// Top left: how to win, and how far along you are.
function goalLine(s:World,me:string){
  if(!s.players[+me])return ''
  const need=goal(s),{crowns:have}=score(s,me),danger=threat(s,me)
  return '<div class="tl goal" style="--c:'+color(me)+'"><span><b>'+'♛'.repeat(Math.min(have,need))+'</b>'+'♛'.repeat(Math.max(0,need-have))+'</span><br>'+
    (danger?winning(s,danger).replace(' and wins','<br>and wins'):have<need?'Hold '+need+' crowns until your next turn to win.':'Keep '+need+' crowns until your next turn to win.')+
    '<br><small>Or have the most points after round '+s.rounds+'.<br>'+pointsRule+'<br>Round '+roundOf(s)+' of '+s.rounds+
    (held('Tab')?'<em>'+name(me)+': '+species[s.players[+me].species].power+'</em>':'')+'</small></div>'
}
function steps(s:World,seats:number[]){
  const sec=Math.ceil(s.remaining/60)
  const phases=[['harvest','Place'],['build','Build'],['march','Attack'],['regroup','Move']]
  if(!seats[+s.active])return '<div class="steps"><strong style="color:'+color(s.active)+'">'+name(s.active)+'’s turn</strong></div>'
  return '<div class="steps">'+(several(seats)?'<strong style="color:'+color(s.active)+'">'+name(s.active)+'</strong>':'')+
    phases.filter(([id])=>id!=='build'||storesOpen(s)).map(([id,title])=>id===s.phase?'<b>'+title+'</b>':'<span>'+title+'</span>').join('')+
    (sec<=20?'<em>0:'+String(sec).padStart(2,'0')+'</em>':'')+'</div>'
}
const otherView=():Key=>['V',view.walk?'Bird’s-eye':'Third person','map']
const footKeys=():Key[]=>view3.behind?[['Mouse','Look'],['Y','From above']]:[['Y','From behind']]
const padKeys:Record<string,string>={Scroll:'Triggers',Arrows:'Stick',Enter:'A','Hold Enter':'Hold A',Esc:'B',N:'RB',WASD:'Stick','Arrows or WASD':'Stick',Mouse:'Right stick',Y:'Right stick click',V:'Y','Hold Space':'Hold A','← →':'Left and right'}
function cue(s:World,mine:boolean,seats:number[],p:Prompt,about=''){
  const device=seats[+s.active],pad=device>2,choosing=!view.walk||!!view.confirm||s.phase==='build'&&!view.build
  const keys=[...p.keys,...(view.confirm||view.to?[]:[...(view.walk?footKeys():[['Scroll',isHome()?'Zoom in':'Zoom','zoom'] as Key]),otherView()])].map(([key,does,cmd])=>{
    // Two people on one keyboard have half of it each.
    const own=does==='Walk'&&device<3?alone(seats)&&!walking.choosing?'Arrows or WASD':device===2?'Arrows':key:pad?padKeys[key]??key:key
    const text='<b>'+own+'</b> '+does
    // Arrows can reach the way out of a step. On foot, Enter uses the spot, so nothing here is ever picked.
    return cmd&&choosing&&/^(next|pass|confirm|keep|go)$/.test(cmd)?button(cmd,text):'<span'+(cmd?' data-cmd="'+cmd+'"':'')+'>'+text+'</span>'
  }).join('')
  return '<div class="bc cue">'+steps(s,seats)+'<h2>'+p.say+'</h2><p>'+(row.remark()||about||p.why)+'</p><div class="keys">'+keys+'</div></div>'
}
// Enter did nothing here, so point back at what will.
function nudge(){
  ui.querySelector('.cue h2')?.animate([{scale:1},{scale:1.07},{scale:1}],{duration:280,easing:'ease-in-out'})
}
let wonAt=0
// The same points and the same ants after the last round is a shared win.
function shared(s:World){
  const rows=standings(s)
  return s.intro?[s.winner]:rows.filter(r=>r.points===rows[0].points&&r.troops===rows[0].troops).map(r=>r.id)
}
const verdict=(s:World)=>shared(s).length>1?'It’s a tie!':name(s.winner)+' wins!'
function ending(s:World,now:number){
  const rows=standings(s),tie=rows[0].points===rows[1].points,even=shared(s).map(name)
  // A crown win happens as the turn opens, before the intro counts down.
  const reason=s.intro?'Held '+score(s,s.winner).crowns+' crowns at the start of the turn.':
    even.length>1?even.slice(0,-1).join(', ')+' and '+even.at(-1)+' share the win, with the same points and ants.':
    (rows[0].crowns>=goal(s)?'Held '+rows[0].crowns+' crowns, and had the most points when the rounds ran out.':'Most points when the rounds ran out.')+(tie?' More ants broke the tie.':'')
  podium([s.winner,...rows.map(r=>r.id).filter(id=>id!==s.winner)],now)
  show('finished',`<div class="tl"><h1>${verdict(s)}</h1><p class="big">${reason}</p></div>
    <table class="who final bl"><tr><td></td><td>Points</td><td>Spots</td><td>Crowns</td><td>Ants</td></tr>
      ${rows.map(r=>`<tr${shared(s).includes(r.id)?' class="on"':''}><td><u style="--c:${color(r.id)}"></u>${name(r.id)}</td><td>${r.points}</td><td>${r.spots}</td><td>${r.crowns}</td><td>${r.troops}</td></tr>`).join('')}</table>
    <nav class="br menu">${canRestart()?button('again','Play again','primary'):'<p>The host can start another game</p>'}${button('home','Back to title')}</nav>`)
}
const several=(seats:number[])=>seats.filter(Boolean).length>1
const controls=(d:number)=>devices[d]+(d<3?' and '+buttons[d]:'')
function announcement(s:World,seats:number[]){
  const round=roundOf(s),report=s.report,danger=threat(s,s.active),device=seats[+s.active],behind=catchUp(s)
  const leader=s.players.find(p=>score(s,p.id).crowns===goal(s)-1)
  const bonus=round===1?headStart(s,s.active):0
  const reason=bonus?'<p class="big">Going '+['first','second','third','last'][s.turn-1]+': '+ants(bonus).replace(' ',' extra ')+' on the crown</p>':
    behind&&device?'<p class="big">You’re behind, so you get '+ants(behind).replace(' ',' extra ')+'</p>':''
  // Skipping the local tour doesn't advance the other players' room clock.
  const countdown=view.names.length&&s.turn===1?'<p class="big">Placing starts in '+Math.ceil(s.intro/60)+' s</p>':''
  const news=danger?winning(s,danger):truce(s)?'One attack each, on wild ants. Rivals can’t attack yet.':
    round===1?'One attack each this round.':
    round===2?(s.players.length>2?'The truce is over. Two attacks each, one of them on a rival.':'Two attacks each this round.'):
    round===3?'New this round: Build. Spend what your hills make. You also get three attacks a turn.':
    round===s.rounds?'Final round. Most points wins. '+pointsRule:
    round===4?'New to build: Rush for 1 more attack, and Power-up for a later fight.'+(round===s.rounds-1?' Last 2 rounds.':''):
    round===5?'New to build: Tunnel, a shortcut into the hill next door.':
    round===s.rounds-1?'Last 2 rounds':leader?name(leader.id)+' needs 1 more crown':'Round '+round
  return '<section class="center"><h1>'+(device&&!several(seats)?'Your turn':name(s.active)+'’s turn')+'</h1>'+
    (device&&several(seats)?'<p class="big">'+controls(device)+'</p>':'')+(late?'<p class="big">'+ranOut()+'</p>':'')+'<p class="big">'+news+'</p>'+reason+countdown+
    (report?'<p>'+(seats[+report.id]?'You':name(report.id))+' took '+(report.taken||'no')+(report.taken===1?' spot':' spots')+' and lost '+ants(report.lost)+'</p>':'')+'</section>'
}
function orderMenu(s:World){
  const contents=orders(s).trim()
  if(!contents)return ''
  if(!view.walk&&view.to){
    const {x,y,z}=spots[view.to]
    return '<aside class="orders selection" style="'+project(x,y+.13,z)+'">'+contents+'</aside>'
  }
  return '<aside class="orders stack">'+contents+'</aside>'
}
// The size of plain text in pixels, the same as --s in style.css.
const em=()=>Math.max(12,Math.min(20,innerWidth*.0112))
// Clear of the edges and of the words along the bottom.
const onScreen=(at:string)=>{
  const [x,y]=at.match(/-?[\d.]+/g)?.map(Number)??[-1,-1]
  return x>2&&x<98&&y>7&&y<74
}
// Walking uses the same commands and legality checks as the overhead map.
let tap=false
export function applyWalkingButton(s:World,values:Record<string,WalkInput>){
  const value=values[s.active]
  if(value&&view.walk&&(s.phase==='march'||s.phase==='regroup'))value.a=value.a||held('Enter')||tap
  tap=false
}
// Back at the spot your ants came from, you can still change how many come along.
export function recount(s:World,send:(id:string,a:Action)=>void){
  const {ant}=active(s)
  if(!view.walk||view.gather||s.battle||s.phase!=='march'&&s.phase!=='regroup'||!ant.count||standing(ant)!==ant.from)return false
  useSpot(s,send,true)
  return true
}
export function useSpot(s:World,send:(id:string,a:Action)=>void,again=false){
  if(view.confirm||s.battle||s.winner||s.intro)return
  const a=active(s).ant,at=standing(a)
  if(s.phase==='harvest'){
    if(!row.left())mapCommand(s,'next',send)
    else if(at&&row.choices().includes(at)){
      while(row.drop(at));
      if(!row.left())row.send(s.active,send)
    }else nudge()
  }else if(!at)nudge()
  else if(s.phase==='build'&&view.build&&options(s).includes(at))mapCommand(s,'spot-'+at,send)
  else if((s.phase==='march'||s.phase==='regroup')&&view.from&&options(s).includes(at)){
    view.to=at;view.n=maxSend(s)
    mapCommand(s,'go',send)
  }else if(view.gather)view.gather=null
  else if(a.count&&a.from===at&&!again)nudge()
  else if(s.phase==='march'||s.phase==='regroup'){
    if(options(s).includes(at)&&!(s.phase==='regroup'&&a.count&&a.from!==at)){
      // Keep the pick local while room snapshots still show the previous party.
      view.gather={from:at,count:a.from===at?a.count:available(s,at)}
      if(a.from!==at)send(s.active,{type:'gather',...view.gather})
    }else tap=true
  }
}
// Left and right change how many come along. Escape sends them all back.
export function countAnts(s:World,by:number,send:(id:string,a:Action)=>void){
  if(!view.gather)return
  const {from,count}=view.gather,n=by?Math.max(1,Math.min(available(s,from),count+by)):0
  if(!by)view.gather=null
  else view.gather.count=n
  if(n!==count)send(s.active,{type:'gather',from,count:n})
}
// A held Enter keeps dropping ants, one after another. So does "Place all".
let repeat=Infinity,pouring=false
// Choosing what a hill makes sends the highlight back to the board.
let gifted=0
function pour(aim:string){
  const now=performance.now()
  if(!pouring&&!held('Enter')&&![3,4,5,6].some(d=>device(d).a))repeat=Infinity
  if(!row.left()){pouring=false;repeat=Infinity}
  if(now<repeat)return
  // On the way to those words the mouse crosses other spots, so keep to the last one you chose.
  if(!row.drop(pouring&&row.latest()||aim)&&!row.drop(aim))pouring=false
  repeat=now+95
}
let lastPick='',pickStep:string|undefined=''
// Keep walking counts clear of the goal, the instruction and the edge of the screen.
const projected=new Vector3()
function spotLabel(id:string,n:number,kept:number[][],below:number){
  const {x,y,z}=spots[id]
  // Numbers don't show through a hill, behind the words at the top or the arrow at the side, or on top of a nearer number.
  const eye=camera.position
  for(let i=1;i<14;i++){
    const t=i/14
    if(y+.4+(eye.y-y-.4)*t<ground((x+(eye.x-x)*t)*6,(z+(eye.z-z)*t)*6)/6)return ''
  }
  const point=projected.set(x,y+.56,z).project(camera),left=point.x*innerWidth/2/em(),top=(1-point.y)*innerHeight/2/em()
  if(Math.abs(left)>innerWidth/2/em()-4.5||point.y>.93||point.y<-.53||top<(point.x<-.48?12:Math.abs(point.x)<(below>8?.9:.5)?below:0))return ''
  if(kept.some(k=>Math.abs(k[0]-left)<1.8&&Math.abs(k[1]-top)<2))return ''
  kept.push([left,top])
  return '<span class="at big" style="'+project(x,y+.56,z)+'">'+n+'</span>'
}
// Behind your ant you can't see everything, so an arrow at the edge says which way to turn for the nearest spot.
function wayTo(id:string,a:World['players'][number]['ant']){
  if(!id||!view3.behind||standing(a)===id)return ''
  const x=spots[id].x-a.x/6,z=spots[id].z-a.z/6,off=Math.atan2(-x,-z)-view3.yaw,turn=Math.atan2(Math.sin(off),Math.cos(off))
  return '<div class="way '+(turn>0?'left':'right')+'" data-turn="'+turn.toFixed(2)+'" data-far="'+Math.hypot(x,z).toFixed(1)+'"'+(Math.abs(turn)<.62?' hidden':'')+'>'+(turn>0?'‹':'›')+'</div>'
}
const roomDuel=new RoomDuel()
export function renderMap(s:World,seats:number[],now:number,follow:string,exploring=false){
  const was=visit.open,looking=visit.frame(s,seats,held('Tab'),view)
  if(was!==looking)resetZoom()
  const mine=!looking&&!!seats[+s.active]
  watch(s,seats)
  if(s.turn!==view.round||s.phase!==view.phase){
    const before=view.phase
    // The attack took you down there, so the next turn starts from above, where you place ants.
    if(s.turn!==view.round&&view.dropped)view.walk=view.dropped=false
    reset();view.round=s.turn;view.phase=s.phase
    if(s.phase==='march'&&active(s).reserve.length)view.from='exile'
    // You lead an attack yourself, so drop down behind your ant, facing the nearest spot to start from.
    else if(s.phase==='march'&&mine&&!exploring&&view.lead&&(before==='harvest'||before==='build')){
      const a=active(s).ant,near=(i:string)=>Math.hypot(spots[i].x-a.x/6,spots[i].z-a.z/6)
      const from=camps(s)[0]
      if(from){
        const to=near(from)>1?from:destinations(s,from).sort((i,j)=>near(i)-near(j))[0]
        view.walk=view.dropped=muster=true;lookToward(spots[to].x-a.x/6,spots[to].z-a.z/6)
      }
    }
  }
  if(view.gather&&standing(active(s).ant)!==view.gather.from)view.gather=null
  // Between the ground and the view from above the picture fades. Flying there crosses empty grass, with neither your ant nor the board in sight.
  if(!s.battle&&s.phase!=='finished'){
    const next=view.walk?follow:''
    if(stage==='yard'&&seen?.seed===s.seed&&!seen.follow!==!next){
      drawYard(s,now,seen.follow,0,false,true);dissolve();cutYard()
    }
    seen={seed:s.seed,follow:next}
  }
  // Coming back up from the ground shows the whole yard, however close you were before.
  if(view.walk&&!isHome())resetZoom()
  const announcing=s.intro>0&&s.remaining===turnTicks&&!view.walk
  if(mine&&!exploring&&s.phase==='harvest'&&!s.battle&&!announcing)row.deal(s,now)
  else row.fold()
  const comparing=mine&&s.phase==='build'&&!view.confirm&&!view.build
  if(comparing)compare(s)
  const picked=ui.querySelector<HTMLElement>('.post.picked')?.dataset.cmd?.slice(5)??''
  const report=mine&&!exploring?target.attackResult(s,now):undefined
  const front=!view.walk&&s.phase!=='finished'&&(!s.battle||looking)
  // The build step shows its spot without picking it.
  const eyed=comparing?purchase?.to??'':view.to||picked
  zoomKey(front?zoomKeys():0,eyed)
  if(front){
    // Picking a spot you can't see with the keys slides over to it.
    const pointed=!!ui.querySelector('.post.picked:hover')
    if(eyed!==lastPick&&!pointed||mine&&ui.dataset.step!==pickStep||row.hand.ant)attend()
    if(eyed!==lastPick&&!isHome()&&eyed&&!framed(eyed)&&ui.dataset.step===pickStep&&!pointed)slideTo(eyed)
    lastPick=eyed;pickStep=ui.dataset.step
    aimYard(s,now)
  }
  document.body.toggleAttribute('data-close',front&&tucked())
  const ordersOpen=mine&&!view.confirm&&!s.winner&&!s.battle&&!announcing&&!exploring
  const plan=ordersOpen&&!view.walk&&(s.phase==='march'||s.phase==='regroup')?target.targetBoard(s,picked):null
  const choices=comparing&&purchase?.to?[purchase.to]:plan?.choices??(ordersOpen?options(s):[])
  const a=s.players[+follow].ant
  let glowing=choices
  if(view.walk&&a.count&&a.from){
    if(s.phase==='march')glowing=destinations(s,a.from)
    else if(s.phase==='regroup')glowing=connected(s,a.from).filter(i=>s.posts[i].troops.length<cap)
  }
  const next=guideTrail(a,view.walk&&mine&&!exploring&&!s.battle&&!s.winner&&!view.confirm?glowing:[],now,
    s.phase==='march'&&!a.count?camps(s)[0]:'')
  const b=s.battle
  if(b?.automatic&&!looking){
    row.hideRow()
    drawYard(s,now)
    const [attacker,defender]=b.armies
    const result=s.phase==='result'?s.last:null
    const say=result?name(result.id)+(result.id===attacker.id?' took ':' kept ')+'the spot':name(attacker.id)+' is attacking '+whose(defender.id)
    const why=result?ants(result.kept)+(result.kept===1?' is':' are')+' left there':ants(attacker.troops.length)+' against '+defender.troops.length
    const arrow=orderArrow(attacker.from,b.to,camera)
    show('yard',goalLine(s,String(seats.findIndex(Boolean)))+scoreboard(s,seats)+'<div class="route">'+arrow+'</div>'+
      cue(s,false,seats,{say,why,keys:[['Hold Space','Go faster']]}))
    return
  }
  if(choosingItems(s)){
    stage='faces';row.hideRow();soften();faceoff(s.battle!.armies,now);show(s.phase,pile(s,seats))
    if(b?.game)prepare(b.game,b.to)
    document.getElementById('pileTime')!.textContent=String(Math.ceil(s.timer/60))
    return
  }
  if(b?.arena&&b.game&&!looking){
    const id=b.game
    prepare(id,b.to)
    // From above, the camera moves in on the spot, the picture fades to the mini game, and afterwards the view pulls back out
    // from there. On foot you're already there, so the camera stays put behind your ant and the picture only fades.
    const foot=view.walk?follow:'',near=foot?0:close
    // Someone is attacking a person. Say who, where and with how many before the fight comes up.
    if(s.phase==='dive'&&s.timer>diveTicks){
      const [attacker,defender]=b.armies,yours=!!seats[+defender.id]
      stage='yard';row.hideRow();drawYard(s,now,foot)
      show(foot?'walk':'yard',goalLine(s,yours?defender.id:String(seats.findIndex(Boolean)))+scoreboard(s,seats)+
        (foot?'':'<div class="route">'+orderArrow(attacker.from,b.to,camera)+'</div>')+
        cue(s,false,seats,{say:name(attacker.id)+' is attacking '+(yours&&!several(seats)?'you':name(defender.id))+' at the '+spotName(b.to),
          why:ants(attacker.troops.length)+' against '+(yours&&!several(seats)?'your ':'')+defender.troops.length+'. Win the mini game to keep the spot.',keys:[]}))
      return
    }
    const back=s.phase==='result'&&s.timer<=(b.arena.short?shortFight.back:returnTicks)
    if(back||s.phase==='dive'&&s.timer>(b.arena.short?shortFight.dive-12:diveTicks-(foot?24:approach))||s.phase!=='result'&&!ready(id)){
      row.hideRow()
      if(stage==='duel'){
        drawDuel(id,b.arena,seats,0,false,false);dissolve()
        drawYard(s,now,foot,near)
      }else drawYard(s,now,foot,back?0:near)
      stage='yard'
      show(back?'return':'dive','')
    }else{
      if(stage!=='duel'){
        if(stage==='faces')faceoff(b.armies,now)
        else drawYard(s,now,foot,near)
        dissolve();stage='duel'
      }
      const arena=(s.phase==='duel'||s.phase==='result')&&view.names.length?roomDuel.frame(b.arena,seats,now*1000,s.phase==='result'):b.arena
      const post=s.phase==='brief'||s.phase==='dive'?decides(b.game!)+' the spot. '+b.armies.flatMap(a=>seats[+a.id]?[buttons[seats[+a.id]]]:[]).join(' and ').replace(/$/,' to start now'):
        s.phase==='result'&&s.last?name(s.last.id)+(s.last.id===b.armies[0].id?' took':' kept')+' the spot, with '+ants(s.last.kept)+' left':''
      drawDuel(id,arena,seats,s.phase==='dive'?briefing(s):s.phase==='brief'?s.timer:0,s.phase==='result',true,view.names,post)
    }
    return
  }
  stage='yard'
  // Let the last move sink in on the board, then cut to the winner.
  if(s.phase!=='finished')wonAt=0
  else if(!wonAt)wonAt=now
  else if(now-wonAt>2.2){row.hideRow();ending(s,now);return}
  const walking=view.walk&&s.phase!=='finished'
  const hill=walking?'':hillInView(),near=between(30,10)
  if(front){
    if(s.phase==='harvest')pour(picked)
    row.moveRow(now)
    row.pointAt(comparing?purchase?.to??'':plan?.landed??plan?.aim??(view.to||picked),choices,!!plan?.carried)
  }else row.hideRow()
  if(drawYard(s,now,walking?follow:'',0,false,front&&(!!plan?.carried||row.busy()))&&front)row.drawRow(now,plan?.carried)
  if(s.phase==='finished'){
    show('ending','<div class="bc"><h2>'+verdict(s)+'</h2></div>')
    return
  }
  if(announcing&&!walking){
    show('turn',announcement(s,seats))
    return
  }
  const me=seats[+follow]?follow:String(seats.findIndex(Boolean))
  const top=exploring?'':goalLine(s,me)
  ui.dataset.step=[s.turn,s.phase,view.from,view.to,view.build,view.confirm,gifted,plan?s.revision:''].join('/')
  const ordersHtml=comparing?'<div class="route">'+buildPreview(s)+'</div>':mine&&!exploring&&!plan&&(walking||!held('Tab'))?orderMenu(s):''
  if(walking||exploring){
    const a=s.players[+follow].ant,at=standing(a)
    const far=(i:string)=>Math.hypot(a.x/6-spots[i].x,a.z/6-spots[i].z),kept:number[][]=[]
    const close=exploring?'':ids.filter(i=>far(i)<9).sort((i,j)=>far(i)-far(j))
      .map(i=>i===at&&s.posts[i].owner===follow?'':spotLabel(i,row.count(s,i)-(i===a.from?a.count:0),kept,comparing?10:8)).join('')
    const order=exploring?undefined:walkPrompt(s,mine,a,at,glowing)
    if(order&&report&&!view.confirm&&!view.gather){
      order.say=report
      order.why=s.phase==='march'?'Attack again, or press N to move on.':'Next, move ants between your spots once. '+guard(s,s.active)
    }
    const controls=order?cue(s,mine,seats,order):'<div class="tc keys">WASD Run F Jump Shift Dash '+footKeys().map(k=>k[0]+' '+k[1]+' ').join('')+button('map','V '+otherView()[1])+button('pause','Esc Menu')+'</div>'
    show('walk',top+controls+(exploring||storesOpen(s)||a.crumbs>=3?stock(s,follow):'')+close+(view.gather?'':wayTo(next,a))+ordersHtml+'<div class="br party">'+[at&&hills[spots[at].hill].name,a.count&&ants(a.count)+' with you',a.crumbs&&a.crumbs+(a.crumbs===1?' crumb':' crumbs')].filter(Boolean).join('\u2003')+'</div>')
    if(comparing&&purchase)highlight(s,'buy-'+purchase.build)
    return
  }
  const aim=row.hand.ant?row.hand.aim:picked,numbers:[number,number][]=[]
  const origins=plan&&!plan.carried?sources(s,s.active):[]
  // From far out the number stands beside the ant.
  const step=beside()*pixels()
  const places=ids.map(i=>{
    const {x,y,z}=spots[i],p=s.posts[i],focus=i===view.to||i===view.from
    // As you get close, the number steps back behind the ants.
    const at=project(x,y+.13-.09*near,z-1.3*near,true),shown=isHome()||onScreen(at)
    const visible=shown&&(held('Tab')||origins.includes(i)||plan?.from===i||plan?.landed===i||focus||choices.includes(i)||(mine?(s.phase==='harvest'||s.phase==='regroup')&&(p.owner===s.active||!!p.owner&&neighbors(s,i).some(n=>s.posts[n].owner===s.active)):!!p.owner))
    if(visible){const [x,y]=(at.match(/-?[\d.]+/g)??[]).map(Number);numbers.push([x+step*side(i)/innerWidth*100,y])}
    return {i,p,focus,at,visible,n:row.count(s,i)}
  })
  const above=(i:string,up:number)=>{
    const at=project(spots[i].x,spots[i].y+up,spots[i].z,true)
    return isHome()||onScreen(at)?at:''
  }
  const inEms=(at:string)=>{const [x,y]=(at.match(/-?[\d.]+/g)??[]).map(Number);return [x*innerWidth/100/em(),y*innerHeight/100/em()]}
  const notes:number[][]=[],tops=held('Tab')?[]:ids.filter(i=>spots[i].level==='crown').map(i=>({at:above(i,1.35),out:side(i)})).filter(c=>c.at)
    .map(c=>{const [x,y]=inEms(c.at);return [x-1.5*c.out,y-1.1]})
  // Words go under a spot when they touch no number, crown or other note. If they don't fit, a line in the rival's color does the job.
  const fits=(at:string,wall:boolean)=>{
    const [left,y]=inEms(at),top=y+(wall?2.2:1.5)
    if(numbers.some(n=>Math.abs(n[0]*innerWidth/100/em()-left)<3&&Math.abs(n[1]*innerHeight/100/em()-top)<1.1)||
      tops.some(n=>Math.abs(n[0]-left)<3.3&&Math.abs(n[1]-top)<1.6)||
      notes.some(n=>Math.abs(n[0]-left)<4.9&&Math.abs(n[1]-top)<1.1))return false
    notes.push([left,top]);return true
  }
  const labels=places.map(({i,p,focus,at,visible,n})=>{
    const yours=mine?p.owner===s.active&&(s.phase==='harvest'||s.phase==='regroup'):!!p.owner&&p.owner===you
    const risk=visible&&yours&&!truce(s)?danger(s,i):null
    const warning=risk&&risk.count>=n?'<small'+(fits(at,p.wall)?'':' class="bare"')+' style="--c:'+color(risk.id)+'">'+risk.count+' can attack</small>':''
    // One ant always stays, so say how many when you're sending the rest.
    const left=plan&&!plan.landed&&s.phase==='march'&&plan.from===i?n-(plan.carried?0:plan.amount):0
    const stays=left?'<small>'+left+(left===1?' stays':' stay')+'</small>':''
    const more=s.phase==='harvest'&&i===aim&&choices.includes(i)?' <i class="plus">+1</i>':''
    return `<button data-cmd="spot-${i}" aria-label="${spotName(i)} ${i}"
      class="post ${origins.includes(i)?'origin':''} ${p.owner?'':'wild'} ${focus?'chosen':choices.includes(i)?'valid':''}" style="${at};--beside:${(step*side(i)).toFixed(1)}px;--c:${color(p.owner||'4')}"
      ${choices.includes(i)?'':'disabled'}>${visible?(p.wall?'<u>▥</u>':'')+'<span>'+n+'</span>'+more+(warning||stays):''}</button>`
  }).join('')
  // Crowns are what you play for, so each one shows over its hill, in its holder's color and clear of the number.
  // With the details up it stands by the hill's name instead, clear of the table.
  const crowns=held('Tab')?'':ids.filter(i=>spots[i].level==='crown').map(i=>{
    const at=above(i,1.35),{owner}=s.posts[i]
    return at&&'<i class="crown" style="'+at+';--out:'+side(i)+';--c:'+(owner?color(owner):'#fff')+'">♛</i>'
  }).join('')
  const ring=(i:string,cls='',tint='')=>{
    const at=above(i,.05)
    return at&&'<i class="target '+cls+'" style="'+at+';--ring:'+((cls?4.4:3)*pixels()).toFixed(0)+'px'+tint+'"></i>'
  }
  const rings=plan&&!plan.carried&&s.phase==='march'?choices.filter(i=>i!==plan.aim).map(i=>ring(i)).join(''):''
  const last=mine?null:raid(s),struck=last?ring(last.to,'struck',';--c:'+color(last.id)):''
  // Your own ant walks the yard too, so say which one it is.
  const percent=(at:string)=>(at.match(/-?[\d.]+/g)??[]).map(Number)
  const named=(h:typeof hills[string])=>project(h.x,.3,h.z+(h.z<0?7.7:innerHeight>500?4.85:3.6))
  // The number of ants to move hangs under the spot you aim at. In Build, hills are named and the spot shows what you'd get. Each is a center, half a width, a top and a bottom.
  const taken=[...(plan?.preview&&spots[plan.aim]?[[...percent(project(spots[plan.aim].x,spots[plan.aim].y+.13,spots[plan.aim].z)),11.5,1.5,8.2]]:[]),
    ...(comparing&&purchase&&spots[purchase.to]?[[...percent(project(spots[purchase.to].x,spots[purchase.to].y+.13,spots[purchase.to].z)),2,-1.5,2.5]]:[]),
    ...(held('Tab')||s.phase==='build'&&mine?Object.values(hills).map(h=>[...percent(named(h)),8.5,-1,1.6]):[])]
  const own=s.players.filter(p=>seats[+p.id]&&stands[p.id]).map(({id})=>{
    const at=project(stands[id].x,0,stands[id].z),[x,y]=(at.match(/-?[\d.]+/g)??[]).map(Number),word=several(seats)?name(id):'Your ant'
    // Under the ant, over it if a number is in the way, or nowhere if both sides have one.
    const hits=(down:number)=>numbers.some(n=>Math.abs(n[0]-x)*innerWidth<(word.length*24+60)*em()&&Math.abs((n[1]-y)*innerHeight-down*100*em())<150*em())||
      taken.some(([a,b,wide,top,bottom])=>{
        const across=Math.abs(a-x)*innerWidth/100/em(),below=(y-b)*innerHeight/100/em()+down
        return across<wide+word.length*.24&&below>top-.8&&below<bottom+.8
      })
    return hits(2)&&hits(-2)?'':'<b class="you'+(hits(2)?' over':'')+'" style="'+at+'">'+word+'</b>'
  }).join('')
  const beyond=isHome()?'':edges(choices).map(e=>{
    // Not on top of a number.
    while(numbers.some(([x,y])=>Math.abs(x-e.left)<2.6&&Math.abs(y-e.top)<5))e.left-=1
    return `<button class="edge" data-cmd="see-${e.id}" aria-label="${spotName(e.id)}" style="left:${e.left.toFixed(1)}%;top:${e.top.toFixed(1)}%;--turn:${e.turn.toFixed(2)}rad">➤</button>`}).join('')
  const areas=hill?`<div class="hill hill-name">${button('prevHill','←')} ${production(hill)} ${button('nextHill','→')}</div>`:
    Object.entries(hills).map(([id,h])=>`<span class="area hill" data-hill="${id}" style="${named(h)}">${held('Tab')?crowned(s,id):''}${held('Tab')||s.phase==='build'&&mine?production(id):''}</span>`).join('')
  const pointed=ui.querySelector<HTMLElement>('.post:hover')?.dataset.cmd?.slice(5)??'',region=ui.querySelector<HTMLElement>('.area:hover')?.dataset.hill
  // A legal drop target still has details. Keep resource choices and confirmations visible.
  const details=mine&&s.phase==='harvest'?!row.gifts().length:!choices.includes(pointed)
  const about=row.hand.ant||comparing||view.confirm?'':pointed&&details?describe(s,pointed):region?describeHill(region):''
  const trade=storesOpen(s)||s.players[+follow].ant.crumbs>=3?stock(s,follow):''
  const arrow=plan?.arrow??(s.phase==='harvest'?'':orderArrow(view.from,view.to||(choices.includes(picked)?picked:''),camera))
  if(looking&&b?.game){
    const help='<div class="bc cue"><h2>'+games[b.game].name+' at '+spotName(b.to)+'</h2><p>'+
      (about||'Drag to look around, scroll to zoom')+'</p>'+keyHints([['Arrows','Next hill'],['Hold Tab','Details']],button('spectate','<b>V</b> Watch the fight'))+'</div>'
    show('yard',top+areas+own+crowns+labels+scoreboard(s,seats)+help)
    return
  }
  const words=plan?targetPrompt(s,plan):prompt(s,mine)
  show('yard',top+trade+areas+'<div class="route">'+arrow+'</div>'+rings+struck+own+crowns+labels+beyond+scoreboard(s,seats)+ordersHtml+(plan?.preview??'')+cue(s,mine,seats,words,plan?'':about))
  if(mine)highlight(s,comparing&&purchase?'buy-'+purchase.build:plan?.hint?'spot-'+plan.hint:undefined)
  // The number jumps a little as each ant lands on it.
  for(const i of row.landings.splice(0))ui.querySelector('[data-cmd=spot-'+i+'] span')?.animate([{scale:1.7},{scale:1}],{duration:260,easing:'ease-out'})
}
export function mapCommand(s:World,cmd:string,send:(id:string,a:Action)=>void){
  // Two quick presses can beat the screen. Don't let the second one end a step you haven't seen.
  if(s.turn!==view.round||s.phase!==view.phase)return
  const [key,i,j]=cmd.split('-'),id=s.active
  if(key==='nextHill'||key==='prevHill'){changeHill(key==='nextHill'?1:-1);return}
  if(key==='see'){slideTo(i);return}
  if(key==='zoom'){flyIn(s);return}
  if(key==='keep'){view.confirm='';return}
  if(key==='cancel'&&view.gather){countAnts(s,0,send);return}
  if(key==='cancel'&&recount(s,send))return
  if(key==='use'){useSpot(s,send);return}
  if(key==='all'){pouring=true;repeat=0;return}
  if(key==='undo'){row.takeBack();return}
  if(key==='gift'){row.choose(+i,+j);gifted++;return}
  if(key==='confirm'&&view.confirm==='autoPlace'){
    // The same advice as the ring on the board, for each ant that's left.
    while(row.left()){
      const a=suggestion(row.future())
      if(a.type!=='place'||!row.drop(a.to))break
    }
    row.send(id,send);reset();return
  }
  if(key==='confirm'&&view.confirm){
    send(id,{type:view.confirm as 'autoPlace'|'next'|'pass'});reset();return
  }
  if(key==='next'||key==='pass'){
    if(s.phase==='harvest'){
      if(row.left())view.confirm='autoPlace'
      else row.send(id,send)
    }else if((s.phase==='march'||key==='pass'&&s.phase==='build')&&canFight(s))view.confirm=key
    else send(id,{type:key})
    return
  }
  if(key==='trade'){send(i,{type:'trade',kind:+j});return}
  if(key==='item'){
    const army=s.battle?.armies.find(a=>a.id===i)
    send(i,{type:'item',index:army?.item===+j?-1:+j});return
  }
  if(s.phase==='build'&&(key==='buy'||key==='spot')){
    const order=key==='buy'&&purchase?.build!==i?shelf.offers.find(o=>o.id===i)?.orders[0]:purchase
    if(order&&(key!=='spot'||order.to===i))send(id,order)
    return
  }
  if(key==='spot'&&s.phase==='harvest'){row.drop(i);repeat=performance.now()+420;return}
  if(key==='spot'&&!view.walk){target.sendTo(s,i,send);return}
  if(key==='spot'){
    if(view.from){
      view.to=i;view.n=maxSend(s)
      const a=suggestion(s)
      if((a.type==='march'||a.type==='regroup')&&a.from===view.from&&a.to===i)view.n=a.count
    }
    else view.from=i
  }else if(key==='less')view.n--
  else if(key==='more')view.n++
  else if(key==='cancel')reset()
  else if(key==='go'){
    send(id,{type:s.phase==='march'?'march':'regroup',from:view.from,to:view.to,count:view.n});reset()
  }else if(key==='stay')send(i,{type:'stay'})
  else if(key==='join')send(i,{type:'join',from:j,to:s.battle!.to,count:available(s,j)})
}
