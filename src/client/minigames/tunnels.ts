// A sandy nest with three mouths. The face of each tunnel sinks into shadow.
import * as T from 'three'
import { plays, tunnelClock, tunnelX, type Tunnels } from '../../sim/minigames/tunnels.ts'
import type { Arena } from '../../sim/mini.ts'
import { Batch, color } from '../art.ts'
import { lump, pick, solo, stony, stream } from '../kit.ts'
import { cleared } from '../terrain.ts'

const z=-2.55
function bed(scene:T.Scene) {
  const rng=stream(327),g=new T.PlaneGeometry(22,18,180,144).rotateX(-Math.PI/2)
  const pos=g.getAttribute('position'),shades=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getZ(i)
    const r=Math.hypot(x,y*1.18)
    const d=Math.min(...tunnelX.map(a=>Math.hypot(x-a,y-z)))+rng()*.06
    const shoulder=Math.exp(-(((d-1.23)*2.5)**2))
    const lip=Math.max(0,Math.min(1,(r-6.7)/4))
    const hole=Math.max(0,1-d/.99)
    pos.setY(i,shoulder*(.38+rng()*.17)-hole*4-lip*lip*7-rng()*.04)
    const value=(1-.87*Math.min(1,hole*4))*(1-.48*lip)
    shades.push(value,value,value)
  }
  g.setAttribute('color',new T.Float32BufferAttribute(shades,3));g.computeVertexNormals()
  solo(scene,g,stony('tunnel-bed',3,1,.47,1.23,.11,{color:'#ad7543',vertexColors:true}))
  const chips=new Batch(scene,2400),rough=lump(1,8,.5,2)
  for(let i=0;i<1900;i++){
    const a=rng()*Math.PI*2
    const rim=i<700,r=rim?1.05+.62*rng():8.6*Math.sqrt(rng())
    const x=Math.cos(a)*r+(rim?pick(rng,tunnelX):0),y=Math.sin(a)*r+(rim?z:0)
    if(!rim&&tunnelX.some(cx=>Math.hypot(x-cx,y-z)<1.66))continue
    const h=rim?.4*Math.exp(-(((r-1.23)*2.5)**2)):0
    const size=rim?.04+.15*rng():.015+.08*rng()**3
    chips.add(rough,pick(rng,['#87512b','#643d27','#dda05a','#b47943']),x,h,y,size*1.4,size*.92,size,rng(),a)
  }
  chips.flush()
}
function label(scene:T.Scene,x:number,text:string){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=128
  const ctx=canvas.getContext('2d')!
  ctx.font='bold 88px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle'
  ctx.lineJoin='round';ctx.lineWidth=10;ctx.strokeStyle='#45250c'
  ctx.strokeText(text,128,64);ctx.fillStyle='#fff8dc';ctx.fillText(text,128,64)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  const sign=new T.Sprite(new T.SpriteMaterial({map,toneMapped:false}))
  sign.scale.set(3.1,1.55,1)
  sign.position.set(x,1.72,z-1.25);scene.add(sign)
  return sign
}
function create(scene:T.Scene){
  bed(scene)
  const arrows=['←','↑','→']
  const signs=tunnelX.map((x,i)=>[1,2,3].map(n=>label(scene,x,arrows[i]+' '+n)))
  const piles=new Batch(scene,48),crumb=lump(2,12,.45,5)
  return (state:Arena)=>{
    const s=state as Tunnels
    cleared.value.set(9,1)
    piles.clear()
    const {showing,out}=tunnelClock(s)
    tunnelX.forEach((x,i)=>{
      const count=s.prizes[i]
      // The signs wait for the title and its countdown to go.
      signs[i].forEach((sign,n)=>sign.visible=n===count-1&&s.tick>0)
      const winners=s.picks.flatMap((k,j)=>k===i?[j]:[])
      // The crumbs leave with whoever won them.
      if(!(showing&&out&&s.banked[winners[0]]))for(let n=0;n<count;n++){
        const u=n-(count-1)/2
        piles.add(crumb,'#ffbd39',x+u*.53,.45,z+.09,.29,.27,.3,n*.7,i)
      }
      if(!showing)return
      signs[i][count-1].material.color.set(s.banked[winners[0]]?color(s.ants[winners[0]].id):winners.length?'#e48359':'#ffffff')
    })
    if(!showing)for(const row of signs)for(const sign of row)sign.material.color.set('#ffffff')
    if(showing&&out)s.ants.forEach((p,i)=>{
      for(let n=0;n<(s.banked[i]??0);n++){
        const u=n-(s.banked[i]-1)/2,x=Math.sin(p.facing),y=Math.cos(p.facing)
        piles.add(crumb,'#ffbd39',p.x+x*1.05+y*u*.42,p.height+.5+.1*(n%2),p.y+y*1.05-x*u*.42,.25,.23,.26,n*.7,i)
      }
    })
    piles.flush()
  }
}
function title(s:Arena){
  const c=tunnelClock(s as Tunnels)
  return 'Round '+c.round+' of '+plays(s)
}
function hint(s:Arena){
  const {remaining,clash}=tunnelClock(s as Tunnels)
  return (clash?'Clash! ':'')+'Hold ← ↑ →, '+(clash?(remaining/60).toFixed(1):Math.ceil(remaining/60))+' s left. 3 beats 2, 2 beats 1, 1 steals 3'
}
function status(state:Arena,id:string){
  const s=state as Tunnels,i=s.ants.findIndex(p=>p.id===id)
  if(!s.history.length)return 'Same pick scores 0'
  const picks=s.history.map(round=>round[i]||'–')
  return 'Picks '+picks.join(' ')+' +'+s.banked[i]
}
export default {create,title,hint,status,wins:'Most points wins',fixed:true,verb:'',distance:16,at:0,elevation:.7,levels:[0]}
