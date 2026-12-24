import { enterRoom, invite, inRoom, networkFrame, roomCommand, localFocus, sendOrder } from './online.ts'
import './style.css'
import { games, type GameId } from '../sim/games.ts'
import { fullRounds, quickRounds } from '../sim/board.ts'
import { apply, newWorld, type Action, type World } from '../sim/world.ts'
import { update } from '../sim/bots.ts'
import { stepDuel, type Arena } from '../sim/mini.ts'
import { drawDuel, show, ui } from './arena.ts'
import { devices, inputs, onNavigate, resetYaw, rotate, walkInputs } from './input.ts'
import { badge, color, colony } from './art.ts'
import { button, mapCommand, renderMap, reset, view } from './map.ts'
import { drawYard } from './yard.ts'

const seats=[1,0,0,0]
let count=4, rounds=fullRounds
let world:World|null=null
let practice:{id:GameId;s:Arena;intro:number;ending:number}|null=null
const seed=()=>crypto.getRandomValues(new Uint32Array(1))[0]
const preview=newWorld(16)
preview.players[0].ant.count=3
const connectedSeats=()=>seats.slice(0,count).flatMap((d,i)=>d?[String(i)]:[])
function menu(){
  drawYard(preview,0,'0',-1.1,0,true)
  show('menu',`<div class="brand"><small>Backyard conquest</small><h1>Ant Hill</h1></div>
  <section class="card lobby stack">
    <div class="row"><h2>Colonies</h2><select aria-label="Colonies" id="count">${[2,3,4].map(i=>`<option value="${i}" ${i===count?'selected':''}>${i} colonies</option>`).join('')}</select></div>
    <div class="seatgrid">${seats.slice(0,count).map((d,i)=>`<label style="--c:${color(String(i))}"><span>${badge(String(i))} ${colony[i]}</span>
    <select aria-label="${colony[i]}" data-seat="${i}">${devices.map((name,j)=>`<option value="${j}" ${j===d?'selected':''}>${name}</option>`).join('')}</select></label>`).join('')}</div>
    <div class="row">${[quickRounds,fullRounds].map(n=>button('rounds-'+n,(n===quickRounds?'Quick':'Full')+' · '+n+' rounds',rounds===n?'selected':'')).join('')}</div>
    <div class="row">${button('start','Start the war','primary')}${button('host','Play online')}</div>
    <div class="row">${button('walk','Walk the yard')}<a href="/ants.html">Ant field guide ↗</a></div>
    <small>Duel practice</small>
    <div class="row">${Object.values(games).map(g=>`<button data-game="${g.id}">${g.name}</button>`).join('')}</div></section>`)
}
ui.onchange=e=>{
  const el=e.target as HTMLSelectElement
  if(inRoom())return
  if(el.id==='count')count=+el.value
  else {
    const d=+el.value, i=Number(el.dataset.seat), j=seats.indexOf(d)
    if(d&&j!==-1)seats[j]=seats[i]
    seats[i]=d
  }
  menu()
}
function send(id:string,a:Action){
  if(inRoom())return sendOrder(id,a)
  if(world&&seats[+id])apply(world,id,a)
}
function hostRoom(){
  enterRoom(seats,count,rounds,(s,devices)=>{
    world=s;count=s.players.length
    for(let i=0;i<4;i++)seats[i]=devices[i]??0
  })
}
function home(){
  if(inRoom()){location.assign('/');return}
  world=null;practice=null;view.walk=false;view.round=0;reset();menu()
}
function toggle(){
  if(world&&!world.battle)view.walk=!view.walk
}
ui.onclick=e=>{
  const el=(e.target as HTMLElement).closest('button')
  if(!el)return
  const id=el.dataset.game as GameId,cmd=el.dataset.cmd??''
  if(cmd==='host'){hostRoom();return}
  if(roomCommand(cmd))return
  if(id){
    const s=games[id].init(seats.slice(0,count).map((_,i)=>({id:String(i),lives:5,speed:1,power:1,shield:0})),seed())
    practice={id,s,intro:180,ending:120}
  }else if(cmd==='start'){world=newWorld(seed(),count,rounds);resetYaw(0)}
  else if(cmd==='walk'){world=preview;view.walk=true;resetYaw(-1.1)}
  else if(cmd==='map')toggle()
  else if(cmd==='home'||cmd==='exit')home()
  else if(cmd.startsWith('rounds-')){rounds=+cmd.split('-')[1];menu()}
  else if(world)mapCommand(world,cmd,send)
}
addEventListener('keydown',e=>{
  if(e.repeat)return
  if(e.code==='KeyM')toggle()
  if(e.code==='Escape'){
    if(practice||world===preview)home()
    else if(view.walk)view.walk=false
    else reset()
  }
})
addEventListener('pointermove',e=>{if(view.walk&&e.buttons)rotate(-e.movementX*.006)})
addEventListener('resize',()=>{if(!world&&!practice&&!inRoom())menu()})
const nav=onNavigate(()=>!practice&&!view.walk&&!world?.battle?.arena)
let last=performance.now(),bank=0
function frame(time:number){
  bank+=Math.min(.25,(time-last)/1000)*60;last=time
  nav(time)
  while(bank>=1){
    bank--
    if(practice){
      const game=games[practice.id]
      if(practice.intro)practice.intro--
      else if(!game.over(practice.s))stepDuel(game,practice.s,inputs(seats))
      else if(!--practice.ending)home()
    }else if(inRoom()){continue}
    else if(world===preview){
      update(world,['0'],walkInputs([1],'0'));world.remaining=4500
    }else if(world){
      const values=world.phase==='duel'?inputs(seats):view.walk?walkInputs(seats,world.active):{}
      update(world,connectedSeats(),values)
    }
  }
  if(inRoom())networkFrame(time)
  if(practice)drawDuel(practice.id,practice.s,seats,practice.intro,games[practice.id].over(practice.s))
  else if(world)renderMap(world,seats,time/1000,inRoom()?localFocus():world.active)
  requestAnimationFrame(frame)
}
if(invite)hostRoom()
else menu()
requestAnimationFrame(frame)
