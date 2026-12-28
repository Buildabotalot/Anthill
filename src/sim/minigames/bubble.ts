import { clock } from '../wild.ts'
import { clinched } from './clinch.ts'
import { arena,power,speed,size,idle,noise,result,startTick,stick,type Arena,type MiniGame } from '../mini.ts'
import { HZ,random } from '../random.ts'
import { cos,sin } from '../trig.ts'
import { bump,run,wall,type Point } from './field.ts'

const seconds=12
interface Bubble extends Point {vx:number;vy:number;born:number}
export interface Foam extends Arena {bubbles:Bubble[]}
function spawn(s:Foam){
  const a=random(s)*Math.PI*2,b=random(s)*Math.PI*2,d=random(s)*6
  s.bubbles.push({x:d*cos(a),y:d*sin(a),vx:cos(b)*.038,vy:sin(b)*.038,born:s.tick})
}
export const altitude=(s:Foam,b:Bubble)=>1.98+.32*sin((s.tick-b.born)/22)
export const bubble:MiniGame<Foam>={
  id:'bubble',name:'Bubble Pop',category:'grab',seconds,
  howTo:'Chase the floating bubbles. Jump over their shadows to pop them.',
  init(fs,seed){
    const s:Foam={...arena(fs,seed,8,p=>p.lives-1),bubbles:[]}
    for(let i=0;i<3+fs.length;i++)spawn(s)
    return s
  },
  step(s,inputs){
    startTick(s)
    if(s.tick%HZ===0&&s.tick<clock(s,'bubble',seconds*HZ))spawn(s)
    for(const p of s.ants){
      const v=inputs[p.id]??idle
      if(v.a&&!p.pressed&&!p.cooldown){p.hop=34;p.cooldown=40}
      p.pressed=v.a
      p.height=p.hop*(34-p.hop)*.006
      // A quarter-second key press travels at most one length. Full speed at 80% tilt.
      run(s,p,stick(v.x*1.25,v.y*1.25),4/Math.sqrt(speed(s,p)))
    }
    bump(s,p=>wall(p,7.35))
    for(let i=s.bubbles.length-1;i>=0;i--){
      const b=s.bubbles[i]
      b.x+=b.vx;b.y+=b.vy
      if(b.x*b.x+b.y*b.y>44&&b.x*b.vx+b.y*b.vy>0){b.vx*=-1;b.vy*=-1}
      let winner,best=1.5**2
      const h=altitude(s,b)
      for(const p of s.ants){
        if(p.height<.58)continue
        const d=(b.x-p.x)**2+(b.y-p.y)**2+(h-p.height-.62)**2-(p.defender?.05:0)-(power(s,p)-1)*2.4-(size(s,p)-1)*.65
        if(d<best){winner=p;best=d}
      }
      if(winner){
        s.scores![winner.id]++
        s.effects.push({kind:'pop',layer:0,x:b.x,y:b.y,height:h,tick:s.tick})
        s.bubbles.splice(i,1)
      }
    }
  },
  result,over:s=>s.tick>=clock(s,'bubble',seconds*HZ)||clinched(s,(_p,_i,n)=>
    n+s.bubbles.length+clock(s,'bubble',seconds*HZ)/HZ-1-Math.floor(s.tick/HZ)),
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    let d=Infinity,x=0,y=0
    const bias=noise(s,p,85)*.8
    for(const b of s.bubbles){
      if(s.tick-b.born<12)continue
      const dx=b.x+b.vx*14-p.x,dy=b.y+b.vy*14-p.y
      const cost=dx*dx+dy*dy+(b.vx<0?bias:0)
      if(cost<d){d=cost;x=dx;y=dy}
    }
    const pace=.42+.3*noise(s,p,600,3)
    const u=stick(x/.55,y/.55)
    return {x:u.x*pace,y:u.y*pace,a:!p.cooldown&&x*x+y*y<2.6&&d<Infinity&&s.tick%5<3}
  }
}
