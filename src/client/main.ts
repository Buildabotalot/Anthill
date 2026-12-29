// Connect menu, local play and room snapshots to the animation and input loops.
import { pickAnt, picking, drawPicker, pickerKey, pickerCommand } from './picker.ts'
import { ground } from '../sim/walk.ts'
import { defaults, species } from '../sim/species.ts'
import { release } from '../sim/physics.ts'
import { enterRoom, invite, inRoom, networkFrame, roomCommand, roomStep, localFocus, sendOrder } from './online.ts'
import './style.css'
import { categoryControls, labels, selectedCategories, toggleCategory } from './categories.ts'
import { enabledGames, games, type GameId } from '../sim/games.ts'
import { around, fullRounds, quickRounds, spots } from '../sim/board.ts'
import { apply, goal, newWorld, turnTicks, type Action, type World } from '../sim/world.ts'
import { update } from '../sim/bots.ts'
import { stepDuel, type Arena } from '../sim/mini.ts'
import { drawDuel, show, ui, warmMenus } from './arena.ts'
import { blend, remember } from './blend.ts'
import { resetView } from './follow.ts'
import { listen } from './grip.ts'
import { attend, flyHome, flyToHill, flyToSpot, resetZoom, zoomAt } from './zoom.ts'
import { beginDuel, held, deviceName, devices, inputs, look, onNavigate, setLook, stepChoice, takeMouse, walking, walkingDevice, walkInputs } from './input.ts'
import { color, colony, lineup, setLineup } from './art.ts'
import { buildKey, button, applyWalkingButton, useSpot, recount, gatherFirst, countAnts, changeView, flyIn, tapGround, mapCommand, skipEmpty, renderMap, reset, view, watchClock } from './map.ts'
import { picture } from './sharp.ts'
import { lobby } from './stage.ts'
import { project, drawYard } from './yard.ts'
import * as target from './targeting.ts'
import * as row from './row.ts'
import { spectator, visit } from './spectate.ts'
import { listener } from './cues.ts'
import { hear, pickSound, setVolume, stepSound, volume } from './sound.ts'

const seats=[1,0,0,0]
const choices=defaults.slice()
let count=4, rounds=fullRounds,easy=firstVisit(),firstLobby=true
function firstVisit(){
  try{return !localStorage.getItem('yardTour')}catch{return true}
}
// The mini games you've met before, so their long briefing doesn't come back in every match.
// Only when you play alone, because a second person here may be new.
function metBefore(s:World){
  const [id,other]=connectedSeats()
  if(other)return
  try{s.met=(localStorage.getItem('met')??'').split(' ').filter(Boolean).map(game=>id+game)}catch{}
}
function rememberMet(s:World){
  if(connectedSeats().length===1)try{localStorage.setItem('met',s.met!.map(key=>key.slice(1)).join(' '))}catch{}
}
let world:World|null=null
let practice:{id:GameId;s:Arena;intro:number;ending:number}|null=null
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const preview=newWorld(16,4,fullRounds,0)
function explore(){
  world=preview
  view.walk=true
  const a=preview.players[0].ant
  const x=-36,z=-21
  Object.assign(a,{x,z,y:ground(x,z),vx:0,vz:0,vy:0,walk:0,facing:2.35,count:3,
    trail:[[x-2,z+1],[x-4,z+1.2],[x-6,z+.8],[x-8,z]]})
  resetView()
}
const connectedSeats=()=>seats.slice(0,count).flatMap((d,i)=>d?[String(i)]:[])
let title=true,listing=false,paused=false,help=''
const opening=newWorld(16,4,fullRounds,0)
Object.assign(opening.players[0].ant,{x:-36,z:-21,y:0,facing:2.35,walk:.9})
function menu(){
  setLineup(choices)
  if(title){
    drawYard(opening,.4,'0',0,true)
    show('menu',`<h1 class="tl">Ant Hill</h1><nav class="bl menu">
      ${button('host','Play with friends')}${button('join','Join a room')}${button('local','Play on this screen')}
      ${button('walk','Walk the yard')}<a href="/ants.html">Meet the ants</a></nav>`)
    return
  }
  if(listing){
    lobby(count)
    const list=Object.values(games)
    show('practice',`<div class="tl"><h2>Practice a mini game</h2>${button('local','Back')}</div>
      <div class="bl big practice">${[...new Set(list.map(g=>g.category))].map(c=>`<div><span class="label">${labels[c]}</span>
        ${list.filter(g=>g.category===c).map(g=>`<button data-game="${g.id}">${g.name}</button>`).join('')}</div>`).join('')}</div>`)
    return
  }
  lobby(count)
  show('setup',`<div class="tl"><h2>On this screen</h2>${button('home','Back')}</div>
    <div class="tr big">${button('count',count+' colonies')}</div>
    ${seats.slice(0,count).map((d,i)=>`<div class="at" style="${project((i-(count-1)/2)*2.6,-.92,.4)}">
      <button class="big" data-cmd="ant-${i}" style="--c:${color(String(i))}"><u></u>${colony[i]}</button><br>${button('seat-'+i,deviceName(d,seats.slice(0,count)))}</div>`).join('')}
    <div class="bl big settings">
      <div class="row">${categoryControls()}</div>
      <div class="row"><span class="label">Length</span>${[quickRounds,fullRounds].map(n=>button('rounds-'+n,(n===quickRounds?'Quick':'Full')+' '+n+' rounds',rounds===n?'on':'dim')).join('')}</div>
      <div class="row"><span class="label">Bots</span>${['Smart','Easy'].map(n=>button('bots-'+n,n,easy===(n==='Easy')?'on':'dim')).join('')}</div>
      ${button('practice','Practice a mini game')}</div>
    <h2 class="br">${button('start','Start','primary')}</h2>`)
}
function send(id:string,a:Action){
  if(inRoom())return sendOrder(id,a)
  if(world&&seats[+id])apply(world,id,a)
}
// A new player can step through the three views without spending turn time locally.
let lesson=-1,lessonAt=0,shownLesson=-1
function startLesson(){
  if(!firstVisit())return
  lesson=0;lessonAt=performance.now()
}
function advanceLesson(){
  lessonAt=performance.now()
  if(++lesson===3){
    lesson=-1
    try{localStorage.setItem('yardTour','seen')}catch{}
  }
}
function tour(s:World,time:number){
  const id=connectedSeats()[0]??s.active
  const home=s.players[+id].home
  const lines=['Hold '+goal(s)+' crowns to win',
    'This hill is yours. It makes new ants every turn',
    'Each turn, place ants, attack, then move']
  if(shownLesson!==lesson){
    shownLesson=lesson
    if(lesson===0)flyToSpot(around[home].find(i=>spots[i].level==='crown')!,8,true)
    else if(lesson===1)flyToHill(home)
    else flyHome()
  }
  drawYard(s,time/1000)
  const {name,power}=species[s.players[+id].species]
  const more=lesson===0?'Every hill has one at the very top. Still have them when your next turn starts, and you win.':
    lesson===1?name+'s have their own power: '+power[0].toLowerCase()+power.slice(1)+'.':
    'Every attack is a mini game. Bring more ants for a bigger head start.'
  show('tour','<div class="bc"><h2>'+lines[lesson]+'</h2><p class="big">'+more+'</p>'+button('continue','Enter Continue','primary big')+'</div>')
  // Everyone else in a room is waiting on this.
  if(inRoom()&&time-lessonAt>=3000)advanceLesson()
}
function hostRoom(){
  enterRoom(seats,count,rounds,easy,(s,devices)=>{
    if(!world&&s.turn===1&&!s.battle)startLesson()
    if(world&&s.turn<world.turn)clearBoard() // The host started a rematch.
    world=s;count=s.players.length;watchClock(s)
    for(let i=0;i<4;i++)seats[i]=devices[i]??0
  })
}
// Forget what was picked on the last board.
function clearBoard(){view.walk=false;view.round=0;target.resetTargets();row.fold();reset()}
function home(){
  paused=false;help=''
  if(inRoom()){location.assign('/');return}
  if(practice)release(practice.s)
  if(world?.battle?.arena)release(world.battle.arena)
  // After practice, pick another game.
  listing=!!practice;title=!practice
  world=null;practice=null;clearBoard();menu()
}
function toggle(){
  view.dropped=false
  if(world)changeView(world,view.walk?3:1)
  if(world?.phase==='march')view.lead=view.walk
}
ui.onclick=e=>{
  const el=(e.target as HTMLElement).closest<HTMLElement>('button,[data-cmd]')
  if(!el)return
  const id=el.dataset.game as GameId,cmd=el.dataset.cmd??''
  if(picking()){pickerCommand(cmd);return}
  if(cmd==='spectate'&&world&&spectator(world,seats)){visit.toggle();return}
  if(cmd==='continue'){advanceLesson();return}
  if(!cmd.startsWith('spot-'))pickSound()
  if(cmd.startsWith('ant-')){
    const i=Number(cmd.slice(4))
    const locked=Object.fromEntries(choices.slice(0,count).flatMap((key,j)=>j===i||!seats[j]?[]:[[key,devices[seats[j]]]]))
    pickAnt(choices[i],locked,key=>{
      if(key){
        const old=choices.indexOf(key)
        if(old>=0)choices[old]=choices[i]
        choices[i]=key
      }
      menu()
    })
    return
  }
  if(cmd==='pause'){paused=true;return}
  if(cmd==='resume'){paused=false;help='';return}
  if(cmd==='controls'||cmd==='rules'){help=cmd;return}
  if(cmd==='exit'&&(inRoom()||world&&world!==preview)){help='leave';return}
  if(cmd==='look'){setLook(look.speed%9+1);return}
  if(cmd==='effects'||cmd==='music'){setVolume(cmd,(volume[cmd]+1)%10);return}
  if(cmd==='local'){
    if(firstLobby){
      firstLobby=false
      if(firstVisit())count=2
    }
    title=listing=false;menu();return
  }
  if(cmd==='practice'){listing=true;menu();return}
  if(cmd==='count'){count=count===4?2:count+1;menu();return}
  if(cmd.startsWith('seat-')){
    const i=+cmd.slice(-1)
    do seats[i]=(seats[i]+1)%devices.length
    while(seats[i]&&seats.indexOf(seats[i])!==seats.lastIndexOf(seats[i]))
    menu();return
  }
  if(cmd==='host'){hostRoom();return}
  if(cmd.startsWith('category-')){toggleCategory(el,cmd);return}
  // Queue the host's selection before the start message on the same socket.
  if(cmd==='launch')sendOrder('0',{type:'categories',categories:selectedCategories()})
  if(roomCommand(cmd))return
  if(id){
    const s=games[id].init(seats.slice(0,count).map((_,i)=>({id:String(i),lives:5,speed:1,power:1,shield:0})),seed())
    practice={id,s,intro:180,ending:120}
  }else if(cmd==='start'||cmd==='again'){
    clearBoard()
    startLesson()
    world=newWorld(seed(),count,rounds,undefined,lineup,lesson===0?connectedSeats()[0]:undefined,easy)
    world.duels=enabledGames(selectedCategories())
    metBefore(world)
    resetZoom()
    resetView()
  }
  else if(cmd==='walk')explore()
  else if(cmd==='map')toggle()
  else if(cmd==='home'||cmd==='exit')home()
  else if(cmd.startsWith('bots-')){easy=cmd==='bots-Easy';menu()}
  else if(cmd.startsWith('rounds-')){rounds=+cmd.split('-')[1];menu()}
  else if(world)mapCommand(world,cmd,send)
}
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(!world||paused||lesson>=0)return
  if(e.code==='Tab')e.preventDefault()
  if(e.code==='KeyM')changeView(world,view.walk?3:1)
  if(/^Digit[123]$/.test(e.code))changeView(world,+e.code.slice(-1))
  if(e.code==='Digit3')flyHome()
  if(e.code==='KeyZ')flyIn(world)
  if(view.walk&&world!==preview&&seats[+world.active]&&e.code==='Space')useSpot(world,send)
})
// Drag ants with a mouse, a finger or a pen. The row works out what's under the pointer.
const dragging=()=>!!world&&!view.walk&&!paused&&lesson<0
const targeting=()=>!!world&&world!==preview&&dragging()&&!view.confirm&&!world.intro&&!!seats[+world.active]&&(world.phase==='march'||world.phase==='regroup')
const carrying=()=>!!row.hand.ant||target.pulling()
let skipClick=false
function pointer(e:PointerEvent){
  row.hover(e.clientX,e.clientY)
  document.body.dataset.hand=carrying()?'full':dragging()&&row.reachable(e.clientX,e.clientY)?'over':''
  // Capture on the persistent HUD, since a post may disappear during the drag.
  // Wait until the gesture starts so ordinary clicks still reach their buttons.
  if(e.buttons&1&&carrying()&&!ui.hasPointerCapture(e.pointerId))ui.setPointerCapture(e.pointerId)
}
addEventListener('pointerdown',e=>{
  if(e.button||!e.isPrimary)return
  skipClick=false
  if(!dragging()||view.confirm)return
  if((e.target as HTMLElement).closest('.keys')){row.cancel();return}
  if(targeting()&&target.lift(world!,e.clientX,e.clientY))return
  if(row.press(e.clientX,e.clientY)){skipClick=true;e.preventDefault()}
  pointer(e)
})
addEventListener('pointermove',e=>{
  if(!e.isPrimary||!dragging())return
  target.pull(e.clientX,e.clientY)
  row.drag(e.clientX,e.clientY)
  pointer(e)
})
addEventListener('pointerup',e=>{
  if(!e.isPrimary||e.button)return
  if(targeting())skipClick=target.drop(world!,e.clientX,e.clientY,send)
  else target.cancelDrag()
  if(row.release(e.clientX,e.clientY))skipClick=true
  pointer(e)
})
for(const type of ['pointercancel','blur'])addEventListener(type,()=>{target.cancelDrag();row.cancel();document.body.dataset.hand=''})
// The click after a release must never spend another ant. Keyboard/controller clicks have detail zero.
addEventListener('click',e=>{if(skipClick&&e.detail){skipClick=false;e.stopPropagation();e.preventDefault()}},true)
// From above, scroll or pinch to zoom, and drag empty ground to slide.
listen(()=>!world||view.walk||paused||practice||lesson>=0||world.battle&&!world.battle.automatic&&!visit.open||world.winner||picking()?null:{
  zoom:zoomAt,
  slide:e=>!(e.target as HTMLElement).closest('button:not(.post),a,input,.keys')&&!row.holding()&&!target.lifted(),
  tap:({x,z})=>tapGround(x,z)
})
addEventListener('resize',()=>{if(!world&&!practice&&!inRoom())menu()})
function back(){
  if(help){
    // Go back to the line that opened this page.
    const from=help==='leave'?'exit':help
    help='';pauseScreen()
    document.querySelector<HTMLElement>('[data-cmd='+from+']')?.focus({preventScroll:true})
    return
  }
  if(paused){paused=false;return}
  if(!world&&!practice){
    if(listing){listing=false;menu()}
    else if(!title||inRoom())home()
    return
  }
  if(target.cancelDrag()||row.cancel())return
  if(view.confirm){view.confirm='';return}
  if(world&&seats[+world.active]&&row.takeBack())return
  if(view.gather&&world){countAnts(world,0,send);return}
  if(world&&seats[+world.active]&&recount(world,send))return
  if(view.to){view.to='';return}
  if(view.from&&view.from!=='exile'){view.from='';return}
  if(view.build){reset();return}
  paused=true
}
// Kept short enough for one look. The full rulebook is in the repo.
const pages:Record<string,()=>[string,string]>={
  rules:()=>['How to play',`<p class="big">Hold ${goal(world??opening)} crowns when your turn starts and you win<br>Or have the most points after the last round</p>
    <p class="big">Each turn, place your new ants, attack, then move ants once<br>From round 3 you can also build with what your hills make</p>
    <p class="big">Every attack is a mini game, and more ants give you a bigger head start<br>Win and the spot is yours. Lose and some of your ants run home</p>`],
  controls:()=>['Controls','<p class="big">Drag your ants, or use the arrows and Enter<br>Esc to go back N to end a step V to change view<br>Hold Tab for details<br>Scroll, pinch or + and − to zoom, drag to slide, Z to fly in and out</p><p class="big">On foot<br>WASD or arrows to walk F to jump Shift to dash<br>Mouse or Q and E to look around Y to look from above<br>Enter to use the spot you’re on</p>'],
  leave:()=>['Leave this match?','<p class="big">'+(inRoom()?'A bot plays for you until you come back with the room link.':'You can’t pick it up again later.')+'</p>']
}
function pauseScreen(){
  const [title,text]=pages[help]?.()??[inRoom()?'Game in progress':'Paused','']
  show('pause',`<section class="center pause stack"><h2>${title}</h2>${text}
    <nav class="menu">${button('resume',help==='leave'?'Keep playing':'Resume')}${help==='leave'?button('home','Leave'):help?'':button('rules','How to play')+button('controls','Controls')+button('look','‹ Mouse speed '+look.speed+' ›')+
      button('effects','‹ Sound '+(volume.effects||'off')+' ›')+button('music','‹ Music '+(volume.music||'off')+' ›')+button('exit','Quit')}</nav></section>`)
  const speed=document.querySelector<HTMLElement>('[data-cmd=look]')
  if(speed)stepChoice(speed,step=>setLook(look.speed+step))
  for(const key of ['effects','music'] as const){
    const level=document.querySelector<HTMLElement>('[data-cmd='+key+']')
    if(level)stepChoice(level,step=>setVolume(key,volume[key]+step))
  }
}
let lastPlace=-Infinity
const nav=onNavigate(()=>paused||!practice&&world!==preview&&(!world?.battle?.arena||!!world&&spectator(world,seats)),(dir,cmd,at)=>{
  attend()
  if(/^(left|right|up|down)$/.test(dir))stepSound()
  if(picking())return pickerKey(dir)
  if(lesson>=0){if(dir==='enter'||dir==='next')advanceLesson();return true}
  if(dir==='pause'){
    if(world||practice){paused=!paused;help=''}
    return true
  }
  if(!paused&&world&&spectator(world,seats)){
    if(dir==='view'){visit.toggle();return true}
    if(visit.open&&(dir==='left'||dir==='right')){
      mapCommand(world,dir==='left'?'prevHill':'nextHill',send)
      return true
    }
  }
  if(dir==='back'){back();return true}
  if(paused||practice||world?.battle?.arena)return false
  if(carrying()&&dir!=='view')return true
  if(dir==='enter'&&world&&!seats[+world.active]&&!world.battle&&!world.winner)return true
  // When Next replaces the last spot, a burst of placement taps may still
  // be queued. Let the player see the new choice before accepting it.
  if(dir==='enter'&&!view.walk&&world?.phase==='harvest'){
    if(cmd.startsWith('spot-'))lastPlace=performance.now()
    if(cmd==='next'&&at-lastPlace<200)return true
  }
  if(dir==='next'&&world&&world!==preview&&!world.battle&&seats[+world.active]){
    mapCommand(world,view.confirm?'confirm':world.phase==='regroup'?'pass':'next',send)
    return true
  }
  if(dir==='enter'&&world&&world!==preview&&view.walk&&!world.battle&&!world.winner&&!view.confirm&&!view.to&&(world.phase!=='build'||!!view.build)){
    useSpot(world,send)
    return true
  }
  if(world&&world!==preview&&view.walk&&!world.battle&&dir==='action'){
    if(seats[+world.active]){
      if(world.phase==='build'&&!view.build||view.confirm||cmd.startsWith('kind-')){
        ui.querySelector<HTMLButtonElement>('button.picked')?.click()
      }else useSpot(world,send)
    }
    return true
  }
  if(dir==='view'){toggle();return true}
  if((dir==='left'||dir==='right')&&view.gather&&world){countAnts(world,dir==='left'?-1:1,send);return true}
  if(world?.phase==='build'&&seats[+world.active]&&!view.confirm&&!paused&&buildKey(dir))return true
  if(targeting()&&target.aimKey(dir,cmd))return true
  if((dir==='left'||dir==='right')&&view.to){
    ui.querySelector<HTMLButtonElement>('[data-cmd='+(dir==='left'?'less':'more')+']')?.click()
    return true
  }
  if((dir==='left'||dir==='right')&&['count','capacity','length'].includes(cmd)){
    if(dir==='left'&&cmd==='count'){count=count===2?4:count-1;menu()}
    else ui.querySelector<HTMLButtonElement>('[data-cmd='+cmd+']')?.click()
    return true
  }
  return false
})
const cues=listener()
function soundFrame(){
  const s=world===preview?null:world,arena=s?.battle?.arena??practice?.s??null
  const over=practice?games[practice.id].over(practice.s):s?.phase==='result'
  hear(cues({world:s,arena,countdown:practice?practice.intro:s?.phase==='brief'?s.timer:0,left:row.left(),
    winner:!over?'':practice?games[practice.id].result(practice.s).ranking[0]:s!.last?.id??'',mine:id=>!!seats[+id]}),arena?'duel':'yard')
}
const mouse=takeMouse(()=>{paused=true})
let last=performance.now(),bank=0
function frame(time:number){
  bank+=Math.min(.25,(time-last)/1000)*60;last=time
  walking.on=view.walk&&!paused&&!practice&&!!world&&!world.battle&&!world.winner
  walking.choosing=!!world&&world!==preview&&!!seats[+world.active]&&(world.phase==='build'&&!view.build||!!view.confirm||!!view.to||!!view.gather)
  nav(time)
  mouse()
  if(inRoom())networkFrame(time,paused)
  while(bank>=1){
    bank--
    // Room duels smooth themselves.
    if(inRoom()){
      if(world)remember({...world,battle:null})
      roomStep();continue
    }
    remember(world,practice?.s)
    if(paused||lesson>=0)continue
    if(practice){
      const game=games[practice.id]
      if(practice.intro){
        if(!--practice.intro)beginDuel(seats)
      }
      else if(!game.over(practice.s))stepDuel(game,practice.s,inputs(seats))
      else if(!--practice.ending)home()
    }else if(world===preview){
      update(world,['0'],walkInputs([walkingDevice()],'0',!view.walk));world.remaining=turnTicks
    }else if(world){
      const values=world.battle?.arena?inputs(seats):view.walk?walkInputs(seats,world.active,!view.walk):{}
      if(view.walk)applyWalkingButton(world,values)
      const briefing=world.phase==='brief'
      const humans=connectedSeats()
      update(world,humans,values)
      for(let i=0;i<6&&!view.walk&&held('Space')&&!seats[+world.active]&&(!world.battle||world.battle.automatic)&&!world.winner;i++)
        update(world,humans)
      if(briefing&&world.phase==='duel'){rememberMet(world);beginDuel(seats)}
    }
  }
  // Keep input, networking and the fixed simulation above at their normal cadence.
  if(!picture.due(time/1000)){requestAnimationFrame(frame);return}
  if(lesson>=0&&world&&!world.battle&&!world.winner){tour(world,time);requestAnimationFrame(frame);return}
  lesson=-1
  if(!paused&&world&&world!==preview&&seats[+world.active]){
    if(world.turn!==view.round)changeView(world,3)
    skipEmpty(world,send)
    gatherFirst(world,send)
  }
  if(document.body.dataset.hand==='full'&&!carrying())document.body.dataset.hand=''
  const settle=blend(bank,world,practice?.s)
  if(picking())drawPicker(time/1000)
  else if(paused)pauseScreen()
  else if(practice)drawDuel(practice.id,practice.s,seats,practice.intro,games[practice.id].over(practice.s))
  else if(world)renderMap(world,seats,time/1000,inRoom()?localFocus():world.active,world===preview)
  settle()
  soundFrame()
  requestAnimationFrame(frame)
}
if(invite)hostRoom()
else if(new URL(location.href).searchParams.has('walk'))explore()
else {menu();warmMenus()}
requestAnimationFrame(frame)
