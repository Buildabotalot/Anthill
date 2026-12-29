// Manage seats, reconnects and the authoritative simulation for each room.
import { isSpecies, roster, type Species } from '../sim/species.ts'
import { release } from '../sim/physics.ts'
import { randomBytes, randomInt } from 'node:crypto'
import { apply, newWorld, type World } from '../sim/world.ts'
import { update } from '../sim/bots.ts'
import { fullRounds, quickRounds } from '../sim/board.ts'
import { enabledGames, type GameId } from '../sim/games.ts'
import { idle, stick } from '../sim/mini.ts'
import { Delay, secureCues, timedInputs, visibleArena } from './reactions.ts'
import type { WalkInput } from '../sim/walk.ts'

interface Seat { away?:boolean; touched?:number; fast?:boolean; species:Species; token:string; name:string; input:WalkInput; frame:number; sequence:number }
interface Room {
  code:string; host:string; seats:Record<string,Seat>; peers:Map<string,Peer>
  max:number; rounds:number; easy:boolean; duels?:GameId[]; game:World|null; frame:number; empty:number
}
export interface Peer {
  send:(text:string)=>void
  token:string; code:string; credit:number; delay:Delay
}
const empty=()=>({token:'',code:'',credit:90})
export function peer(send:Peer['send']):Peer{return {...empty(),send,delay:new Delay()}}
const name=(value:unknown)=>String(value??'').replace(/[^\p{L}\p{N} _-]/gu,'').trim().slice(0,12)||'Player'
const error=(p:Peer,msg:string)=>p.send(JSON.stringify({error:msg}))
const secret=()=>randomBytes(24).toString('hex')
// Keep authority on the server. Only the seat index is public, never a token.
function handOff(r:Room){
  const seats=Object.values(r.seats)
  const here=(s:Seat)=>r.peers.has(s.token)&&!s.away
  if(seats.some(s=>s.token===r.host&&here(s)))return
  const start=seats.findIndex(s=>s.token===r.host)
  for(let step=1;step<=seats.length;step++){
    const next=seats[(start+step)%seats.length]
    if(here(next)){r.host=next.token;return}
  }
}
function connections(r:Room){
  // A spectator's connection must not restrict the draw. Send only seat
  // IDs to the simulation so a late join can also change the selection.
  r.game!.unstable=Object.keys(r.seats).filter(id=>{
    const seat=r.seats[id]
    return !seat.away&&r.peers.get(seat.token)?.delay.unstable
  })
}
export class Rooms {
  rooms=new Map<string,Room>()
  seed=()=>randomInt(0x100000000)
  limit=Number(process.env.MAX_ROOMS)||32
  receive(p:Peer,text:string){
    if(text.length>2048||--p.credit<0)return
    let m
    try{m=JSON.parse(text)}catch{return}
    if(!m||typeof m!=='object'||Array.isArray(m))return
    if(!p.code){
      let r:Room|undefined
      if(m.type==='inspect'){
        const room=this.rooms.get(m.code)
        if(!room||room.game)return error(p,'Room unavailable')
        p.send(JSON.stringify({available:this.publicSeats(room)}))
        return
      }
      const creating=m.type==='host'
      if(creating){
        if(this.rooms.size>=this.limit)return error(p,'All rooms are busy')
        if(![2,3,4].includes(m.max)||![quickRounds,fullRounds].includes(m.rounds))return error(p,'Check the room settings')
        let code=''
        do {code=Array.from({length:4},()=>String.fromCharCode(65+randomInt(26))).join('')}while(this.rooms.has(code))
        r={code,host:secret(),seats:{},peers:new Map(),max:m.max,rounds:m.rounds,easy:m.easy===true,game:null,frame:0,empty:0}
      }else if(m.type==='join')r=this.rooms.get(m.code)
      if(!r)return error(p,'Room unavailable')
      const returning=!creating&&typeof m.token==='string'&&Object.values(r.seats).some(s=>s.token===m.token)
      const token=creating?r.host:returning?m.token:secret()
      if(!returning){
        if(r.game)return error(p,'This match is in progress')
        if(!Array.isArray(m.seats)||!m.seats.length||m.seats.length>r.max)return error(p,'Select a seat')
        const chosen=new Set(Object.values(r.seats).map(seat=>seat.species))
        const selected=new Set<string>()
        for(const seat of m.seats){
          if(!seat||typeof seat.id!=='string'||!/^\d$/.test(seat.id)||+seat.id>=r.max||r.seats[seat.id]||selected.has(seat.id))return error(p,'Pick an open color')
          if(seat.species!==undefined){
            if(!isSpecies(seat.species)||chosen.has(seat.species))return error(p,'Choose a different species')
            chosen.add(seat.species)
          }
          selected.add(seat.id)
        }
        const existing=r.seats
        const keys=roster(r.max,Array.from({length:r.max},(_,i)=>existing[i]?.species??m.seats.find((s:{id:string})=>s.id===String(i))?.species))
        for(const seat of m.seats)r.seats[seat.id]={token,species:keys[+seat.id],name:name(seat.name),input:idle,frame:0,sequence:0}
      }
      if(creating)this.rooms.set(r.code,r)
      p.code=r.code;p.token=token;r.peers.set(token,p)
      handOff(r)
      p.send(JSON.stringify({welcome:r.code,token,host:token===r.host,ids:Object.keys(r.seats).filter(id=>r!.seats[id].token===token)}))
      this.publish(r)
      return
    }
    const r=this.rooms.get(p.code)
    if(!r||r.peers.get(p.token)!==p)return
    if(m.type==='action'&&m.action?.type==='categories'&&!r.game&&p.token===r.host){
      r.duels=enabledGames(m.action.categories)
      return
    }
    if(m.type==='difficulty'&&typeof m.easy==='boolean'&&!r.game&&p.token===r.host){
      r.easy=m.easy;this.publish(r);return
    }
    // The host starts the first game, and any rematch once it's over.
    if(m.type==='start'&&(!r.game||r.game.winner)&&p.token===r.host){
      const first=m.tutorial===true?Object.keys(r.seats).find(id=>r.seats[id].token===p.token):undefined
      r.game=newWorld(this.seed(),r.max,r.rounds,undefined,this.publicSeats(r).species,first,r.easy)
      for(const seat of Object.values(r.seats))seat.touched=0
      r.game.duels=r.duels??enabledGames(m.categories)
      if(first)r.game.intro+=9*60
      this.publish(r)
      return
    }
    if(!r.game||typeof m.id!=='string'||!Object.hasOwn(r.seats,m.id))return
    const seat=r.seats[m.id]
    if(seat.token!==p.token)return
    const active=()=>{
      seat.touched=r.game!.turn
      if(seat.away){seat.away=false;handOff(r);this.publish(r)}
    }
    if(m.type==='press')active()
    else if(m.type==='action'&&m.turn===r.game.turn&&m.phase===r.game.phase){
      const turn=r.game.turn
      connections(r)
      if(apply(r.game,m.id,m.action)){
        seat.touched=turn;seat.away=false;handOff(r);this.publish(r)
      }
    }else if(m.type==='input'){
      const v=m.value
      if(v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Math.max(Math.abs(v.x),Math.abs(v.y))<=1){
        seat.input={...stick(v.x,v.y,!!v.a),jump:!!v.jump,dash:!!v.dash}
        seat.fast=m.fast===true
        if(v.x||v.y||v.a||v.jump||v.dash||seat.fast)active()
        seat.frame=r.frame
        if(Number.isSafeInteger(m.sequence)&&m.sequence>=0)seat.sequence=m.sequence
      }
    }
  }
  disconnect(p:Peer){
    const r=this.rooms.get(p.code)
    if(r?.peers.get(p.token)!==p)return
    r.peers.delete(p.token)
    handOff(r)
    this.publish(r)
  }
  publicSeats(r:Room){
    const names=Array.from({length:r.max},(_,i)=>r.seats[i]?.name??'')
    const species=roster(r.max,names.map((_,i)=>r.seats[i]?.species))
    return {names,species}
  }
  publish(r:Room){
    const {names,species}=this.publicSeats(r)
    const online=names.map((_,i)=>r.peers.has(r.seats[i]?.token))
    const away=names.map((_,i)=>!!r.seats[i]?.away)
    const host=names.findIndex((_,i)=>r.seats[i]?.token===r.host)
    const ack=names.map((_,i)=>r.seats[i]?.sequence??0)
    // How many steps each input has been in use for.
    const used=names.map((_,i)=>r.frame-(r.seats[i]?.frame??r.frame))
    let world=r.game&&{...r.game,seed:0,unstable:undefined}
    const battle=world?.battle
    // Only publish visible actions, never held choices or queued bot controls.
    if(world&&battle?.arena&&battle.game){
      secureCues(battle.game,battle.arena)
      world={...world,battle:{...battle,arena:visibleArena(battle.game,battle.arena)}}
    }
    const message=JSON.stringify({names,species,online,away,host,easy:r.easy,ack,used,world,rounds:r.rounds,frame:r.frame})
    for(const p of r.peers.values())p.send(message)
  }
  step(){
    for(const r of this.rooms.values()){
      if(!r.peers.size){
        if(++r.empty>18000){
          if(r.game?.battle?.arena)release(r.game.battle.arena)
          this.rooms.delete(r.code)
        }
        continue
      }
      r.empty=0;r.frame++
      for(const p of r.peers.values())p.credit=Math.min(90,p.credit+3)
      if(!r.game||r.game.winner)continue
      const humans:string[]=[],inputs:Record<string,WalkInput>={}
      for(const [id,seat] of Object.entries(r.seats))if(!seat.away&&r.peers.has(seat.token)){
        humans.push(id)
        inputs[id]=r.frame-seat.frame<12?seat.input:idle
      }
      if(!r.game.battle||r.game.phase==='pile')connections(r)
      const b=r.game.battle
      let controls:Record<string,WalkInput>=inputs
      if(b?.arena&&b.game&&r.game.phase==='duel'){
        secureCues(b.game,b.arena)
        const delays=Object.fromEntries(b.armies.filter(a=>humans.includes(a.id))
          .map(a=>[a.id,r.peers.get(r.seats[a.id].token)!.delay.ticks]))
        controls=timedInputs(b.game,b.arena,inputs,delays)
      }
      const {active,turn,remaining,intro}=r.game
      const timedOut=remaining===1&&!intro&&!b&&humans.length>1&&humans.includes(active)
      update(r.game,humans,controls)
      const seat=r.seats[active]
      if(timedOut&&seat.touched!==turn){
        seat.away=true;seat.input=idle;seat.fast=false
        humans.splice(humans.indexOf(active),1)
        handOff(r)
        this.publish(r)
      }
      const fast=humans.some(id=>r.seats[id].fast&&r.frame-r.seats[id].frame<12)
      for(let i=0;i<6&&fast&&!humans.includes(r.game.active)&&(!r.game.battle||r.game.battle.automatic)&&!r.game.winner;i++)
        update(r.game,humans)
      if(r.frame%3===0||r.game.winner)this.publish(r)
    }
  }
}
