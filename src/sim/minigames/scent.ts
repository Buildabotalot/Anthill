import { deficit,arena,noise,power,result,speed,startTick,stick,type Ant,type Arena,type MiniGame } from '../mini.ts'
import { atan2,cos,sin } from '../trig.ts'
import { clock } from '../wild.ts'
import { bump,run } from './field.ts'
import { impact } from './contest.ts'

export const side=11,span=1.36,recharge=180
const rim=side*span/2-.56
export interface Slab extends Arena {
  ink:string[]
  scores:Record<string,number>
}
export const tile=(x:number,y:number)=>Math.floor(x/span+side/2)+side*Math.floor(y/span+side/2)
function confine(p:Ant){
  if(Math.abs(p.x)>rim){p.x=Math.sign(p.x)*rim;p.vx=0}
  if(Math.abs(p.y)>rim){p.y=Math.sign(p.y)*rim;p.vy=0}
}
function markStrip(marks:Map<number,string>,p:Ant,k:number){
  const mark=(i:number)=>marks.set(i,marks.has(i)&&marks.get(i)!==p.id?'':p.id)
  mark(k)
  if(!p.dash)return
  if(Math.abs(sin(p.facing))>Math.abs(cos(p.facing))){
    if(k>=side)mark(k-side)
    if(k<side*(side-1))mark(k+side)
  }else{
    if(k%side)mark(k-1)
    if(k%side<side-1)mark(k+1)
  }
}
function settle(s:Slab,marks:Map<number,string>){
  for(const [i,id] of marks){
    const old=s.ink[i]
    if(!id||id===old)continue
    if(old){
      const owner=s.ants.find(a=>a.id===old)!
      // Save bark for a rival's last dash through our tiles.
      if(owner.safe||owner.shield&&s.tick>=clock(s,'scent',1320)-180){
        if(!owner.safe){
          owner.shield--;owner.safe=7
          impact(s,owner,1,0,.35)
        }
        continue
      }
      s.scores[old]--
    }
    s.scores[id]++;s.ink[i]=id
  }
}
export const scent:MiniGame<Slab>={
  id:'scent',name:'Scent Slab',category:'grab',seconds:22,delayedControls:true,
  howTo:'Mark the most ground.',
  init(fs,seed){
    const s:Slab={...arena(fs,seed,side*span/2),ink:Array<string>(side*side).fill(''),
      scores:Object.fromEntries(fs.map(f=>[f.id,0]))}
    // Start well apart, so everyone has open ground before the first steal.
    for(const p of s.ants){
      p.x*=1.6;p.y*=1.6;p.start=[p.x,p.y]
    }
    const marks=new Map<number,string>()
    for(const p of s.ants)markStrip(marks,p,tile(p.x,p.y))
    settle(s,marks)
    return s
  },
  step(s,inputs){
    startTick(s)
    const from=s.ants.map(p=>tile(p.x,p.y))
    for(const p of s.ants){
      const v=inputs[p.id]
      if(v?.a&&!p.pressed&&!p.cooldown){
        p.dash=14+Math.round((p.power-1)*4+(power(s,p)-p.power)*12)
        p.cooldown=recharge
        if(v.x||v.y)p.facing=atan2(v.x,v.y)
      }
      p.pressed=!!v?.a
      const pace=1-(s.short?.073:.056)*deficit(s,p)+(p.defender?.003:0)+.25*(p.speed-1)+.45*(speed(s,p)-p.speed)
      run(s,p,p.dash?stick(sin(p.facing),cos(p.facing)):v??stick(0,0),(p.dash?19:6)*pace/speed(s,p))
    }
    bump(s,confine)
    const marks=new Map<number,string>()
    for(const [i,p] of s.ants.entries()){
      const k=tile(p.x,p.y)
      if(k!==from[i]||p.cooldown===recharge)markStrip(marks,p,k)
    }
    settle(s,marks)
  },
  over:s=>s.tick>=clock(s,'scent',1320),result,
  bot(s,id){
    const p=s.ants.find(q=>q.id===id)!,last=s.pending?.[id]?.at(-1)
    if(s.tick%10&&last)return last
    const x=p.x+p.vx*.22,y=p.y+p.vy*.22,dash=p.cooldown<15
    let best=-Infinity,angle=p.facing
    // Score a few paths through open ground. Taking a mark sets one rival back
    // too, which matters less the more rivals there are. Keep out of a crowd.
    const steal=1+.5/(s.ants.length-1)
    const start=noise(s,p,10)*.785
    for(let i=0;i<8;i++){
      const a=start+i*Math.PI/4,u=sin(a),v=cos(a)
      let score=noise(s,p,30,97+i)*2+cos(a-p.facing)
      for(let h=1;h<=4;h++){
        const X=x+u*h*span,Y=y+v*h*span
        if(Math.max(Math.abs(X),Math.abs(Y))>rim){score-=1;break}
        const owner=s.ink[tile(X,Y)]
        if(owner!==id)score+=owner?steal:1
        for(const q of s.ants)if(q!==p&&(q.x-X)**2+(q.y-Y)**2<4)score--
      }
      if(score>best){best=score;angle=a}
    }
    return stick(sin(angle),cos(angle),dash&&best>3)
  }
}
