import { arena,speed,noise,result,startTick,type Arena,type MiniGame } from '../mini.ts'

export interface Sprint extends Arena { taps:Record<string,number> }
export const beats=13,period=46
const start=46
export const beat=(tick:number)=>Math.floor((tick-start)/period)
export const offset=(tick:number)=>tick-start-period*beat(tick)-period/2
const length=start+beats*period+19
const track=(n:number)=>-10+n*.44
export const sprint:MiniGame<Sprint>={
  id:'sprint',name:'Leaf Sprint',category:'race',seconds:length/60,
  howTo:'Step once per pulse when the rings meet. Better timing takes you farther.',
  init(fs,seed){
    const s=arena(fs,seed,11,f=>f.lives-1)
    s.ants.forEach((p,i)=>{
      p.x=track(p.initial-1);p.y=(i-(fs.length-1)/2)*2.5;p.facing=Math.PI/2;p.start=[p.x,p.y]
    })
    return {...s,taps:{}}
  },
  step(s,inputs){
    startTick(s)
    for(const p of s.ants){
      const at=s.tick-(s.delay?.[p.id]??0),k=beat(at)
      const a=!!inputs[p.id]?.a
      if(a&&!p.pressed&&k>=0&&k<beats&&s.taps[p.id]!==k){
        const miss=Math.abs(offset(at))-Number(k%2===0)*Math.round((speed(s,p)-1)*7)
        const stride=miss<=5?3:miss<=11?2:miss<=16?1:0
        const extra=stride<2&&p.shield?1:0
        p.shield-=extra
        s.taps[p.id]=k
        p.buffer=stride+extra
        s.scores![p.id]+=p.buffer
        if(p.buffer)p.hop=15
        else p.stun=12
      }
      p.pressed=a
      const dx=track(s.scores![p.id])-p.x
      p.vx+=(dx*12-p.vx)*.4;p.x+=p.vx/60
      p.height=.003*p.hop*(15-p.hop)
    }
  },
  over:s=>s.tick>=length,result,
  bot(s,id){
    const p=s.ants.find(a=>a.id===id)!
    const t=s.tick+1,k=beat(t)
    const jitter=Math.round(noise(s,p,1e6,k+709)*22)-5
    return {x:0,y:0,a:k>=0&&offset(t)===jitter}
  }
}
