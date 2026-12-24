import { ant } from './ant.ts'
import * as T from 'three'
import { size, type Arena } from '../sim/mini.ts'
import { games, type GameId } from '../sim/games.ts'
import { HOP } from '../sim/minigames/cookie.ts'
import { Batch, badge, box, colony, color, meadow, sceneBase } from './art.ts'
import { buttons, devices } from './input.ts'
import { sumoView } from './minigames/sumo.ts'
import { cookieView } from './minigames/cookie.ts'
const views={sumo:sumoView,cookie:cookieView}
export const camera=new T.PerspectiveCamera(42,1,.1,180)
export const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')!,antialias:true})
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
  const backdrop=new T.Group()
  meadow(backdrop)
  backdrop.position.y=-4
  scene.add(backdrop)
  const board=views[id](scene), moving=new Batch(scene,768)
  const shadow=new T.CylinderGeometry(1,1,.016,20)
  return (s:Arena,zoom:number)=>{
    board(s)
    moving.clear()
    for (const p of s.ants) {
      if(!p.lives && s.tick-p.deadAt>=24 || p.respawn && p.respawn<36)continue
      const fall=p.respawn?((60-p.respawn)/12)**2:0
      const height=-2*p.layer + (p.drop?2*(p.drop/14)**.6:0) + (p.hop?1.28*Math.sin(Math.PI*p.hop/HOP):0) - fall
      const k=size(s,p)* (p.dash?1.17:1) * (p.safe && s.tick%8<4?.86:1)
      const walk=Math.hypot(p.vx,p.vy)>.1?s.tick*.45:0
      if(!fall){
        moving.add(shadow,'#503728',p.x,-2*p.layer+.026,p.y,.65*k,1,.65*k)
        moving.add(shadow,color(p.id),p.x,-2*p.layer+.04,p.y,.6*k,1,.6*k)
      }
      ant(moving,p.id,p.x,height+.055,p.y,p.facing,k,walk,p.gear)
      if(p.dash)for(let i=1;i<5;i++)moving.add(box,'#fff2c8',p.x-p.vx*i*.025,.26,p.y-p.vy*i*.025,.19,.15,.36,0,p.facing)
    }
    let shake=0
    for (const e of s.effects){
      const u=(s.tick-e.tick)/25
      if(e.kind!=='crumb')shake=Math.max(shake,(1-u)**3)
      for(let i=0;i<9;i++)moving.add(box,i%2?'#ffbd4d':'#fff6c6',e.x+Math.sin(i*7)*u*2,
        1.7*Math.sin(u*Math.PI)-e.layer*2+.2,e.y+Math.cos(i*7)*u*2,.18*(1-u),.18*(1-u),.21*(1-u),u*4,i,u*6)
    }
    moving.flush()
    const distance=(id==='sumo'?25:28)*Math.max(1,1/camera.aspect)*zoom
    camera.position.set(shake*.18*Math.sin(s.tick*4),distance*.83,distance*.56)
    camera.lookAt(0,id==='sumo'?.15:-.55,0)
    renderer.render(scene,camera)
  }
}
const cache:Partial<Record<GameId,ReturnType<typeof create>>>={}
export function drawDuel(id:GameId,s:Arena,seats:number[],intro=0,ended=false,zoom=1,overlay=true) {
  const view=cache[id]??=create(id)
  view(s,zoom)
  if(!overlay)return
  const game=games[id], verb=id==='sumo'?'Dash':'Hop'
  const row=s.ants.map(p=>`<div class="life ${p.lives?'':'out'}" style="--c:${color(p.id)}">${badge(p.id)}
    <div><b>${colony[+p.id]}</b> · ${devices[seats[+p.id]]}<div class="pips">${'<i></i>'.repeat(p.lives)}${'<i class="lost"></i>'.repeat(p.initial-p.lives)}</div></div>
    <strong>${p.lives}</strong></div>`).join('')
  const instructions=s.ants.filter(p=>seats[+p.id]).map(p=>`${badge(p.id)} ${devices[seats[+p.id]]} + <kbd>${buttons[seats[+p.id]]}</kbd>`).join(' &nbsp; ')
  const winner=game.result(s).ranking[0]
  show(ended?'result':intro?'brief':'duel',`<div class="hud">${row}</div><div class="clock">${Math.ceil(game.seconds-s.tick/60)}</div>
    ${ended?`<section class="card center"><small>Duel winner</small><h2>${badge(winner)} ${colony[+winner]}</h2></section>`:
    intro?`<section class="card center"><small>Survive · ${Math.ceil(intro/60)}</small><h2>${game.name}</h2><p>${game.howTo}</p><strong>${verb}</strong> &nbsp; ${instructions}</section>`:
    `<div class="hint">${game.name} &nbsp; / &nbsp; ${instructions?verb+' '+instructions:'Bot duel'}</div>`}
    `)
}
