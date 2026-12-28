import * as T from 'three'
import { Batch,color } from '../art.ts'
import { paper,lump,solo,stony } from '../kit.ts'
import { cleared } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import { end,type Rush } from '../../sim/minigames/crumb.ts'

function create(scene:T.Scene){
  const map=paper(512,512,g=>{
    g.fillStyle='#fbe4bd';g.fillRect(0,0,512,512)
    g.fillStyle='#b9594690'
    for(let i=0;i<512;i+=64){g.fillRect(i,0,32,512);g.fillRect(0,i,512,32)}
    g.strokeStyle='#fff1d0';g.lineWidth=3;g.setLineDash([6,3]);g.strokeRect(6,6,500,500)
  })
  solo(scene,new T.BoxGeometry(20,.25,20),stony('gingham',25,1,.72,1.1,.018,{map}),0,-.13)
  const basket=new T.TorusGeometry(1.55,.17,8,48).rotateX(Math.PI/2)
  const bed=new T.CircleGeometry(1.56,48).rotateX(-Math.PI/2)
  const bread=lump(1,26,.7,2),shade=new T.CircleGeometry(.42,12).rotateX(-Math.PI/2)
  const batch=new Batch(scene,140)
  const toast=(value:number,x:number,h:number,y:number)=>{
    const r=value===3?.57:.38
    batch.add(bread,value===3?'#ffb100':'#a36024',x,h,y,r,r,r,x,y)
    batch.add(bread,value===3?'#fff645':'#ffe69d',x,h+.14,y,r*.84,r*.85,r*.87,x,y)
  }
  return (state:Arena)=>{
    const s=state as Rush
    cleared.value.set(14,1);batch.clear()
    for(const p of s.ants){
      const [x,y]=p.start
      batch.add(bed,'#4c2315',x,.01,y,1,1,1)
      batch.add(basket,color(p.id),x,.1,y,1,1,1)
      if(returnHome(s,p.id)){
        const pulse=1.18+.1*Math.sin(s.tick/6)
        batch.add(basket,'#fff8c0',x,.12,y,pulse,1,pulse)
      }
      s.bags[p.id].forEach((v,i)=>toast(v,p.x,1.1+i*.52,p.y))
    }
    for(const c of s.food){
      batch.add(shade,'#643614',c.x,.015,c.y,1,1,1)
      toast(c.value,c.x,.35+Math.max(0,c.ready-s.tick)*.085,c.y)
    }
    if(s.tick>=end(s)/2-180&&s.tick<end(s)/2)batch.add(basket,'#ffce26',0,.05,0,1,1,1)
    batch.flush()
  }
}
function returnHome(s:Rush,id:string){
  const n=s.bags[id].length
  return n===3||n>0&&(s.tick>=end(s)-300||s.bags[id].includes(3))
}
function status(s:Arena,id:string){
  const n=(s as Rush).bags[id].length
  if(n&&s.tick>=end(s))return n+' unbanked'
  return n+' of 3 carried'+(returnHome(s as Rush,id)?'. Return home!':'')
}
export default {create,status,wins:'Most crumbs brought home wins',verb:'Bump',move:'Run',fixed:true,distance:27,at:0,elevation:.7,levels:[0],backdropZ:-6,
  title:(s:Arena)=>s.tick>=end(s)/2-180&&s.tick<end(s)/2?'Gold in '+Math.ceil((end(s)/2-s.tick)/60):undefined}
