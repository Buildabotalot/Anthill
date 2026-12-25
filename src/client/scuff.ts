// What ants kick up as they go: dust, grains, crumbs, and rings on water. Which one depends on the ground under them.
// For looks only. dust.ts draws it.
import { hills } from '../sim/board.ts'
import { random } from '../sim/random.ts'
import { climbs, ground, scale } from '../sim/walk.ts'
import type { Foot } from './press.ts'

export type Surface='soil'|'litter'|'chips'|'sand'|'stone'|'path'|'lawn'|'cloth'|'hard'|'water'
// grains is how many fly up from one step and size how big they are. haze is how thick the dust is. It's paler than the
// ground it came from, or you couldn't see it.
interface Kind { grains:number; size:number; colors:string[]; haze:number; dust:string }
export const kinds:Record<Surface,Kind>={
  soil:{grains:1.6,size:.017,colors:['#4a3423','#5b412a','#3b2a1c','#6b4b30'],haze:.46,dust:'#d2b795'},
  litter:{grains:1.1,size:.018,colors:['#2f2219','#4d3320','#6b4a2a','#241b15'],haze:.2,dust:'#b5a288'},
  chips:{grains:1.3,size:.017,colors:['#a47a4c','#8a6238','#c39a66','#6b4526'],haze:.4,dust:'#f0dcba'},
  sand:{grains:5,size:.0086,colors:['#8d7349','#7a623b','#a08858','#65522f'],haze:.34,dust:'#f6e8c8'},
  stone:{grains:.25,size:.009,colors:['#a39e92','#8b867b'],haze:.16,dust:'#e2ded2'},
  path:{grains:1.2,size:.014,colors:['#7d6245','#94775a','#5f4931'],haze:.55,dust:'#ecd9bb'},
  lawn:{grains:.3,size:.014,colors:['#4c4a22','#5b412a','#667031'],haze:0,dust:'#ffffff'},
  cloth:{grains:0,size:0,colors:[],haze:0,dust:'#ffffff'},
  hard:{grains:0,size:0,colors:[],haze:0,dust:'#ffffff'},
  water:{grains:0,size:.013,colors:['#dfeaf0','#b9cdd6'],haze:0,dust:'#ffffff'}
}
// The two rings of water on the Birdbath: where they lie and how high.
export const pools=[{from:2.38,to:3.96,level:2.45},{from:5.2,to:6.64,level:1.04}]
// trail says how far a point is from the edge of the nearest path. The water stops there, the same way it's drawn.
export function surface(x:number,z:number,trail:(x:number,z:number)=>number):Surface{
  if(climbs.some(c=>Math.hypot(x-c.x,z-c.z)<c.r))return 'hard'
  const {p,s,b}=hills
  if(Math.max(Math.abs(x-p.x),Math.abs(z-p.z))<8.9)return 'cloth'
  if(x>s.x-1&&z>s.z-1&&x<28.4&&z<21.4)return 'sand'
  const wet=Math.hypot(x-b.x,z-b.z)
  if(pools.some(w=>wet>w.from&&wet<w.to)&&trail(x,z)>.1)return 'water'
  for(const [id,h] of Object.entries(hills))if(Math.hypot(x-h.x,z-h.z)<7.8)return ({g:'soil',c:'litter',w:'chips',b:'stone',s:'sand',p:'cloth'} as Record<string,Surface>)[id]
  return trail(x,z)<.12?'path':'lawn'
}

export interface Grain { x:number; y:number; z:number; vx:number; vy:number; vz:number; size:number; color:string; age:number; life:number; turn:number; spin:number; wet:boolean; down:boolean }
export interface Puff { x:number; y:number; z:number; vx:number; vy:number; vz:number; size:number; grow:number; low:number; haze:number; color:string; age:number; life:number; seed:number }
export interface Ring { x:number; y:number; z:number; reach:number; force:number; age:number; life:number }
export const grains:Grain[]=[],puffs:Puff[]=[],rings:Ring[]=[]
export const room={grains:420,puffs:96,rings:40}
const floor=(x:number,z:number)=>ground(x*scale,z*scale)/scale,rng={seed:77},r=()=>random(rng)
interface Gait { x:number; z:number; air:boolean; gone:number; side:number; dash:boolean }
const gaits=new Map<string,Gait>()
const some=(n:number)=>Math.floor(n+r())
// out is which way it flies and how fast, wide how much that varies.
function throwUp(kind:Kind,n:number,x:number,y:number,z:number,out:number[],lift:number,wide:number,wet=false){
  for(let i=some(n);i>0&&grains.length<room.grains;i--){
    const a=6.283*r(),w=wide*Math.sqrt(r()),px=x+.05*(r()-.5),pz=z+.05*(r()-.5)
    grains.push({x:px,y:Math.max(y,floor(px,pz))+.012,z:pz,vx:out[0]*(.4+.8*r())+Math.sin(a)*w,vy:lift*(.35+.75*r()),vz:out[1]*(.4+.8*r())+Math.cos(a)*w,
      size:kind.size*(.55+.9*r()**2),color:kind.colors[Math.floor(r()*kind.colors.length)],age:0,life:wet?.8:1+1.1*r(),turn:6.3*r(),spin:(r()-.5)*30,wet,down:false})
  }
}
function haze(kind:Kind,x:number,y:number,z:number,out:number[],size:number,thick=1){
  if(kind.haze&&puffs.length<room.puffs)puffs.push({x,y:y+size*.5,z,vx:out[0],vy:.2+.2*r(),vz:out[1],size,grow:size*(3.4+1.6*r()),low:y,haze:kind.haze*thick*(.7+.5*r()),color:kind.dust,age:0,life:.65+.5*r(),seed:9*r()})
}
const ripple=(x:number,y:number,z:number,reach:number,force:number)=>{if(rings.length<room.rings)rings.push({x,y,z,reach,force,age:0,life:.7+reach*.9})}
function kick(f:Foot,g:Gait,trail:(x:number,z:number)=>number){
  const fast=Math.hypot(f.vx,f.vz),dx=fast?f.vx/fast:0,dz=fast?f.vz/fast:0,big=f.size/.2,mine=f.size>.18
  const dash=fast>4.4&&mine,landed=g.air&&f.up<=.03,left=!g.air&&f.up>.05&&mine
  if(landed||left||dash&&!g.dash){
    const what=surface(f.x,f.z,trail),kind=kinds[what],hard=landed?1:.5
    if(what==='water'){
      const pool=pools.reduce((a,b)=>Math.abs(a.level-f.y)<Math.abs(b.level-f.y)?a:b)
      ripple(f.x,pool.level,f.z,.95*big,1.3*hard);ripple(f.x,pool.level,f.z,.6*big,hard)
      throwUp(kind,12*hard,f.x,pool.level,f.z,[f.vx*.15,f.vz*.15],1.3,.6,true)
    }else{
      // A landing pushes dust out all round. A dash or a jump leaves it behind.
      const n=landed?9:5
      for(let i=0;i<n;i++){
        const a=6.283*(i+r())/n,s=Math.sin(a),c=Math.cos(a),push=landed?.55+.35*r():.2
        haze(kind,f.x+s*.13*big,f.y,f.z+c*.13*big,[s*push-(landed?0:dx*.3),c*push-(landed?0:dz*.3)],(landed?.085:.06)*big,landed?1.6:.9)
        throwUp(kind,kind.grains*(landed?1.5:1),f.x+s*.15*big,f.y,f.z+c*.15*big,[s*.5-(landed?0:dx*.6),c*.5-(landed?0:dz*.6)],landed?.85:1,.25)
      }
    }
  }
  g.dash=dash;g.air=f.up>(g.air?.03:.05)
  if(f.up>.03)return
  // One kick for each step, on the left and the right in turn.
  g.gone+=Math.hypot(f.x-g.x,f.z-g.z)
  const stride=(dash?.13:.17)*(mine?1:1.5)
  if(g.gone<stride||fast<.3)return
  g.gone%=stride;g.side=-g.side
  const x=f.x+dz*g.side*f.size*.85-dx*f.size*.35,z=f.z-dx*g.side*f.size*.85-dz*f.size*.35,what=surface(x,z,trail),kind=kinds[what],hard=Math.min(1.3,fast/2.33)*(dash?1.5:1)
  if(what==='water'){
    const pool=pools.reduce((a,b)=>Math.abs(a.level-f.y)<Math.abs(b.level-f.y)?a:b)
    ripple(x,pool.level,z,(mine?.42:.3)*hard,(mine?.75:.5)*hard)
    if(dash)throwUp(kind,3,x,pool.level,z,[-dx*.8+dz*g.side*.5,-dz*.8-dx*g.side*.5],1.3,.3,true)
    return
  }
  const y=floor(x,z),back=[-dx*.42*hard+dz*g.side*.12,-dz*.42*hard-dx*g.side*.12]
  throwUp(kind,kind.grains*(mine?1:.4)*(dash?3:1),x,y,z,back,dash?1.35:.62*hard,.16*hard)
  if(r()<(dash?1:mine?.55:.22))haze(kind,x,y,z,[back[0]*.4,back[1]*.4],(dash?.075:.05)*big,dash?1.1:.75)
}
// feet is everyone walking near you. Returns whether anything is still in the air or on the water.
export function scuff(feet:Foot[],dt:number,trail:(x:number,z:number)=>number){
  for(const f of feet){
    const g=gaits.get(f.id)
    if(!g||Math.hypot(f.x-g.x,f.z-g.z)>.6)gaits.set(f.id,{x:f.x,z:f.z,air:f.up>.05,gone:0,side:1,dash:false})
    else{if(dt>0)kick(f,g,trail);g.x=f.x;g.z=f.z}
  }
  settle(grains,g=>{
    g.age+=dt
    if(g.down)return g.age<g.life
    g.vy-=5.3*dt;g.x+=g.vx*dt;g.y+=g.vy*dt;g.z+=g.vz*dt;g.turn+=g.spin*dt
    const low=floor(g.x,g.z)
    if(g.wet){
      const pool=pools.find(p=>Math.abs(p.level-g.y)<.4&&g.y<p.level)
      if(pool&&g.vy<0){if(surface(g.x,g.z,trail)==='water')ripple(g.x,pool.level,g.z,.16,.45);return false}
    }
    if(g.y<=low+g.size*.4){
      g.y=low+g.size*.4
      if(g.vy>0)return g.age<g.life+1
      if(g.wet)return false
      // One small bounce, then it lies there for a moment before it's lost among the rest.
      if(g.vy<-.55){g.vy*=-.22;g.vx*=.4;g.vz*=.4;g.spin*=.4}else g.down=true
    }
    return g.age<g.life+1
  })
  settle(puffs,p=>{
    const slow=Math.exp(-3.2*dt)
    p.age+=dt;p.vx*=slow;p.vz*=slow;p.vy*=Math.exp(-1.5*dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt
    p.size+=p.grow*dt*Math.max(.15,1-p.age/p.life);p.low=floor(p.x,p.z);p.y=Math.max(p.y,p.low+p.size*.4)
    return p.age<p.life
  })
  settle(rings,w=>(w.age+=dt)<w.life)
  return grains.length+puffs.length+rings.length>0
}
function settle<K>(list:K[],stays:(k:K)=>boolean){
  let n=0
  for(let i=0,all=list.length;i<all;i++){const k=list[i];if(stays(k))list[n++]=k}
  // Drops can leave new rings while this runs, and those come after.
  list.length=n
}
export function clearScuff(){grains.length=puffs.length=rings.length=0;gaits.clear()}
