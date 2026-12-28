// Room setup, reconnect, snapshots and local input prediction.
import { pickAnt, picking } from './picker.ts'
import { fullRounds, quickRounds } from '../sim/board.ts'
import { lobby } from './stage.ts'
import { color, colony, lineup as speciesList, setLineup } from './art.ts'
import { project } from './yard.ts'
import { blendTilt } from './blend.ts'
import { Prediction } from './prediction.ts'
import { RoomWalk } from './roomwalk.ts'
import { show } from './arena.ts'
import { beginDuel, stepChoice, held, deviceName, devices, inputs, walking, walkInputs } from './input.ts'
import { applyWalkingButton, button, view } from './map.ts'
import type { Action, World } from '../sim/world.ts'
import { idle } from '../sim/mini.ts'
import type { WalkInput } from '../sim/walk.ts'

export const invite=new URL(location.href).searchParams.get('room')?.toUpperCase()??''
const escape=(v:string)=>v.replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
let socket:WebSocket|null=null
let code='',host=false,ids:string[]=[],setup=false,playing=false,asking=false
let assignments=[0,0,0,0],rounds=8,max=4,easy=false
let applyWorld:(s:World,seats:number[])=>void
let target:World|null=null,model:World|null=null
const prediction=new Prediction()
const walkers=new RoomWalk()
// What each local ant is asked to do on foot, and presses no step has used yet.
let orders:Record<string,WalkInput>={}
const pressed:Record<string,{jump:boolean;dash:boolean}>={}
let previous=0
let occupied:string[]=[]
let away:boolean[]=[]
let told='',quiet=0
const status=document.createElement('output')
status.className='away'
document.body.append(status)
const padHeld=new Set<number>()
// Board navigation is local, so its presses need a separate signal. An idle
// network packet or a pointer moving across a spot is not a press.
function signal(device:number){
  if(!playing||!model)return
  const local=ids.filter(id=>assignments[+id]===device)
  if(!local.length&&device>2)return
  const id=local[0]??(ids.includes(model.active)?model.active:ids.find(i=>away[+i])??ids[0])
  if(id&&(away[+id]||model.active===id))send({type:'press',id})
}
addEventListener('keydown',e=>{
  if(!e.repeat)signal(e.code.startsWith('Arrow')||e.code==='Enter'?2:1)
})
addEventListener('pointerdown',()=>signal(0))
function padPresses(){
  for(const pad of navigator.getGamepads?.()??[])if(pad){
    const down=pad.buttons.some(b=>b.pressed)||pad.axes.some(v=>Math.abs(v)>.25)
    if(!down)padHeld.delete(pad.index)
    else if(!padHeld.has(pad.index)){signal(pad.index+3);padHeld.add(pad.index)}
  }
}
const draft:string[]=[]
const address=()=>(location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/rooms'
function inspect(){
  const ws=new WebSocket(address())
  ws.onopen=()=>ws.send(JSON.stringify({type:'inspect',code}))
  ws.onmessage=e=>{
    const data=JSON.parse(e.data)
    ws.onclose=null;ws.close()
    if(data.error){form(data.error);return}
    occupied=data.available.names
    max=occupied.length
    setLineup(data.available.species)
    const open=occupied.findIndex(n=>!n)
    assignments=occupied.map((_,i)=>Number(i===open))
    form(open<0?'All seats are taken.':'')
  }
  ws.onclose=()=>form('Room server unavailable.')
}
// Join by typing the code. The right one opens the same page as the room's link.
function ask(note='',typed=''){
  setup=asking=true
  lobby(max)
  show('online',`<div class="tl"><h2>Join a room</h2><a class="big" href="/">Back</a></div>
    <div class="bl room-code"><h2><input id="code" maxlength="4" autocomplete="off" spellcheck="false" placeholder="Room code" aria-label="Room code" value="${escape(typed)}"></h2>
      <div class="big">${note||'Type the 4 letters at the top of your friend’s screen.'}</div></div>
    <h2 class="br">${button('find','Join room','primary')}</h2>`)
  const field=document.querySelector<HTMLInputElement>('#code')!
  field.onkeydown=e=>{if(e.code==='Enter'){e.preventDefault();e.stopPropagation();find()}}
  field.focus();field.select()
}
function find(){
  const typed=document.querySelector<HTMLInputElement>('#code')!.value.trim().toUpperCase(),open=()=>location.assign('/?room='+encodeURIComponent(typed))
  // Your own seat is still yours in a match that has started.
  if(typed&&localStorage.getItem('ant-room-'+typed)){open();return}
  const ws=new WebSocket(address())
  ws.onopen=()=>ws.send(JSON.stringify({type:'inspect',code:typed}))
  ws.onmessage=e=>{
    ws.onclose=null;ws.close()
    if(JSON.parse(e.data).error)ask('No open room has that code. Check it and try again.',typed)
    else open()
  }
  ws.onclose=()=>ask('Room server unavailable.',typed)
}
const pending:Record<string,WalkInput>={}
function send(data:unknown){
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
}
export function enterRoom(seats:number[],count:number,length:number,initialEasy:boolean,receive:typeof applyWorld){
  easy=initialEasy;applyWorld=receive
  code=invite;setup=true;max=code?4:count;rounds=length
  assignments=code?[0,1,0,0]:seats.slice(0,count)
  const saved=code&&localStorage.getItem('ant-room-'+code)
  if(saved){
    const info=JSON.parse(saved)
    assignments=info.devices
    connect(info.token)
  }else if(code)inspect()
  else form()
}
function lineup(count:number,slot:(i:number)=>string){
  lobby(count)
  return Array.from({length:count},(_,i)=>`<div class="at room-seat" style="${project((i-(count-1)/2)*2.6,-1.06,.4)}">
    <button class="species" data-cmd="speciesSeat-${i}" style="--c:${color(String(i))}" ${occupied[i]||socket?.readyState===WebSocket.OPEN?'disabled':''}><u></u>${colony[i]}</button>${slot(i)}</div>`).join('')
}
function rememberNames(){
  for(let i=0;i<max;i++){
    const field=document.querySelector<HTMLInputElement>('#name'+i)
    if(field)draft[i]=field.value
  }
}
function resizeRoom(step:number){
  rememberNames()
  max=2+(max-2+step+3)%3
  assignments=Array.from({length:max},(_,i)=>assignments[i]??0)
  form()
}
function form(note=''){
  rememberNames()
  show('online',`<div class="tl"><h2>${invite?'Join '+escape(invite):'Host a room'}</h2>
    <a class="big" href="/">Back</a></div>
    ${lineup(max,i=>occupied[i]?'<div>'+escape(occupied[i])+'</div>':`<input maxlength="12" id="name${i}" placeholder="Name" aria-label="${colony[i]} name" value="${escape(draft[i]??'')}">
      ${button('device-'+i,assignments[i]?deviceName(assignments[i],assignments):'Open')}`)}
    ${invite?'':`<div class="tr stack big">${button('capacity',max+' colonies')}${button('length',(rounds===fullRounds?'Full':'Quick')+' '+rounds+' rounds')}${button('bots',(easy?'Easy':'Smart')+' bots')}</div>`}
    <div class="bl big room-help">${escape(note)||'Choose controls for each local player. Leave open seats for friends or bots.'}</div>
    <h2 class="br">${button('connect',invite?'Join room':'Create room','primary')}</h2>`)
  const capacity=document.querySelector<HTMLElement>('[data-cmd=capacity]')
  if(capacity)stepChoice(capacity,resizeRoom)
}
function waiting(){
  show('room',`<div class="tl"><h2>Room ${code}</h2>${button('copy','Copy link','big')}</div>
    <div class="tr stack big"><a href="/">Leave room</a>
      ${host?button('bots',(easy?'Easy':'Smart')+' bots'):(easy?'Easy':'Smart')+' bots'}</div>
    ${lineup(view.names.length,i=>`<div>${view.names[i]||'Open'}</div>`)}
    <input class="bl big room-link" aria-label="Invite link" id="invite" value="${escape(location.href)}" readonly>
    <h2 class="br">${host?button('launch','Start','primary'):'Waiting for host'}</h2>`)
}
addEventListener('resize',()=>{
  if(!setup||picking())return
  if(asking)ask('',document.querySelector<HTMLInputElement>('#code')?.value)
  else if(document.body.dataset.screen==='room')waiting()
  else form()
})
function connect(token=''){
  if(socket){socket.onclose=null;socket.close()}
  const ws=socket=new WebSocket(address())
  // Rooms keep 12 letters of a name, so "Steel blue ant" goes in as "Steel blue".
  const seats=assignments.flatMap((d,i)=>d?[{id:String(i),species:speciesList[i],name:document.querySelector<HTMLInputElement>('#name'+i)?.value||(colony[i].length>12?colony[i].replace(' ant',''):colony[i])}]:[])
  ws.onopen=()=>send({type:code?'join':'host',code,token,seats,rounds,max,easy})
  ws.onmessage=e=>{
    const data=JSON.parse(e.data)
    if(data.error){
      ws.onclose=null;ws.close()
      if(code)localStorage.removeItem('ant-room-'+code)
      form(data.error);return
    }
    if(data.welcome){
      code=data.welcome;ids=data.ids;host=data.host
      localStorage.setItem('ant-room-'+code,JSON.stringify({token:data.token,devices:assignments}))
      history.replaceState(null,'','/?room='+code)
      return
    }
    easy=data.easy
    host=ids.includes(String(data.host))
    away=data.away
    setLineup(data.species)
    // The scoreboard marks bots for good, so say who left once. Your own line stays until you're back.
    const absent=data.names.filter((n:string,i:number)=>n&&(away[i]||!data.online[i])),mine=ids.some(id=>away[+id])
    const notice=!data.world||!absent.length?'':mine?'You were away, so a bot is playing. Press any key to take over.':
      absent.join(' and ')+(absent.length===1?' is away, so a bot is playing.':' are away, so bots are playing.')
    if(told!==notice){
      told=status.textContent=notice
      clearTimeout(quiet)
      if(!mine)quiet=window.setTimeout(()=>{status.textContent=''},7000)
    }
    view.names=data.names.map((n:string,i:number)=>n?escape(n)+(data.online[i]&&!away[i]?'':' Bot'):'')
    if(data.world){
      const incoming:World=data.world
      if(incoming.phase==='duel'&&model?.phase!=='duel'){
        beginDuel(assignments)
        for(const id of ids)delete pending[id]
      }
      incoming.players.forEach((p,i)=>{
        p.ant=walkers.receive(p.id,model?.players[i].ant,p.ant,data.frame,data.ack[i]+data.used[i])
      })
      // Your own ant carries on from where you see it. RoomDuel moves the others.
      for(const p of incoming.battle?.arena?.ants??[]){
        const old=!away[+p.id]&&ids.includes(p.id)&&model?.battle?.arena?.ants.find(a=>a.id===p.id&&a.brain===p.brain)
        if(old){p.x=old.x;p.y=old.y;p.height=old.height;p.tilt=old.tilt}
      }
      target=JSON.parse(e.data).world;model=incoming
      const duel=target!.battle
      if(incoming.phase==='duel'&&duel?.arena&&duel.game&&duel.arena.ants.some(p=>!away[+p.id]&&ids.includes(p.id))){
        prediction.reconcile(duel.game,duel.arena,Math.min(...ids.map(id=>data.ack[+id]+data.used[+id])))
      }else prediction.reset()
      playing=true;setup=false
      applyWorld(incoming,assignments.map((d,i)=>away[i]?0:d))
      return
    }
    waiting()
  }
  ws.onclose=()=>{
    prediction.reset()
    if(code&&localStorage.getItem('ant-room-'+code)){
      setTimeout(()=>connect(JSON.parse(localStorage.getItem('ant-room-'+code)!).token),1200)
    }else form('Room server unavailable. Start it with npm start.')
  }
}
export function roomCommand(cmd:string){
  if(cmd.startsWith('speciesSeat-')){
    const i=Number(cmd.split('-')[1])
    rememberNames()
    const busy=Object.fromEntries(speciesList.slice(0,max).flatMap((key,j)=>j!==i&&(occupied[j]||assignments[j])?
      [[key,escape(occupied[j]||draft[j]||devices[assignments[j]])]]:[]))
    pickAnt(speciesList[i],busy,key=>{
      if(key){
        const keys=speciesList.slice(),old=keys.indexOf(key)
        if(old!==-1)keys[old]=keys[i]
        keys[i]=key;setLineup(keys)
      }
      form()
    })
  }else if(cmd.startsWith('device-')){
    const i=Number(cmd.slice(7))
    do assignments[i]=(assignments[i]+1)%devices.length
    while(assignments[i]&&assignments.indexOf(assignments[i])!==assignments.lastIndexOf(assignments[i]))
    form()
  }else if(cmd==='length'){rounds=rounds===fullRounds?quickRounds:fullRounds;form()}
  else if(cmd==='bots'){
    if(document.body.dataset.screen==='room')send({type:'difficulty',easy:!easy})
    else {easy=!easy;form()}
  }
  else if(cmd==='join')ask()
  else if(cmd==='find')find()
  else if(cmd==='capacity'){
    resizeRoom(1)
  }else if(cmd==='copy'){
    const field=document.querySelector<HTMLInputElement>('#invite')!
    field.select()
    navigator.clipboard?.writeText(field.value).catch(()=>{})
  }else if(cmd==='again'&&playing){
    send({type:'start'})
  }else if(cmd==='launch'){
    let tutorial=false
    try{tutorial=!localStorage.getItem('yardTour')}catch{}
    send({type:'start',tutorial})
  }
  else if(cmd==='connect'){
    const used=assignments.filter(Boolean)
    if(!used.length||new Set(used).size!==used.length)form('Give each local player their own controls.')
    else connect()
  }else return false
  return true
}
export function sendOrder(id:string,action:Action){
  send({type:'action',id,turn:model?.turn,phase:model?.phase,action})
}
export const inRoom=()=>setup||playing
export const canRestart=()=>!playing||host
export const localFocus=()=>ids.includes(model?.active??'')?model!.active:ids[0]
// One step of everyone's walking, 60 a second.
export function roomStep(){
  if(!model||model.battle||model.winner)return
  prediction.sequence++
  walkers.tick()
  for(const p of model.players){
    const v=orders[p.id],press=pressed[p.id]
    walkers.step(p.id,p.ant,v&&{...v,jump:v.jump||press?.jump,dash:v.dash||press?.dash},prediction.sequence)
    delete pressed[p.id]
  }
}
// While you're in the menu the match goes on, but the keys belong to the menu.
export function networkFrame(now:number,menu:boolean){
  if(!model||!target)return
  padPresses()
  const values:Record<string,WalkInput>=model.battle?.arena?menu?Object.fromEntries(ids.map(id=>[id,idle])):inputs(assignments):
    walking.on?walkInputs(assignments,localFocus(),!view.walk):{}
  if(view.walk)applyWalkingButton(model,values)
  for(const id of ids){
    if(away[+id])delete values[id]
    const v=values[id]??{x:0,y:0,a:false}
    const was=pending[id]
    pending[id]={...v,a:v.a||!!was?.a,jump:!!v.jump||!!was?.jump,dash:!!v.dash||!!was?.dash}
    if(v.jump||v.dash)pressed[id]={jump:!!v.jump||!!pressed[id]?.jump,dash:!!v.dash||!!pressed[id]?.dash}
  }
  orders=model.battle?.arena?{}:values
  prediction.advance(now,values)
  if(now-previous>=1000/30-1){
    previous=now
    for(const id of ids){send({type:'input',id,value:pending[id],fast:!view.walk&&held('Space'),sequence:prediction.sequence});delete pending[id]}
  }
  for(const p of model.battle?.arena?.ants??[]){
    if(!ids.includes(p.id)||away[+p.id])continue
    const goal=target.battle!.arena!.ants.find(a=>a.id===p.id)!
    if(prediction.place(p,goal,model.battle!.arena!.round))continue
    p.x+=(goal.x-p.x)*.5;p.y+=(goal.y-p.y)*.5
    p.height+=(goal.height-p.height)*.5;p.tilt=blendTilt(p.tilt,goal.tilt,.5)
  }
}
