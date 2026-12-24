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
  b.clear();ground.position.y=-1.6;dirt.visible=false
  b.add(tube,'#6d4a2f',0,-.33,0,.34,15,.34,0,0,Math.PI/2)
  b.add(tube,'#7d5838',5.6,.1,-.5,.12,2.4,.12,.4,0,-.7)
  for(let i=0;i<60;i++)b.add(pebble,i%2?'#5a3b24':'#8b6340',-7+i*.24,-.05+.05*Math.sin(i*7),.22*Math.sin(i*3),.1,.03,.05,0,i)
  for(let i=0;i<count;i++)ant(b,speciesOf(String(i)),(i-(count-1)/2)*2.6,0,0,.5-i*.1,.62,i*.9,'',true,i)
  aim(1.35,9.4,.62)
}
export function faceoff(armies:Army[],t:number){
  b.clear();ground.position.y=-.2;dirt.visible=true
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

import { speciesKeys } from '../sim/species.ts'
export function showcase(index:number,angle:number,gear:string,t:number){
  b.clear();ground.position.y=-.4;dirt.visible=true
  for(const side of [-1,0,1]){
    const key=speciesKeys[(index+side+speciesKeys.length)%speciesKeys.length]
    ant(b,key,side?side*4.6:-.25,0,side?-2.8:0,angle,gear?1.24:side?.85:.96,.5,gear,!gear,t)
  }
  aim(1.15,6.6,.28)
}
