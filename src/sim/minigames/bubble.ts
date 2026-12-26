import { arena,lead,power,size,idle,noise,result,startTick,stick,type Arena,type MiniGame } from '../mini.ts'
import { random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { bump,run,wall,type Point } from './field.ts'

interface Bubble extends Point {vx:number;vy:number;born:number}
export interface Foam extends Arena {bubbles:Bubble[]}
function spawn(s:Foam){
  const a=random(s)*Math.PI*2,b=random(s)*Math.PI*2,d=random(s)*6
  s.bubbles.push({x:d*cos(a),y:d*sin(a),vx:cos(b)*.038,vy:sin(b)*.038,born:s.tick})
}
export const altitude=(s:Foam,b:Bubble)=>1.98+.32*sin((s.tick-b.born)/22)
export const bubble:MiniGame<Foam>={
  id:'bubble',name:'Bubble Pop',category:'grab',seconds:16,
  delayedControls:true,
  howTo:'Chase the floating bubbles. Jump over their shadows to pop them.',
  init(fs,seed){
    const s:Foam={...arena(fs,seed,8,p=>p.lives-1+Number(lead(fs,p)>=2)),bubbles:[]}
    for(let i=0;i<7;i++)spawn(s)
    return s
  },
  step(s,inputs){
    startTick(s)
    if(s.tick%47===0)spawn(s)
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown){p.hop=34;p.cooldown=40}
      p.pressed=v.a
      p.height=p.hop*(34-p.hop)*.006
      run(s,p,v,7)
    }
    bump(s)
    for(const p of s.ants)wall(p,7.35)
    for(let i=s.bubbles.length-1;i>=0;i--){
      const b=s.bubbles[i]
      b.x+=b.vx;b.y+=b.vy
      if(b.x*b.x+b.y*b.y>44&&b.x*b.vx+b.y*b.vy>0){b.vx*=-1;b.vy*=-1}
      let winner,best=1.3
      const h=altitude(s,b)
      for(const p of s.ants){
        if(p.height<.58)continue
        const d=(b.x-p.x)**2+(b.y-p.y)**2+(h-p.height-.62)**2-(p.defender?.05:0)-(power(s,p)-1)*.43-(size(s,p)-1)*.65
        if(d<best){winner=p;best=d}
      }
      if(winner){
        s.scores![winner.id]++
        s.effects.push({kind:'pop',layer:0,x:b.x,y:b.y,height:h,tick:s.tick})
        s.bubbles.splice(i,1)
      }
    }
  },
  result,over:s=>s.tick>=960,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    let best=Infinity,x=0,y=0
    const bias=noise(s,p,85)*2
    // Its controls lag, so it steers from where it will be by then.
    const mx=p.x+p.vx*.21,my=p.y+p.vy*.21
    for(const b of s.bubbles){
      const dx=b.x+b.vx*26-mx,dy=b.y+b.vy*26-my
      const cost=Math.hypot(dx,dy)+(b.vx<0?bias:0)
      if(cost<best){best=cost;x=dx;y=dy}
    }
    const pace=.5+.5*noise(s,p,600,3)
    const u=stick(x/.6,y/.6)
    return {x:u.x*pace,y:u.y*pace,a:Math.hypot(x,y)<2.4&&s.tick%5<2}
  }
}
