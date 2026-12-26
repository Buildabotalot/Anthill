// Display ants in the lobby, pre-battle line-up and rotating field guide.
import { speciesKeys } from '../sim/species.ts'
import { contactShadows } from './contact.ts'
import { speciesOf } from './art.ts'
import * as T from 'three'
import { ant } from './ant.ts'
import { ball, Batch, box, meadow, pebble, sceneBase, tube } from './art.ts'
import { camera, renderer } from './arena.ts'
import { planar, soil } from './terrain.ts'
import { look } from './light.ts'
import type { Army } from '../sim/world.ts'

const {scene,sun}=sceneBase()
sun.position.set(-16,17,-9)
const ground=new T.Group()
meadow(ground)
scene.add(ground)
look(scene)
const b=new Batch(scene,3800)
const shade=contactShadows(scene,10)
const fill=new T.DirectionalLight(0xd8eeff,1.15)
fill.position.set(3,4,6)
scene.add(fill)
const soilHeight=()=>-.015
const dirt=new T.Mesh(planar(new T.CircleGeometry(11,64).rotateX(-Math.PI/2)),soil)
dirt.position.y=-.015
dirt.receiveShadow=true
scene.add(dirt)
const aim=(y:number,z:number,at:number)=>{
  camera.position.set(0,y,z*Math.max(1,1.55/camera.aspect))
  camera.lookAt(0,at,0)
  b.flush();renderer.render(scene,camera)
}
export function lobby(count:number){
  shade.clear();b.clear();ground.position.y=-1.6;dirt.visible=false
  b.add(tube,'#6d4a2f',0,-.33,0,.34,15,.34,0,0,Math.PI/2)
  b.add(tube,'#7d5838',5.6,.1,-.5,.12,2.4,.12,.4,0,-.7)
  for(let i=0;i<60;i++)b.add(pebble,i%2?'#5a3b24':'#8b6340',-7+i*.24,-.05+.05*Math.sin(i*7),.22*Math.sin(i*3),.1,.03,.05,0,i)
  for(let i=0;i<count;i++)ant(b,speciesOf(String(i)),(i-(count-1)/2)*2.6,0,0,.5-i*.1,.62,i*.9,'',true,i)
  aim(1.35,9.4,.62)
}
export function faceoff(armies:Army[],t:number){
  shade.clear();b.clear();ground.position.y=-.2;dirt.visible=true
  for(let i=0;i<160;i++)b.add(pebble,['#8a5a36','#a06b41','#75492b'][i%3],Math.sin(i*12.9)*9,-.015,Math.cos(i*7.7)*6-1,.05+(i%7)*.025,.05,.07,0,i)
  armies.forEach((a,j)=>{
    const side=j%2?1:-1,z=j>=2?-2:0
    ant(b,speciesOf(a.id),side*1.75,0,z,-side*1.45,.9,.6,'',true,t)
    for(let i=0;i<Math.min(6,a.troops.length);i++)
      ant(b,speciesOf(a.id),side*(3.5+i%3*1.25),0,z-1.2-Math.floor(i/3)*1.3,-side*1.5,.55,i)
    if(a.item!==-1){
      b.add(ball,'#f5b53a',side*2,.2,1.55,.2,.19,.2)
      b.add(box,'#5d3b22',side*1.72,.1,1.62,.28,.05,.5,.1,.4,.12)
    }
  })
  aim(1.25,8.4,.73)
}

// The end of a match: the winner up front, the others behind it in order, and petals coming down.
export function podium(ranking:string[],t:number){
  shade.clear();b.clear();ground.position.y=-.2;dirt.visible=true
  for(let i=0;i<160;i++)b.add(pebble,['#8a5a36','#a06b41','#75492b'][i%3],Math.sin(i*12.9)*9,-.015,Math.cos(i*7.7)*6-1,.05+(i%7)*.025,.05,.07,0,i)
  ranking.forEach((id,i)=>{
    const k=i?.62:1.15,x=[0,3.2,-3.2,5.6][i],z=i?-2.6-i*.2:.4,way=i?-x*.09:.45
    ant(b,speciesOf(id),x,0,z,way,k,.6,'',true,t+i)
    shade.add(x,z,way,k*1.5,soilHeight)
  })
  for(let i=0;i<70;i++){
    const speed=.5+(i%5)*.09,y=6-(t*speed+i*.37)%6.4,drift=Math.sin(t*.9+i*2.1)*.35
    if(y>-.05)b.add(pebble,['#fff4cf','#ffd9e3','#f7c948'][i%3],Math.sin(i*7.3)*6.5+drift,y,Math.cos(i*4.1)*3.2-.8,.075,.012,.055,t*1.3+i,i,t+i)
  }
  aim(1.5,8.6,.95)
}

export function showcase(position:number,angle:number,gear:string[],caste:number,t:number,guide:boolean,zoom:number){
  shade.clear();b.clear();ground.position.y=-.4;dirt.visible=true
  const orbit=guide?1.05-angle:0
  const rail=(offset:number,kit:string)=>{
    for(let i=Math.floor(position)-2;i<=Math.ceil(position)+2;i++){
      const side=i-position,d=Math.abs(side)
      if(d>(guide?.999:1.98))continue
      const key=speciesKeys[(i%speciesKeys.length+speciesKeys.length)%speciesKeys.length]
      // The flanking ants make room for the two castes crossing the foreground.
      const wing=guide?0:Math.min(1,d)*Math.sign(side)
      const along=side*(guide?7.8:4.6)+offset*(1-Math.abs(wing))+wing*Math.abs(offset)-(guide?0:.25)
      const x=along*Math.cos(orbit),z=-along*Math.sin(orbit)-(guide?0:Math.min(1,d*d)*2.8)
      const k=kit?1.24:.96-(guide?0:.11*Math.min(1,d))
      const pose=guide?1.05:angle
      ant(b,key,x,0,z,pose,k,.5,kit,!kit,t)
      shade.add(x,z,pose,k*(kit?1:1.5),soilHeight)
    }
  }
  let leaf=0
  for(let i=Math.floor(caste);i<=Math.ceil(caste);i++){
    const kit=gear[(i%gear.length+gear.length)%gear.length]
    const distance=i-caste
    if(kit==='leaf')leaf=1-Math.abs(distance)
    rail(distance*9,kit)
  }
  if(!guide){aim(1.15,6.6,.28);return}
  // Orbit the lens so all six feet stay planted while the light moves across the shell.
  const distance=(6.4+1.5*leaf)*Math.max(1,1.5/camera.aspect)/zoom
  camera.position.set(Math.sin(1.05-angle)*distance,1.65,Math.cos(1.05-angle)*distance)
  camera.lookAt(0,.22,0)
  b.flush();renderer.render(scene,camera)
}
