// Shared camera, ant renderer and HUD for all duel arenas.
import './faceoff.css'
import { present } from './motion.ts'
import { speciesOf } from './art.ts'
import { look as light } from './light.ts'
import { ant } from './ant.ts'
import * as T from 'three'
import { size, type Arena } from '../sim/mini.ts'
import { games, type GameId } from '../sim/games.ts'

import { flake } from './crumb.ts'
import { Batch, colony, color, meadow, sceneBase } from './art.ts'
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
// Behind the far lip of the cap or a cookie tile, keep the falling ant
// visible in its colony color. Test against the board before drawing ants.
function fallingBody(scene:T.Scene){
  const silhouette=new T.Group(),body=new Batch(scene,8)
  scene.add(silhouette)
  silhouette.renderOrder=1;body.group.renderOrder=2
  const tint=new T.MeshBasicMaterial({depthFunc:T.GreaterDepth,depthWrite:false})
  const copies=new Map<T.BufferGeometry,T.InstancedMesh>()
  return {
    body,
    hide(){silhouette.visible=body.group.visible=false},
    show(id:string){
      silhouette.visible=body.group.visible=true
      tint.color.set(color(id)).multiplyScalar(.2)
      body.flush()
      for(const [geo,{mesh,n}] of body.bins){
        let copy=copies.get(geo)
        if(!copy){
          copy=new T.InstancedMesh(geo,tint,mesh.instanceMatrix.count)
          copy.frustumCulled=false
          copies.set(geo,copy);silhouette.add(copy)
        }
        copy.instanceMatrix=mesh.instanceMatrix
        copy.count=n
      }
    }
  }
}
function create(spec:Visuals) {
  const {scene}=sceneBase()
  light(scene,.039)
  const backdrop=new T.Group()
  meadow(backdrop)
  backdrop.position.y=-4;backdrop.scale.y=2.5
  scene.add(backdrop)
  const board=spec.create(scene), moving=new Batch(scene,768)
  moving.group.renderOrder=2
  const falling=new Map<string,ReturnType<typeof fallingBody>>()
  const shadow=new T.CylinderGeometry(1,1,.016,20)
  let angle=0,clearance=0,near=0,lastTick=-1
  const look=new T.Vector3(),offset=new T.Vector3(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0),tilt=new T.Quaternion()
  return (s:Arena,zoom:number,seats:number[],winner:string,celebrate:number)=>{
    moving.clear()
    for(const model of falling.values())model.hide()
    for (const p of s.ants) {
      if(!p.lives||p.respawn)continue
      const fall=p.falling
      const height=p.height
      const k=size(s,p)
      const walk=p.edge||fall?s.tick*1.35:Math.hypot(p.vx,p.vy)>.1?s.tick*.45:0
      if(!fall&&!p.edge){
        moving.add(shadow,'#503728',p.x,spec.levels[p.layer]+.026,p.y,.65*k,1,.65*k)
        moving.add(shadow,p.safe&&s.tick%10<5?'#fff6c6':color(p.id),p.x,spec.levels[p.layer]+.04,p.y,.6*k,1,.6*k)
      }
      // Rotate about the thorax, keeping the feet clear during a roll.
      // When hanging by the rim the legs reach down instead.
      rotation.setFromAxisAngle(up,p.facing)
      if(p.tilt)rotation.premultiply(tilt.copy(p.tilt))
      const pivot=.46*k
      offset.set(0,pivot,0).applyQuaternion(rotation)
      const lean=1-offset.y/pivot
      const lift=fall||p.edge?-.12*Math.min(1,lean*6):.58*lean*(2-lean)
      let model
      if(fall){
        model=falling.get(p.id)
        if(!model){model=fallingBody(scene);falling.set(p.id,model)}
        model.body.clear()
      }
      ant(model?.body??moving,speciesOf(p.id),p.x-offset.x,height+.055+pivot-offset.y+k*lift,p.y-offset.z,
        rotation,k,walk,p.gear,false,s.tick/60)
      model?.show(p.id)
      if(p.dash&&!fall)for(let i=1;i<=8;i++){
        const side=.12*Math.sin(i*4+s.tick*.5),r=.105-i*.009
        moving.add(flake,i%2?'#ffdfa4':'#fff4d1',
          p.x-p.vx*i*.013+side*Math.cos(p.facing),height+.08+i*.026,
          p.y-p.vy*i*.013-side*Math.sin(p.facing),r,r*.66,r*1.8,i,p.facing)
      }
    }
    let shake=0
    for (const e of s.effects.slice(-60)){
      const u=(s.tick-e.tick)/25
      if(e.kind!=='crumb')shake=Math.max(shake,(1-u)**3)
      for(let i=0;i<9;i++){
        const angle=i*2.4+e.tick,spread=u*(.9+(i%4)*.45)
        const radius=(.075+.035*(i%3))*(1-u)
        const lift=(e.kind==='crumb'?2.4:5.5)+1.8*Math.cos(i)
        const y=spec.levels[e.layer]+.12+u*(lift-6*u)-(e.kind==='fall'?3.45:0)
        const tint=e.kind==='crumb'?(i%3?'#df973a':'#683b28'):(i%2?'#ffbd4d':'#fff6c6')
        moving.add(flake,tint,e.x+Math.sin(angle)*spread,y,e.y+Math.cos(angle)*spread,
          radius,radius*.65,radius*1.3,u*4,i,u*6)
      }
    }
    moving.flush()
    const elapsed=Math.min(4,Math.max(0,s.tick-lastTick))
    lastTick=s.tick
    const local=s.ants.filter(a=>seats[+a.id])
    const me=local[0]
    const direction=me&&s.ants.filter(p=>p!==me&&p.lives&&!p.respawn)
      .sort((a,b)=>Math.hypot(a.x-me.x,a.y-me.y)-Math.hypot(b.x-me.x,b.y-me.y))[0]
    if(local.length===1&&me.lives&&!me.respawn){
      const rival=direction??{x:0,y:0}
      // Move to the shoulder as a rival closes in. Straight behind, the
      // local ant obscures its opponent exactly when the hit connects.
      const gap=Math.hypot(me.x-rival.x,me.y-rival.y)
      const target=direction?T.MathUtils.smoothstep(6-gap,0,4.5):0
      near=s.tick?T.MathUtils.lerp(near,target,1-Math.exp(-.14*elapsed)):target
      const desired=Math.atan2(me.x-rival.x,me.y-rival.y)+.65*near
      const delta=Math.atan2(Math.sin(desired-angle),Math.cos(desired-angle))
      if(!s.tick)angle=desired
      else if(gap>2.6||Math.abs(delta)<1.1)
        angle+=T.MathUtils.clamp(delta*(1-Math.exp(-.06*elapsed)),-.033*elapsed,.033*elapsed)
      const offset=6.3*zoom*Math.max(1,1/camera.aspect)
      const h=spec.levels[me.layer]
      camera.position.set(me.x+Math.sin(angle)*offset,h+offset*(spec.elevation+.22*near),me.y+Math.cos(angle)*offset)
      const ahead=2.6-.85*near
      look.set(me.x-Math.sin(angle)*ahead,h+.15,me.y-Math.cos(angle)*ahead)
    }else{
      angle=near=0
      const distance=(spec.distance)*Math.max(1,1.5/camera.aspect)*zoom
      camera.position.set(0,distance*.58,distance*.815)
      look.set(0,spec.at,0)
    }
    backdrop.rotation.y=angle
    aimCamera(angle)
    camera.lookAt(look)
    // Back up along the viewing axis until every living ant and its legs
    // fit inside the safe part of the frustum, including on narrow screens.
    if(zoom===1){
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
      // Fit a fast-moving ant immediately and ease back after a fall.
      clearance=Math.max(extra,s.tick?clearance*.94**elapsed:0)
      camera.translateZ(clearance)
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
