// Shared camera, ant renderer and HUD for all duel arenas.
import { present } from './motion.ts'
import { speciesOf } from './art.ts'
import { rollPose } from './roll.ts'
import { look as light } from './light.ts'
import { ant } from './ant.ts'
import * as T from 'three'
import { size, type Arena } from '../sim/mini.ts'
import { games, type GameId } from '../sim/games.ts'

import { Batch, box, pebble, colony, color, meadow, sceneBase } from './art.ts'
import { buttons, devices, aimCamera } from './input.ts'
interface Visuals {
  create:(scene:T.Scene)=>(s:Arena,camera:T.PerspectiveCamera)=>void
  verb:string
  elevation:number
  distance:number
  at:number
  levels:number[]
}
const loaders=import.meta.glob<{default:Visuals}>('./minigames/*.ts')
export const camera=new T.PerspectiveCamera(42,1,.1,180)
export const renderer=new T.WebGLRenderer({canvas:document.querySelector('canvas')!,antialias:true})
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.02
const gl=renderer.getContext()
const info=gl.getExtension('WEBGL_debug_renderer_info')
export const software=!!info&&/swiftshader|llvmpipe/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))
renderer.shadowMap.enabled=!software
renderer.shadowMap.type=T.PCFShadowMap
function resize(){
  renderer.setPixelRatio(software?.7:Math.min(1.4,devicePixelRatio))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
export const ui = document.querySelector('main')!
export function show(screen:string,html:string){
  present(ui,screen,html)
}
function create(spec:Visuals) {
  const {scene}=sceneBase()
  light(scene,.039)
  const backdrop=new T.Group()
  meadow(backdrop)
  backdrop.position.y=-4;backdrop.scale.y=2.5
  scene.add(backdrop)
  const board=spec.create(scene), moving=new Batch(scene,768)
  const shadow=new T.CylinderGeometry(1,1,.016,20)
  let angle=0
  const look=new T.Vector3(), body=new T.Matrix4()
  return (s:Arena,zoom:number,seats:number[],winner:string,celebrate:number)=>{
    moving.clear()
    for (const p of s.ants) {
      if(!p.lives||p.respawn)continue
      const fall=p.falling
      const height=p.height
      const k=size(s,p)* (p.dash?1.17:1) * (p.safe && s.tick%8<4?.86:1)
      const walk=p.edge?s.tick*1.35:Math.hypot(p.vx,p.vy)>.1?s.tick*.45:0
      if(!fall){
        moving.add(shadow,'#503728',p.x,spec.levels[p.layer]+.026,p.y,.65*k,1,.65*k)
        moving.add(shadow,color(p.id),p.x,spec.levels[p.layer]+.04,p.y,.6*k,1,.6*k)
      }
      const pose=rollPose(s.tick-p.rollStart,k)
      moving.transform=body.makeRotationY(p.facing).setPosition(p.x,height+.055,p.y)
      ant(moving,speciesOf(p.id),pose.x,pose.y,0,0,k,walk,p.gear,false,s.tick/60,pose.angle)
      moving.transform=null
      if(p.dash)for(let i=1;i<5;i++)moving.add(box,'#fff2c8',p.x-p.vx*i*.025,.26,p.y-p.vy*i*.025,.19,.15,.36,0,p.facing)
    }
    let shake=0
    for (const e of s.effects.slice(-60)){
      const u=(s.tick-e.tick)/25
      if(e.kind!=='crumb')shake=Math.max(shake,(1-u)**3)
      for(let i=0;i<9;i++)moving.add(pebble,i%2?'#ffbd4d':'#fff6c6',e.x+Math.sin(i*7)*u*2,
        1.7*Math.sin(u*Math.PI)+spec.levels[e.layer]+.2,e.y+Math.cos(i*7)*u*2,.18*(1-u),.18*(1-u),.21*(1-u),u*4,i,u*6)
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
      const h=spec.levels[me.layer]
      camera.position.set(me.x+Math.sin(angle)*offset,h+offset*(spec.elevation),me.y+Math.cos(angle)*offset)
      look.set(me.x-Math.sin(angle)*2.6,h+.15,me.y-Math.cos(angle)*2.6)
    }else{
      angle=0
      const distance=(spec.distance)*Math.max(1,1.5/camera.aspect)*zoom
      camera.position.set(0,distance*.58,distance*.815)
      look.set(0,spec.at,0)
    }
    backdrop.rotation.y=angle
    aimCamera(angle)
    camera.lookAt(look)
    // Back up along the viewing axis until every living ant and its legs
    // fit inside the safe part of the frustum, including on narrow screens.
    if(zoom===1&&s.ants.length>2){
      camera.updateMatrixWorld()
      const tan=Math.tan(camera.fov*Math.PI/360)
      let extra=0
      const center=new T.Vector3()
      for(const p of s.ants){
        if(!p.lives||p.respawn)continue
        center.set(p.x,p.height+.5,p.y).applyMatrix4(camera.matrixWorldInverse)
        const margin=1.45*size(s,p)
        extra=Math.max(extra,center.z+(Math.abs(center.x)+margin)/(tan*camera.aspect*.9),
          center.z+(Math.abs(center.y)+margin)/(tan*.84))
      }
      camera.translateZ(extra)
    }
    const hero=s.ants.find(p=>p.id===winner)
    if(hero&&celebrate>0){
      const h=hero.height+.55
      const a=hero.facing+.72
      const close=new T.Vector3(hero.x+4.4*Math.sin(a),h+1.2,hero.y+4.4*Math.cos(a))
      camera.position.lerp(close,celebrate)
      camera.lookAt(look.lerp(new T.Vector3(hero.x,h,hero.y),celebrate))
    }
    camera.position.x+=shake*.095*Math.sin(s.tick*4)
    board(s,camera)
    renderer.render(scene,camera)
  }
}
const cache:Partial<Record<GameId,{render:ReturnType<typeof create>;verb:string}>>={}
const loading=new Set<GameId>()
export function prepare(id:GameId) {
  if(loading.has(id))return
  loading.add(id)
  void loaders['./minigames/'+id+'.ts']().then(({default:spec})=>{
    cache[id]={render:create(spec),verb:spec.verb}
  })
}
export function drawDuel(id:GameId,s:Arena,seats:number[],intro=0,ended=false,zoom=1,overlay=true,names:string[]=[],celebrate=0) {
  const view=cache[id]
  if(!view){prepare(id);return}
  const winner=ended?games[id].result(s).ranking[0]:''
  view.render(s,zoom,seats,winner,celebrate)
  if(!overlay)return
  const game=games[id], verb=view.verb
  const label=(key:string)=>names[+key]||colony[+key]
  const ordered=[...s.ants].sort((a,b)=>Number(!!seats[+b.id])-Number(!!seats[+a.id]))
  const row=ordered.map((p,i)=>`<div class="${['tl','tr','bl','br'][i]}"><b class="big" style="color:${color(p.id)}">${label(p.id)} ${!names.length&&seats[+p.id]?devices[seats[+p.id]]:''}</b>
    ${s.scores ? '<div class="big">'+Number(s.scores[p.id].toFixed(2))+'</div>' : `<div class="lives">${'<i></i>'.repeat(p.lives)}${'<i class="lost"></i>'.repeat(p.initial-p.lives)}</div>`}</div>`).join('')
  const keys=!verb?'':s.ants.filter(p=>seats[+p.id]).map(p=>buttons[seats[+p.id]]).join(' ')
  show(ended?'result':intro?'brief':'duel',row+(ended?`<h2 class="tc">${label(winner)} wins</h2>`:
    intro?`<div class="tc"><h2>${game.name}</h2><p class="big">${game.howTo} ${keys}</p><b>${Math.ceil(intro/60)}</b></div>`:
    `<h2 class="tc">${s.tick>=game.seconds*60?"Sudden death":Math.ceil(game.seconds-s.tick/60)}</h2><div class="bc big">${keys?keys+' '+verb:''}</div>`))
}
