import { look as light } from './light.ts'
import { ant } from './ant.ts'
import * as T from 'three'
import { size, type Arena } from '../sim/mini.ts'
import { games, type GameId } from '../sim/games.ts'

import { Batch, box, colony, color, meadow, sceneBase } from './art.ts'
import { buttons, devices, aimCamera } from './input.ts'
import { sumoView } from './minigames/sumo.ts'
import { cookieView } from './minigames/cookie.ts'
const views={sumo:sumoView,cookie:cookieView}
export const camera=new T.PerspectiveCamera(42,1,.1,180)
export const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')!,antialias:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.02
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
function resize(){
  renderer.setPixelRatio(Math.min(1.6,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
export const ui = document.querySelector('main')!
export function show(screen:string,html:string){
  if(document.body.dataset.screen!==screen)document.body.dataset.screen=screen
  if(html!==prev || ui.childElementCount===0) {ui.innerHTML=html;prev=html}
}
let prev=''
function create(id:GameId) {
  const {scene}=sceneBase()
  light(scene,.039)
  const backdrop=new T.Group()
  meadow(backdrop)
  backdrop.position.y=-4;backdrop.scale.y=3.8
  scene.add(backdrop)
  const board=views[id](scene), moving=new Batch(scene,768)
  const shadow=new T.CylinderGeometry(1,1,.016,20)
  let angle=0
  const look=new T.Vector3()
  return (s:Arena,zoom:number,seats:number[])=>{
    board(s)
    moving.clear()
    for (const p of s.ants) {
      if(!p.lives||p.respawn)continue
      const fall=p.falling
      const height=p.height
      const k=size(s,p)* (p.dash?1.17:1) * (p.safe && s.tick%8<4?.86:1)
      const walk=p.edge?s.tick*1.35:Math.hypot(p.vx,p.vy)>.1?s.tick*.45:0
      if(!fall){
        moving.add(shadow,'#503728',p.x,-2*p.layer+.026,p.y,.65*k,1,.65*k)
        moving.add(shadow,color(p.id),p.x,-2*p.layer+.04,p.y,.6*k,1,.6*k)
      }
      ant(moving,p.id,p.x,height+.055,p.y,p.facing,k,walk,p.gear,false,s.tick/60,fall?height*2:p.stun>12?p.stun*.13:0)
      if(p.dash)for(let i=1;i<5;i++)moving.add(box,'#fff2c8',p.x-p.vx*i*.025,.26,p.y-p.vy*i*.025,.19,.15,.36,0,p.facing)
    }
    let shake=0
    for (const e of s.effects.slice(-60)){
      const u=(s.tick-e.tick)/25
      if(e.kind!=='crumb')shake=Math.max(shake,(1-u)**3)
      for(let i=0;i<9;i++)moving.add(box,i%2?'#ffbd4d':'#fff6c6',e.x+Math.sin(i*7)*u*2,
        1.7*Math.sin(u*Math.PI)-e.layer*2+.2,e.y+Math.cos(i*7)*u*2,.18*(1-u),.18*(1-u),.21*(1-u),u*4,i,u*6)
    }
    moving.flush()
    const local=s.ants.filter(a=>seats[+a.id])
    const me=local[0]
    const direction=me&&s.ants.filter(p=>p!==me&&p.lives&&!p.respawn)
      .sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0]
    if(local.length===1&&me.lives&&!me.respawn){
      const rival=direction??{x:0,y:0}
      const desired=Math.atan2(me.x-rival.x,me.y-rival.y)
      const delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle))
      if(!s.tick)angle=desired
      else if(Math.hypot(me.x-rival.x,me.y-rival.y)>2.6)
        angle+=Math.min(.033,Math.max(-.033,delta*.036))
      const offset=6.3*zoom*Math.max(1,1/camera.aspect)
      const h=-2*me.layer
      camera.position.set(me.x+Math.sin(angle)*offset,h+offset*(id==='sumo'?.66:.9),me.y+Math.cos(angle)*offset)
      look.set(me.x-Math.sin(angle)*2.6,h+.15,me.y-Math.cos(angle)*2.6)
    }else{
      angle=0
      const distance=(id==='sumo'?20:23)*Math.max(1,1.5/camera.aspect)*zoom
      camera.position.set(0,distance*.58,distance*.815)
      look.set(0,id==='sumo'?.12:-.76,0)
    }
    aimCamera(angle)
    camera.lookAt(look)
    camera.position.x+=shake*.095*Math.sin(s.tick*4)
    renderer.render(scene,camera)
  }
}
const cache:Partial<Record<GameId,ReturnType<typeof create>>>={}
export function drawDuel(id:GameId,s:Arena,seats:number[],intro=0,ended=false,zoom=1,overlay=true) {
  const view=cache[id]??=create(id)
  view(s,zoom,seats)
  if(!overlay)return
  const game=games[id], verb=id==='sumo'?'Dash':'Hop'
  const row=s.ants.map((p,i)=>`<div class="${['tl','tr','bl','br'][i]}"><b class="big" style="color:${color(p.id)}">${colony[+p.id]} ${seats[+p.id]?devices[seats[+p.id]]:''}</b>
    <div class="lives">${'<i></i>'.repeat(p.lives)}${'<i class="lost"></i>'.repeat(p.initial-p.lives)}</div></div>`).join('')
  const keys=s.ants.filter(p=>seats[+p.id]).map(p=>buttons[seats[+p.id]]).join(' / ')
  const winner=game.result(s).ranking[0]
  show(ended?'result':intro?'brief':'duel',row+(ended?`<h2 class="tc">${colony[+winner]} wins</h2>`:
    intro?`<div class="tc"><h2>${game.name}</h2><p class="big">${game.howTo} ${keys}</p><b>${Math.ceil(intro/60)}</b></div>`:
    `<h2 class="tc">${Math.ceil(game.seconds-s.tick/60)}</h2><div class="bc big">${keys?keys+' · '+verb:''}</div>`))
}
