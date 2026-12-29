// Shared camera, ant renderer and HUD for all duel arenas.
import './faceoff.css'
import { trackCap } from './duelPointer.ts'
import { duelResult } from './duelResult.ts'
import { categoryControls } from './categories.ts'
import { present } from './motion.ts'
import { speciesOf } from './art.ts'
import { look as light } from './light.ts'
import { ant } from './ant.ts'
import { contactShadows } from './contact.ts'
import * as T from 'three'
import { surface } from '../sim/minigames/rock.ts'
import { size, type Arena } from '../sim/mini.ts'
import { clock } from '../sim/wild.ts'
import { games, type GameId } from '../sim/games.ts'

import { recoil } from './impact.ts'
import { flake } from './crumb.ts'
import { behind } from './hills/behind.ts'
import { Batch, colony, color, meadow, sceneBase } from './art.ts'
import { alone, buttons, devices, aimCamera } from './input.ts'
import { itemEffect } from '../sim/content.ts'
import { dots } from './marches.ts'
interface Visuals {
  create:(scene:T.Scene)=>(s:Arena,camera:T.PerspectiveCamera)=>void
  side?:boolean
  pond?:boolean
  floor?:(z:number)=>number
  fixed?:boolean
  flick?:boolean
  backdropZ?:number
  title?:(s:Arena,label:(id:string)=>string)=>string
  hint?:(s:Arena)=>string
  status?:(s:Arena,id:string,ended:boolean)=>string
  verb:string
  // What the stick or the direction keys do, in games where you move.
  move?:string
  // What decides it, in games that count points: "Longest jump wins".
  wins?:string
  // Set when only your best try counts, not the total.
  best?:boolean
  // How many tries you get, in games where bringing more ants gives you more of them.
  tries?:(s:Arena,id:string)=>[number,string]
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
// Allocate the full yard buffer at load. A resize keeps the current
// budget instead of forcing a second reallocation on the next frame.
renderer.setPixelRatio(software?.7:Math.min(2,devicePixelRatio))
function resize(){
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
resize()
addEventListener('resize',resize)
export const ui = document.querySelector('main')!
export function show(screen:string,html:string){
  if(screen==='room'&&html.includes('data-cmd="launch"'))
    html+='<div class="bc big row room-fights">'+categoryControls()+'</div>'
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
function create(spec:Visuals,id:GameId){
  const {scene,sun}=sceneBase(),from=sun.position.clone()
  light(scene,.039)
  const backdrop=new T.Group()
  backdrop.position.set(0,-4,spec.backdropZ??0)
  scene.add(backdrop)
  // Duels from the board are fought at the hill they're about. Practice has the meadow. Says if anything changed.
  let grass:T.Group|undefined
  const lawn=()=>{const g=new T.Group();g.scale.y=2.5;meadow(g,false,true);return g}
  const place=(hill:string)=>{
    if(spec.side)return false
    const next=hill?behind(hill,spec.pond):grass??=lawn()
    // The arenas share the hills, so another one may have taken this one since.
    if(next.parent===backdrop)return false
    backdrop.clear();backdrop.add(next)
    return true
  }
  const board=spec.create(scene), moving=new Batch(scene,768)
  moving.group.renderOrder=2
  const falling=new Map<string,ReturnType<typeof fallingBody>>()
  // The brown floor, the cap's red rim and piles of bread can hide the red shell. A light
  // pointer with a dark edge follows the player above the clutter.
  const pointers=new Map<string,T.Group>()
  const markLocal=id==='scent'||id==='pincer'||id==='hot'||id==='sap'||id==='sumo'||id==='cookie'||id==='twig'||id==='crumb'
  function pointer(key:string){
    let mark=pointers.get(key)
    if(mark)return mark
    mark=new T.Group()
    const shape=new T.ConeGeometry(.4,.62,4).rotateZ(Math.PI)
    for(const [i,tint] of ['#fffbee',color(key)].entries()){
      const tip=new T.Mesh(shape,new T.MeshBasicMaterial({color:tint,transparent:true,depthTest:false,depthWrite:false}))
      tip.renderOrder=5+i
      if(i)tip.scale.setScalar(.69)
      mark.add(tip)
    }
    pointers.set(key,mark)
    scene.add(mark)
    return mark
  }
  // A ring in the colony's color, and the same soft shade under every ant as in the yard.
  // The cream edge is for a red ant on the red rim of the cap, or on brown toast.
  const ring=new T.RingGeometry(.88,1,48).rotateX(-Math.PI/2),edge=new T.RingGeometry(.99,1.08,48).rotateX(-Math.PI/2),shade=contactShadows(scene,4)
  const look=new T.Vector3(),offset=new T.Vector3(),rotation=new T.Quaternion(),up=new T.Vector3(0,1,0),tilt=new T.Quaternion()
  const slope=new T.Quaternion(),normal=new T.Vector3(),footing=new T.Matrix4()
  const render=(s:Arena,seats:number[])=>{
    if(s.rock)slope.setFromUnitVectors(up,normal.set(s.rock.x,1,s.rock.z).normalize())
    else slope.identity()
    moving.clear();shade.clear()
    for(const model of falling.values())model.hide()
    for(const mark of pointers.values())mark.visible=false
    for (const p of s.ants) {
      if((!p.lives||p.respawn)&&!p.landed&&!(p.offAt!==undefined&&p.stun))continue
      const fall=p.falling||!!p.landed
      const height=p.height
      if(markLocal&&seats[+p.id]&&!fall&&p.offAt===undefined){
        const mark=pointer(p.id)
        mark.visible=true
        mark.position.set(p.x,height+(id==='crumb'?2.95:2.3),p.y)
      }
      const k=size(s,p)*(spec.side?1.5:1)
      const walk=p.landed?0:p.edge||fall?s.tick*1.35:Math.hypot(p.vx,p.vy)>.1?s.tick*.45:0
      if(spec.side){
        moving.add(ring,color(p.id),p.x,p.height+.68,p.y-1,1.45,1,1.45,Math.PI/2)
      }else if(!fall&&!p.edge&&p.height>-.15&&!(spec.floor&&p.offAt!==undefined)){
        const ground=s.rock?surface(s.rock,p.x,p.y):spec.floor?.(p.y)??spec.levels[p.layer]
        moving.transform=footing.makeRotationFromQuaternion(slope).setPosition(p.x,ground,p.y)
        moving.add(ring,p.safe&&s.tick%10<5?'#fff6c6':color(p.id),0,.04,0,.72*k,1,.72*k)
        moving.add(edge,'#fffbee',0,.038,0,.72*k,1,.72*k)
        moving.transform=null
        shade.add(p.x,p.y,p.facing,k,s.rock?(x,z)=>surface(s.rock!,x,z):(_,z)=>spec.floor?.(z)??spec.levels[p.layer])
      }else if(p.landed)shade.add(p.x,p.y,p.facing,k,()=>-3.94)
      // Rotate about the thorax, keeping the feet clear during a roll.
      // When hanging by the rim the legs reach down instead.
      rotation.setFromAxisAngle(up,p.facing)
      if(!fall)rotation.premultiply(slope)
      if(p.tilt||p.landed)rotation.premultiply(tilt.copy(p.landed??p.tilt!))
      // A glancing blow flexes the legs. Heavy blows already rotate in Rapier.
      const kick=!fall&&recoil(s,p.id)
      if(kick&&!p.tilt){
        const {dx,dz}=kick.hit
        rotation.premultiply(tilt.setFromAxisAngle(normal.set(dz,0,-dx),.51*kick.amount))
      }
      const pivot=.46*k
      offset.set(0,pivot,0).applyQuaternion(rotation)
      const lean=1-offset.y/pivot
      const lift=p.landed?0:fall||p.edge?-.12*Math.min(1,lean*6):.58*lean*(2-lean)
      const bounce=kick&&p.roll?.36*kick.amount**2:0
      let model
      if(fall){
        model=falling.get(p.id)
        if(!model){model=fallingBody(scene);falling.set(p.id,model)}
        model.body.clear()
      }
      ant(model?.body??moving,speciesOf(p.id),p.x-offset.x,height+.055+pivot-offset.y+k*(lift+bounce),p.y-offset.z,
        rotation,k,walk,p.gear,false,s.tick/60)
      model?.show(p.id)
      if(p.dash&&!fall)for(let i=1;i<=8;i++){
        const side=.12*Math.sin(i*4+s.tick*.5),r=.105-i*.009
        moving.add(flake,i%2?'#ffdfa4':'#fff4d1',
          p.x-p.vx*i*.013+side*Math.cos(p.facing),height+.08+i*.026,
          p.y-p.vy*i*.013-side*Math.sin(p.facing),r,r*.66,r*1.8,i,p.facing)
      }
    }
    // At most 12 flakes per event + 8 dash flecks per ant fit the 768-instance batch.
    for (const e of s.effects.slice(-60)){
      if(e.kind==='hit'){
        const f=e.strength,u=(s.tick-e.tick)/(10+15*f)
        if(u>=1)continue
        // A cone of fragments follows each side of the collision from the contact point.
        for(let i=0;i<2+Math.floor(10*f);i++){
          const angle=i*2.4+e.tick,side=Math.sin(angle)*1.25
          const spread=(.09+u*(.55+2.9*f))*(.68+.35*Math.cos(angle))
          const x=e.x+(e.dx-e.dz*side)*spread,z=e.y+(e.dz+e.dx*side)*spread
          const y=e.height+u*((1.2+f*4.6)*(.8+.36*Math.cos(i))-u*(2.2+4*f))
          const r=(.045+f*.12)*(1-u)*(.7+.21*(i%3))
          const tint=i%3===0?'#6b371e':i%3===1?'#ffaf32':'#fff4c7'
          moving.add(flake,tint,x,y,z,r,r*.6,r*(1+f),u*7,i,u*5)
        }
        continue
      }
      const u=(s.tick-e.tick)/25
      for(let i=0;i<9;i++){
        const angle=i*2.4+e.tick,spread=u*(.9+(i%4)*.45)
        const radius=(.075+.035*(i%3))*(1-u)
        const lift=(e.kind==='crumb'?2.4:5.5)+1.8*Math.cos(i)
        const y=(e.kind==='pop'?e.height:spec.levels[e.layer])+.12+u*(lift-6*u)-(e.kind==='fall'?3.45:0)
        const tint=e.kind==='pop'?(i%2?'#91f5ff':'#fbd5ff'):e.kind==='crumb'?(i%3?'#a86a2e':'#3d2011'):(i%2?'#ffbd4d':'#fff6c6')
        moving.add(flake,tint,e.x+Math.sin(angle)*spread,y,e.y+Math.cos(angle)*spread,
          radius,radius*.65,radius*1.3,u*4,i,u*6)
      }
    }
    moving.flush()
    const local=s.ants.filter(a=>seats[+a.id])
    // The view holds still for the whole duel and shows the whole arena, from the side you start on. Turning or
    // chasing makes people feel sick, and with a still view up is always up.
    const angle=!spec.fixed&&local.length===1?Math.atan2(...local[0].start):0
    const distance=spec.distance*Math.max(1,1.5/camera.aspect)
    camera.position.set(Math.sin(angle)*distance*.7,distance*.72,Math.cos(angle)*distance*.7)
    if(spec.side)camera.position.set(0,spec.at+3,distance)
    look.set(0,spec.at,0)
    // The sun turns with the view, so it always comes over the grass and every duel is lit alike.
    if(backdrop.rotation.y!==angle){
      backdrop.rotation.y=angle
      sun.position.copy(from).applyAxisAngle(up,angle);light(scene,.039)
    }
    aimCamera(angle,spec.flick)
    camera.lookAt(look)
    for(const mark of pointers.values())mark.quaternion.copy(camera.quaternion)
    board(s,camera)
    renderer.render(scene,camera)
  }
  return {scene,render,place}
}
const cache:Partial<Record<GameId,ReturnType<typeof create>&{spec:Visuals}>>={}
const loading=new Set<GameId>()
const requested:Partial<Record<GameId,string>>={}
// Compile starts the programs, but the first draw would otherwise still
// have to upload maps, including the canvas textures on the hill props.
function warmFight(scene:T.Scene){
  const compiling=renderer.compileAsync(scene,camera)
  const maps=new Set<T.Texture>()
  scene.traverse(o=>{
    if(!(o instanceof T.Mesh||o instanceof T.Sprite))return
    for(const material of Array.isArray(o.material)?o.material:[o.material]){
      for(const value of Object.values(material)){
        if(value instanceof T.Texture&&!value.isRenderTargetTexture&&value.image)maps.add(value)
      }
    }
  })
  for(const texture of maps)renderer.initTexture(texture)
  return compiling
}
// The two baked surfaces are expensive to make on the first visible frame.
// Start them one at a time on a still menu, leaving other arenas lazy.
export function warmMenus(){
  if(software||!window.requestIdleCallback)return
  const queue:GameId[]=['sumo','cookie']
  function next(){
    if(!queue.length||!['menu','setup','practice','room'].includes(document.body.dataset.screen??''))return
    load(queue.shift()!,'')
    if(queue.length)setTimeout(()=>requestIdleCallback(next),400)
  }
  requestIdleCallback(next)
}
// Where the next picture is set. The board says so every frame. Practice never does, so it gets the meadow.
let field=''
export function prepare(id:GameId,to=''){
  field=to[0]??''
  load(id,field||undefined)
}
function load(id:GameId,hill?:string){
  const view=cache[id]
  if(hill!==undefined)requested[id]=hill
  if(view&&hill!==undefined&&view.place(hill))void warmFight(view.scene)
  if(loading.has(id))return
  loading.add(id)
  void loaders['./minigames/'+id+'.ts']().then(async({default:spec})=>{
    const view=create(spec,id)
    const where=requested[id]
    if(where!==undefined)view.place(where)
    // Make the shaders side by side while the last picture stays up, not one by one in the first frame. Don't wait forever.
    await Promise.race([warmFight(view.scene),new Promise(done=>setTimeout(done,1500))])
    if(requested[id]!==where&&view.place(requested[id]??''))void warmFight(view.scene)
    cache[id]={...view,spec}
  })
}
export const ready=(id:GameId)=>!!cache[id]
// The key in gold, then what it does.
export const keyHints=(list:string[][],more='')=>'<span class="keys">'+list.map(([key,does])=>'<span><b>'+key+'</b> '+does+'</span>').join('')+more+'</span>'
export const decides=(id:GameId)=>cache[id]?.spec.wins??(games[id].category==='survive'||!cache[id]?'Last one with lives left wins':'Best score wins')
const steer=(d:number,seats:number[])=>d<3&&alone(seats)?'Arrows or WASD':d===1?'WASD':d===2?'Arrows':'Stick'
// Tug's splash plays under the result while the official clock and score
// stay frozen. Never advance a server snapshot or delay the next turn.
let splash:{start:number;frame:Arena}|undefined
function finishPose(id:GameId,s:Arena,ended:boolean){
  if(id!=='tug'||!ended){splash=undefined;return s}
  const now=performance.now()
  splash??={start:now,frame:structuredClone(s)}
  const elapsed=Math.min(42,Math.floor((now-splash.start)*.06))
  while(splash.frame.tick<s.tick+elapsed)games.tug.step(splash.frame,{},1/60)
  return splash.frame
}
export function drawDuel(id:GameId,s:Arena,seats:number[],intro=0,ended=false,overlay=true,names:string[]=[],post='') {
  load(id,field);field=''
  const view=cache[id]
  if(!view)return
  view.render(finishPose(id,s,ended),seats)
  const local=s.ants.filter(p=>seats[+p.id]).sort((a,b)=>+a.id- +b.id)
  const steering=(id==='sumo'||id==='cookie')&&local.length>0
  const active=steering&&overlay&&!intro&&!ended&&!s.round?.rest&&!s.round?.ready
  trackCap(camera,active?local[0]:undefined,s.rock)
  if(!overlay)return
  const game=games[id], {verb,move}=view.spec
  const label=(key:string)=>names[+key]||colony[+key]||'Wild ants'
  const result=ended?duelResult(s,game.result(s).ranking,label):undefined
  const ordered=[...s.ants].sort((a,b)=>Number(!!seats[+b.id])-Number(!!seats[+a.id]))
  // A free item is named with what it does, so the perk that found it needs no line of its own.
  const gear=(p:typeof s.ants[number])=>[...(p.perk&&!p.perk.endsWith('Free item')?[p.perk]:[]),
    ...(p.item?.split(' + ')??[]).map(item=>item+' – '+itemEffect(id,item,!!s.scores))]
  const row=ordered.map((p,i)=>`<div class="${['tl','tr','bl','br'][i]}"><b class="big" style="color:${color(p.id)}">${label(p.id)} ${!seats[+p.id]?'':local.length===1?'(you)':names.length?'':devices[seats[+p.id]]}</b>
    ${intro?gear(p).map(line=>'<div>'+line+'</div>').join(''):''}
    ${s.scores ? '<div class="big">'+(intro&&s.scores[p.id]?'Starts with ':view.spec.best&&s.scores[p.id]?'Best ':'')+Number(s.scores[p.id].toFixed(2))+'</div>'+(view.spec.status?.(s,p.id,ended)??'') : `<div class="lives">${'<i></i>'.repeat(p.lives)}${'<i class="lost"></i>'.repeat(p.initial-p.lives)}</div>`}
    ${local.length>1&&verb&&seats[+p.id]&&!ended?'<div class="big">'+buttons[seats[+p.id]]+' '+verb+'</div>'+(intro&&move?'<div>'+steer(seats[+p.id],seats)+' '+move+'</div>':''):''}</div>`).join('')
  // Two people here each find their own button under their name.
  const keys=verb&&local.length===1?buttons[seats[+local[0].id]]:''
  const list=keys?'<div class="keys">'+(move?'<span><b>'+steer(seats[+local[0].id],seats)+'</b> '+move+'</span>':'')+'<span><b>'+keys+'</b> '+verb+'</span></div>':''
  // What bringing more ants, or fewer, got you.
  const headStart=(p:Arena['ants'][number])=>p.headStart??p.lives
  const me=local[0],them=me&&s.ants.filter(p=>p!==me).reduce((a,b)=>headStart(b)>headStart(a)?b:a)
  const more=local.length===1?headStart(me)-headStart(them):0
  const hotBonus=(extra:boolean)=>(extra?'an extra life, ':'')+'faster running and quicker dash recovery'
  const what=(big:typeof me,small:typeof me)=>{
    const other=more>0?' to their ':' to your '
    if(id==='hot')return hotBonus(big.initial>small.initial)
    if(id==='scent')return 'a faster run and dash'
    if(!s.scores)return big.lives+' lives'+other+small.lives
    const tries=view.spec.tries,ahead=s.scores[big.id]-s.scores[small.id]
    const start=ahead?ahead+(ahead===1?' point':' points'):''
    if(tries){const [n,name]=tries(s,big.id);return n+' '+name+other+tries(s,small.id)[0]+(start&&' and '+start)}
    return start?start+' to start with':'a head start off the line'
  }
  let edge=''
  if(intro&&more){
    const [big,small]=more>0?[me,them]:[them,me]
    const who=more>0?'You brought more ants':'They have more ants'
    edge='<p class="edge">'+who+': '+dots(headStart(big))+' to '+dots(headStart(small))+'<br>In this game that’s '+what(big,small)+'</p>'
  }else if(intro&&id==='hot'&&s.ants.some(p=>headStart(p)!==headStart(s.ants[0]))){
    const extra=s.ants.some(p=>p.initial!==s.ants[0].initial)
    edge='<p class="edge">More ants give you '+hotBonus(extra)+'</p>'
  }
  const go=s.round?.ready===0&&s.round.began>0&&s.tick>=s.round.began&&s.tick-s.round.began<14
  const limit=clock(s,id,game.seconds*60)
  const title=view.spec.title?.(s,label)??(go?'Go!':s.round?s.round.rest?s.round.winner?label(s.round.winner)+(colony[+s.round.winner]?' wins':' win')+' round '+s.round.n:'A tie, go again':'Round '+s.round.n:
    s.tick>=limit?'Sudden death':Math.ceil((limit-s.tick)/60))
  const mouse=steering?(local.length>1?label(local[0].id)+' can use':'Or use')+' the mouse: hold to move, click to '+verb.toLowerCase():''
  const hint=view.spec.hint?.(s)??(keys?keys+(steering?' or click':'')+' '+verb:'')
  const board=!local.length&&!ended?'<button data-cmd="spectate" class="bc big">'+keyHints([['V','See the board'],['Hold Tab','Details']])+'</button>':''
  const outcome=board|| (post?'<div class="bc big">'+post+(intro>180?', or wait '+Math.ceil(intro/60)+' s':'')+'</div>':'')
  show(ended?'result':intro?'brief':'duel',row+(result?`<div class="tc"><h2>${result.title}</h2>${result.detail?'<p class="big">'+result.detail+'</p>':''}</div>`+outcome:
    intro?`<div class="tc intro"><h2>${s.short?'Short fight, ':''}${game.name}</h2><p class="big">${game.howTo}</p>${edge}${list}${mouse?'<p class="mouse">'+mouse+'</p>':''}${intro>180?'':'<b class="huge">'+Math.ceil(intro/60)+'</b>'}</div>`+outcome:
    `<h2 class="tc">${title}</h2>${board||'<div class="bc big">'+hint+'</div>'}`))
}
