import { clinched } from './clinch.ts'
import { charge } from './throw.ts'
// The shot crosses the moving hoop on the way down. Preview and scoring
// both use the same crossing point, including a pull with the mouse.
import { ahead,arena,power,idle,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { sin,cos } from '../trig.ts'
import { distance,type Point } from './field.ts'

interface Nut extends Point {angle:number;held:number;left:number;age:number;made:number;miss:''|'short'|'long'|'left'|'right'
  // Where the last shot crossed, measured from the middle of the hoop.
  off?:Point}
export interface Hoops extends Arena {phase:number;nuts:Nut[]}
const duration=18*60
export const cross=38
export const hoop=(s:Hoops,t=s.tick)=>({x:2.2*sin(s.phase+t/22),y:-3})
export function target(s:Hoops,i:number){
  const n=s.nuts[i],p=s.ants[i]
  const r=2+10*(1-Math.abs(n.held/60%2-1))
  return {x:p.x+sin(n.angle)*r,y:p.y-cos(n.angle)*r}
}
export function path(s:Hoops,i:number){
  const n=s.nuts[i],p=s.ants[i],u=Math.max(0,n.age/cross)
  const startX=p.x+sin(n.angle),startY=p.y-cos(n.angle)
  return {x:startX+(n.x-startX)*u,y:startY+(n.y-startY)*u,h:Math.max(.32,.8+1.7*u+10*u*(1-u))}
}
export const hoops:MiniGame<Hoops>={
  slip:24,
  id:'hoops',name:'Acorn Hoops',category:'shoot',seconds:18,
  delayedControls:true,
  howTo:'Aim ahead of the hoop. Hold or pull back to charge, release to shoot.',
  init(fs,seed){
    const s=arena(fs,seed,9,f=>Math.max(0,ahead(fs,f)-2))
    const nuts:Nut[]=s.ants.map((p,i)=>{
      p.x=(i-(fs.length-1)/2)*2.55;p.y=4.6;p.start=[p.x,p.y];p.facing=Math.PI
      return {x:0,y:0,left:(s.short&&fs.some(f=>f.lives>1)?2:3)+p.lives,age:-1,angle:0,held:0,made:0,miss:''}
    })
    return {...s,nuts,phase:random(s)*6.28}
  },
  step(s,inputs){
    startTick(s)
    s.nuts.forEach((n,i)=>{
      const p=s.ants[i],v=inputs[p.id]??idle
      if(n.age>=0){
        n.age++
        if(n.age===cross){
          const basket=hoop(s),miss=distance(n,basket)
          n.made=miss<.52?3:miss<1.22+(power(s,p)-1)*.42?2:0
          const dx=n.x-basket.x,dy=n.y-basket.y
          n.off={x:dx,y:dy}
          n.miss=n.made?'':Math.abs(dy)>Math.abs(dx)?(dy>0?'short':'long'):(dx<0?'left':'right')
          s.scores![p.id]+=n.made
        }
        if(n.age>=52)n.age=-1
        return
      }
      if(!n.left||s.tick>duration-cross)return
      charge(n,v,60,-.85,.85,2.4)
      p.facing=Math.PI-n.angle
      if(n.held&&(!v.a||s.tick===duration-cross)){
        Object.assign(n,target(s,i));n.left--;n.age=0;n.held=0;n.made=0;n.miss='';delete n.off
      }
    })
  },
  over:s=>s.tick>=duration||s.nuts.every(n=>n.age<0)&&clinched(s,(_p,i,bank)=>
    // A shot occupies the hand until age 52. Allow instant charging.
    bank+3*Math.min(s.nuts[i].left,Math.ceil(Math.max(0,duration-cross-s.tick)/53)))||s.nuts.every(n=>(!n.left||s.tick>=duration-cross)&&n.age<0),result,
  bot(s,id){
    const i=s.ants.findIndex(a=>a.id===id),p=s.ants[i],n=s.nuts[i]
    if(n.age>=0||!n.left)return idle
    const x=hoop(s,s.tick+cross).x-p.x+(noise(s,p,duration,n.left*23)-.5)*2.1
    const y=p.y+3,r=Math.hypot(x,y)
    const delay=(noise(s,p,duration,n.left*31)-.5)*10
    return {x:x/r,y:-y/r,a:s.tick%123<Math.round((r-2)*6+delay)}
  }
}
