// Ants on foot in an online room. Yours moves the moment you press a key, with the same rules the host uses, and eases
// toward where the host has it. Everyone else's is drawn a tenth of a second late, between two updates from the host.
// Drawing the updates as they arrive, 20 a second, makes the ant lurch and takes the camera with it.
// Method: https://www.gabrielgambetta.com/client-side-prediction-server-reconciliation.html
import { DT } from '../sim/random.ts'
import { ground, record, walk, type Champion, type WalkInput } from '../sim/walk.ts'

interface Mark { frame:number; x:number; y:number; z:number; facing:number; walk:number }
interface Track { marks:Mark[]; past:{sequence:number;x:number;z:number}[]; mine:boolean; fix:number[]; off:number[] }
const late=6
// Further off than this, the host has put the ant somewhere else.
const lost=9
const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))

export class RoomWalk {
  private tracks:Record<string,Track>={}
  private newest=0
  private play=0
  private track(id:string){return this.tracks[id]??={marks:[],past:[],mine:false,fix:[0,0],off:[0,0,0]}}
  // Takes an update from the host and returns the ant to draw. It stays the same object, so its movement is unbroken.
  // seen is the last of your steps the host had used.
  receive(id:string,ant:Champion|undefined,host:Champion,frame:number,seen:number){
    const t=this.track(id),{x,y,z,facing}=host
    if(t.marks.at(-1)?.frame===frame)t.marks.pop()
    t.marks.push({frame,x,y,z,facing,walk:host.walk})
    if(t.marks.length>12)t.marks.shift()
    this.newest=frame
    if(!ant)return host
    const {vx,vy,vz,dash,cool,jumping,press,air}=ant
    const drawn={x:ant.x,y:ant.y,z:ant.z,facing:ant.facing,walk:ant.walk,trail:ant.trail}
    Object.assign(ant,host,drawn)
    if(!t.mine)return ant
    Object.assign(ant,{vx,vy,vz,dash,cool,jumping,press,air})
    const then=t.past.findLast(p=>p.sequence<=seen)
    if(!then)return ant
    const dx=x-then.x,dz=z-then.z,off=Math.hypot(dx,dz)
    if(off>lost){
      Object.assign(ant,host,{trail:[]})
      t.past=[];t.fix=[0,0]
    }else t.fix=off>(Math.hypot(vx,vz)>1?.7:.3)?[dx,dz]:[0,0]
    return ant
  }
  // Once per step, before the ants.
  tick(){
    const gap=this.newest-late-this.play
    this.play=Math.abs(gap)>30?this.newest-late:this.play+1+Math.max(-.25,Math.min(.25,gap*.02))
  }
  step(id:string,ant:Champion,input:WalkInput|undefined,sequence:number){
    const t=this.track(id)
    if(input&&(!ant.route.length||input.x||input.y)){
      if(!t.mine){t.mine=true;t.past=[];t.fix=[0,0]}
      walk(ant,input)
      const share=1-Math.exp(-(Math.hypot(...t.fix)>3?6:2)*DT),[dx,dz]=t.fix.map(v=>v*share)
      if(dx||dz){
        const standing=ant.y<=ground(ant.x,ant.z)+.02
        ant.x+=dx;ant.z+=dz
        if(standing)ant.y=ground(ant.x,ant.z)
        t.fix=[t.fix[0]-dx,t.fix[1]-dz]
        for(const p of t.past){p.x+=dx;p.z+=dz}
      }
      t.past.push({sequence,x:ant.x,z:ant.z})
      if(t.past.length>90)t.past.shift()
      return
    }
    const to=this.at(t.marks)
    if(!to)return
    if(t.mine){t.mine=false;t.off=[ant.x-to.x,ant.y-to.y,ant.z-to.z]}
    t.off=Math.hypot(...t.off)>lost?[0,0,0]:t.off.map(v=>v*Math.exp(-8*DT))
    ant.x=to.x+t.off[0];ant.y=to.y+t.off[1];ant.z=to.z+t.off[2]
    ant.facing+=wrap(to.facing-ant.facing)*(1-Math.exp(-20*DT))
    ant.walk=to.walk
    record(ant)
  }
  private at(marks:Mark[]){
    const next=marks.findIndex(m=>m.frame>this.play)
    if(next<1)return next?marks.at(-1):marks[0]
    const a=marks[next-1],b=marks[next],u=(this.play-a.frame)/(b.frame-a.frame),mix=(p:number,q:number)=>p+(q-p)*u
    if(Math.hypot(b.x-a.x,b.z-a.z)>12)return b
    return {frame:this.play,x:mix(a.x,b.x),y:mix(a.y,b.y),z:mix(a.z,b.z),facing:a.facing+wrap(b.facing-a.facing)*u,walk:mix(a.walk,b.walk)}
  }
}
