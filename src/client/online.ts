import { lobby } from './stage.ts'
import { colony } from './art.ts'
import { show } from './arena.ts'
import { devices, inputs, walkInputs } from './input.ts'
import { button, view } from './map.ts'
import type { Action, World } from '../sim/world.ts'
import type { WalkInput } from '../sim/walk.ts'

export const invite=new URL(location.href).searchParams.get('room')?.toUpperCase()??''
const escape=(v:string)=>v.replace(/[&<>"']/g,ch=>'&#'+ch.charCodeAt(0)+';')
let socket:WebSocket|null=null
let code='',host=false,ids:string[]=[],setup=false,playing=false
let assignments=[0,0,0,0],rounds=8,max=4
let applyWorld:(s:World,seats:number[])=>void
let target:World|null=null,model:World|null=null
let previous=0
const pending:Record<string,WalkInput>={}
function send(data:unknown){
  if(socket?.readyState===WebSocket.OPEN)socket.send(JSON.stringify(data))
}
export function enterRoom(seats:number[],count:number,length:number,receive:typeof applyWorld){
  lobby(invite?4:count)
  applyWorld=receive
  code=invite;setup=true;max=code?4:count;rounds=length
  assignments=code?[0,1,0,0]:seats.slice(0,count)
  const saved=code&&localStorage.getItem('ant-room-'+code)
  if(saved){
    const info=JSON.parse(saved)
    assignments=info.devices
    connect(info.token)
  }else form()
}
function form(note=''){
  show('online',`<section class="card center stack"><small>Play online</small><h2>${invite?'Join '+escape(invite):'Host a room'}</h2>
    <p>${escape(note)||'Choose your local seats. Leave the others open for friends or bots.'}</p>
    ${assignments.map((d,i)=>`<div class="row">${colony[i]}<input maxlength="12" id="name${i}" placeholder="${colony[i]}" aria-label="${colony[i]} name">
    <select id="device${i}" aria-label="${colony[i]} controls">${devices.map((v,j)=>`<option value="${j}" ${d===j?'selected':''}>${j?v:'Open'}</option>`).join('')}</select></div>`).join('')}
    ${button('connect',invite?'Join room':'Create room','primary')}<a href="/">Back to lobby</a></section>`)
}
function connect(token=''){
  if(socket){socket.onclose=null;socket.close()}
  const ws=socket=new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+'/rooms')
  const seats=assignments.flatMap((d,i)=>d?[{id:String(i),name:document.querySelector<HTMLInputElement>('#name'+i)?.value||colony[i]}]:[])
  ws.onopen=()=>send({type:code?'join':'host',code,token,seats,rounds,max})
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
    view.names=data.names.map((n:string,i:number)=>n?escape(n)+(data.online[i]?'':' · Bot'):'')
    if(data.world){
      const incoming:World=data.world
      if(model?.turn===incoming.turn&&model?.phase===incoming.phase){
        incoming.players.forEach((p,i)=>{
          const a=model!.players[i].ant
          p.ant.x=a.x;p.ant.z=a.z;p.ant.y=a.y
        })
        for(const p of incoming.battle?.arena?.ants??[]){
          const old=model.battle?.arena?.ants.find(a=>a.id===p.id)
          if(old&&p.lives===old.lives&&!p.respawn&&!old.respawn){p.x=old.x;p.y=old.y}
        }
      }
      target=JSON.parse(e.data).world;model=incoming
      playing=true;setup=false
      applyWorld(incoming,assignments)
      return
    }
    show('room',`<section class="card center stack"><small>Invite friends</small><h2>Room ${code}</h2>
      <input id="invite" value="${escape(location.href)}" readonly>${button('copy','Copy invite link')}
      ${view.names.map((n,i)=>`<div class="row">${colony[i]}<b>${n||'Bot · Open seat'}</b></div>`).join('')}
      ${host?button('launch','Start the war','primary'):'Waiting for host'}<a href="/">Leave room</a></section>`)
  }
  ws.onclose=()=>{
    if(code&&localStorage.getItem('ant-room-'+code)){
      setTimeout(()=>connect(JSON.parse(localStorage.getItem('ant-room-'+code)!).token),1200)
    }else form('Room server unavailable. Start it with npm start.')
  }
}
export function roomCommand(cmd:string){
  if(cmd==='copy'){
    const field=document.querySelector<HTMLInputElement>('#invite')!
    field.select()
    navigator.clipboard?.writeText(field.value).catch(()=>{})
  }else if(cmd==='launch')send({type:'start'})
  else if(cmd==='connect'){
    assignments=assignments.map((_,i)=>Number(document.querySelector<HTMLSelectElement>('#device'+i)!.value))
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
export const localFocus=()=>ids.includes(model?.active??'')?model!.active:ids[0]
export function networkFrame(now:number){
  if(!model||!target)return
  const values:Record<string,WalkInput>=model.phase==='duel'?inputs(assignments):view.walk?walkInputs(assignments,localFocus()):{}
  for(const id of ids){
    const v=values[id]??{x:0,y:0,a:false}
    pending[id]={...v,a:v.a||!!pending[id]?.a}
  }
  if(now-previous>=1000/30){
    previous=now
    for(const id of ids){send({type:'input',id,value:pending[id]});delete pending[id]}
  }
  for(const p of model.players){
    const a=target.players[+p.id].ant
    for(const key of ['x','z','y'] as const)p.ant[key]+=(a[key]-p.ant[key])*.45
  }
  for(const p of model.battle?.arena?.ants??[]){
    const goal=target.battle!.arena!.ants.find(a=>a.id===p.id)!
    const v=values[p.id]
    p.x+=(goal.x+(v?.x??0)*.14-p.x)*.5
    p.y+=(goal.y+(v?.y??0)*.14-p.y)*.5
  }
}
