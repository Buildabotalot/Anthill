// Shared round boundary for survival games. No input or motion survives a reset.
import { atan2 } from '../trig.ts'
import { alive, type Arena, type Ant } from '../mini.ts'

export const firstRound=(ready=0)=>({n:1,began:ready,rest:0,winner:'',ready})
export function resetRound(s:Arena,ready=24){
  const last=s.round!
  s.round={n:last.n+Number(!!last.winner),began:s.tick+ready,rest:0,winner:'',ready}
  s.effects=[]
  for(const p of s.ants){
    delete p.landed;delete p.offAt
    if(!p.lives)continue
    const [x,y]=p.start
    Object.assign(p,{x,y,facing:atan2(-x,-y),vx:0,vy:0,vh:0,height:0,respawn:0,safe:0,layer:0,
      pressed:false,falling:false,edge:0,buffer:0,cooldown:0,dash:0,hop:0,drop:0,stun:0,roll:0,
      twist:0,compression:0,tilt:null,spin:null})
  }
}
export function paused(s:Arena,reset:(s:Arena)=>void){
  const r=s.round!
  if(r.rest){
    if(!--r.rest)reset(s)
    return true
  }
  if(r.ready){r.ready--;return true}
  return false
}
export const matchOver=(s:Arena)=>s.ants.filter(p=>p.lives>0).length<=1&&!s.ants.some(p=>alive(p)&&p.falling)
export function finishRound(s:Arena,winner:Ant|undefined,rest=22){
  const r=s.round!
  r.rest=rest;r.winner=winner?.id??''
  // Only the participants knocked out this round have a fall marker.
  if(!winner)for(const p of s.ants)if(p.landed){p.lives++;p.deadAt=0}
}
