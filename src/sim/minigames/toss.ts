import { clinched } from './clinch.ts'
import { charge } from './throw.ts'
// Throw a metal lid toward the chalk bullseye. Keep the closest resting spot.
import { arena,lead, speed, idle, noise, startTick, result, type Arena, type Input, type MiniGame } from '../mini.ts'
import { HZ, random } from '../random.ts'
import {  cos, sin } from '../trig.ts'

const duration=16*HZ,chargeTicks=66,flight=41,bounce=12,slide=12,settle=flight+bounce+slide
type Point={x:number,y:number}
interface Disc extends Point {
  angle:number
  held:number
  left:number
  age:number
  best:Point|null
}
export interface Toss extends Arena {
  target:Point
  wind:number
  discs:Disc[]
}

function drift(s:Toss){
  return 1.65*sin(s.wind+s.tick/24)
}
function distance(time:number){
  // Keep cycling if held past full power.
  return 2+10*(1-Math.abs(time/chargeTicks%2-1))
}
export function landing(s:Toss,i:number):Point{
  const p=s.ants[i],d=s.discs[i],r=distance(d.held)
  return {x:p.x+sin(d.angle)*r+drift(s)/(1+1.6*(speed(s,p)-1)),y:p.y-cos(d.angle)*r}
}

// Use the same trajectory for the preview, flying disc and final resting spot.
// The first bounce loses most of the upward speed. Friction stops the slide.
function points(s:Toss,d:Disc){
  const miss=Math.hypot(d.x-s.target.x,d.y-s.target.y)
  return Math.round(10000/(1+miss))/100
}

export function pose(s:Toss,i:number){
  const p=s.ants[i],d=s.discs[i],t=d.age
  const x=p.x+sin(d.angle)*1.13,y=p.y-cos(d.angle)*1.13
  if(t<0)return {x,y,height:.52}
  const u=Math.min(t/flight,1),v=Math.min(1,Math.max(0,(t-flight)/bounce))
  const w=Math.max(0,(t-flight-bounce)/slide)
  const f=.84*u+.11*v+.05*w*(2-w)
  return {x:x+(d.x-x)*f,y:y+(d.y-y)*f,height:.52*(1-u)+7*u*(1-u)+.65*v*(1-v)}
}

export const toss:MiniGame<Toss>={
  slip:24,
  id:'toss',name:'Cap Toss',category:'shoot',seconds:duration/HZ,
  delayedControls:true,
  howTo:'Hold or pull back to charge. Release toward the gold. Closest throw counts.',
  init(fighters,seed){
    const base=arena(fighters,seed,9,()=>0)
    const target={x:(random(base)-.5)*3,y:-3-random(base)}
    const wind=random(base)*Math.PI*2
    const discs=base.ants.map((p,i)=>{
      p.x=(i-(fighters.length-1)/2)*2.6;p.y=4.2;p.facing=Math.PI
      p.start=[p.x,p.y]
      return {angle:0,held:0,left:p.initial+2*Number(lead(fighters,fighters[i])>=2),age:-1,x:p.x,y:p.y,best:null}
    })
    return {...base,wind,target,discs}
  },
  step(s,inputs){
    startTick(s)
    s.ants.forEach((p,i)=>{
      const d=s.discs[i],v=inputs[p.id]??idle
      if(d.age>=0){
        d.age++
        if(d.age===settle){
          const score=points(s,d)
          if(score>s.scores![p.id]){s.scores![p.id]=score;d.best={x:d.x,y:d.y}}
          d.age=-1
        }
        return
      }
      if(!d.left||s.tick>duration-settle)return
      // Aim forward with a stick, nudge left/right or pull backward like
      // a slingshot. All three use only the two axes and the button.
      // Leave room for the gust even at maximum power.
      const low=Math.asin(Math.max(-.9,(-6.8-p.x)/12))
      const high=Math.asin(Math.min(.9,(6.8-p.x)/12))
      charge(d,v,chargeTicks,low,high,2.45)
      p.facing=Math.PI-d.angle
      if(d.held&&(!v.a||s.tick===duration-settle)){
        Object.assign(d,landing(s,i))
        d.left--;d.age=0;d.held=0
      }
    })
  },
  over:s=>s.tick>=duration||clinched(s,(_p,i,bank)=>{
    const d=s.discs[i]
    if(d.left&&s.tick<duration-settle)return 100
    if(d.age<0)return bank
    // Wind only acts at release. The landing point is already fixed.
    return Math.max(bank,points(s,d))
  })||s.discs.every(d=>(!d.left||s.tick>=duration-settle)&&d.age<0),result,
  bot(s,id):Input{
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],d=s.discs[i]
    if(!d.left||d.age>=0)return idle
    // Misread the breeze and release a few ticks early or late. Keep each
    // estimate stable during a throw and independent of opponents' controls.
    const precision=p.defender?1:1.1
    const miss=(noise(s,p,duration,d.left*79)-.5)*precision
    const dx=s.target.x-p.x-drift(s)/(1+1.6*(speed(s,p)-1))+miss*1.5,dy=p.y-s.target.y
    const r=Math.hypot(dx,dy)
    const timing=(noise(s,p,duration,d.left*53)-.5)*9*precision
    const beat=s.tick%132
    return {x:dx/r,y:-dy/r,a:beat<Math.round((r-2)*chargeTicks/10+timing)}
  }
}
