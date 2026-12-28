// Translate keyboard and gamepad actions into walking, duel and menu inputs.
import { readPointer, resetPointer } from './duelPointer.ts'
import { readFlick, resetFlick } from './flick.ts'
import { stick, type Input } from '../sim/mini.ts'
import { facing, heading, steer, toggleView, turnView, view3 } from './follow.ts'
export const devices = ['Bot','WASD','Arrows','Pad 1','Pad 2','Pad 3','Pad 4']
// What to call a seat's controls. Someone alone on the keyboard can use either set.
export const deviceName=(d:number,seats:number[])=>d&&d<3&&alone(seats)?'Arrows or WASD':devices[d]
export const buttons = ['Bot','Space','Enter','A','A','A','A']
const keys = new Set<string>()
const taps = new Set<string>()
const blocked=new Set<number>()
// An intro press must be released before it can count as a new action.
export function beginDuel(seats:number[]){
  resetPointer()
  resetFlick()
  blocked.clear()
  taps.clear()
  for(const d of seats)if(d&&device(d).a)blocked.add(d)
}
const letGo=()=>{keys.clear();taps.clear();blocked.clear()}
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input,select')) return
  if(e.code==='Space' || e.code.startsWith('Arrow'))e.preventDefault()
  // A shortcut isn't a step, and its keys may never report letting go.
  if(e.metaKey||e.ctrlKey)return
  keys.add(e.code)
  if(!e.repeat)taps.add(e.code)
  if(e.code==='KeyY'&&!e.repeat&&walking.on)toggleView()
})
addEventListener('keyup',e=>{
  // A Mac never reports letting go of a key while Cmd is down, so a screenshot would leave the ant walking.
  if(e.key==='Meta')letGo()
  keys.delete(e.code)
  if(e.code==='Space')blocked.delete(1)
  if(e.code==='Enter')blocked.delete(2)
})
addEventListener('blur',letGo)
export function device(which:number,dpad=true):Input {
  if(which<3) {
    const [l,r,u,d,a]=which===1?['KeyA','KeyD','KeyW','KeyS','Space']:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter']
    const hit=taps.delete(a)
    return stick(+keys.has(r)-+keys.has(l),+keys.has(d)-+keys.has(u),hit||keys.has(a))
  }
  const pad=navigator.getGamepads?.()[which-3]
  const down=(n:number)=>Number(dpad&&!!pad?.buttons[n]?.pressed)
  const axis=(n:number)=>Math.abs(pad?.axes[n]??0)>.2?pad!.axes[n]:0
  return stick(axis(0)+down(15)-down(14),axis(1)+down(13)-down(12),!!down(0))
}
// With one person on the keyboard, the arrows and WASD are both theirs.
export const alone=(seats:number[])=>seats.filter(d=>d===1||d===2).length===1
function push(d:number,seats:number[],arrows=true):Input {
  const v=device(d,arrows)
  if(d>2)return v
  if(!alone(seats))return d===2&&!arrows?stick(0,0,v.a):v
  const letters=d===1?v:device(1),others=d===1?device(2):v
  return stick(letters.x+(arrows?others.x:0),letters.y+(arrows?others.y:0),v.a)
}
let angle=0,throwing=false
export function aimCamera(value:number,flick=false){angle=value;throwing=flick}
export function inputs(seats:number[]){
  const values:Record<string,Input>={}
  seats.forEach((d,i)=>{if(d){
    const {x,y,a}=push(d,seats)
    if(!a)blocked.delete(d)
    values[i]=stick(x*Math.cos(angle)+y*Math.sin(angle),y*Math.cos(angle)-x*Math.sin(angle),a&&!blocked.has(d))
  }})
  if(throwing){
    const flick=readFlick()
    const first=seats.findIndex(Boolean)
    if(flick&&first>=0)values[first]=flick
  }
  const pointer=readPointer()
  if(pointer&&values[pointer.id]){
    const v=values[pointer.id]
    values[pointer.id]=stick(pointer.input.x,pointer.input.y,pointer.input.a||v.a)
  }
  return values
}

export function walkingDevice(){
  const pad=navigator.getGamepads?.().find(p=>p&&(p.axes.some(v=>Math.abs(v)>.18)||p.buttons.some(b=>b.pressed)))
  return pad?pad.index+3:1
}
// While you walk, the mouse turns the view, and so do Q and E. Without them it comes round behind you by itself. The arrows and WASD both walk,
// unless there's something on screen for the arrows to choose. Y switches to looking from above.
export const walking={on:false,choosing:false}
// B used for Back must be released before it can start a jump.
const backHeld=new Set<number>()
let clicked=false
export function walkInputs(seats:number[],follow:string,overhead=false) {
  const out:Record<string,import('../sim/walk.ts').WalkInput>={}
  steer(0,0)
  seats.forEach((d,i)=>{
    if(!d)return
    const pad=d>=3?navigator.getGamepads?.()[d-3]:null
    const key=(code:string,button:number)=>pad?!!pad.buttons[button]?.pressed:taps.delete(code)||keys.has(code)
    if(!overhead&&String(i)===follow){
      const axis=(n:number)=>Math.abs(pad?.axes[n]??0)>.18?pad!.axes[n]:0
      steer(axis(2)+Number(keys.has('KeyE'))-Number(keys.has('KeyQ')),axis(3))
      const press=!!pad?.buttons[11]?.pressed
      if(press&&!clicked)toggleView()
      clicked=press
    }
    const v=push(d,seats,!walking.choosing),go=overhead?v:String(i)===follow?heading(v.x,v.y,!pad):facing(v.x,v.y)
    out[i]={x:go.x,y:go.y,a:v.a,
      jump:!(pad&&backHeld.has(pad.index))&&key(d===2?'ShiftRight':'KeyF',1),dash:key(d===2?'Slash':'ShiftLeft',2)}
  })
  return out
}
// How fast the mouse turns the view, from 1 to 9.
export const look={speed:5}
try{look.speed=+(localStorage.getItem('look')??5)}catch{}
export function setLook(speed:number){
  look.speed=Math.max(1,Math.min(9,speed))
  try{localStorage.setItem('look',String(look.speed))}catch{}
}
// In third person the game takes the mouse, so it can turn the view without hitting the edge of the screen.
// The browser gives it back on Escape, and quit() then opens the menu.
export function takeMouse(quit:()=>void){
  // Some browsers refuse. Then plain mouse movement turns the view.
  let mine=false,refused=false,since=0
  const free=()=>document.pointerLockElement
  document.addEventListener('pointerlockchange',()=>{
    if(!free()&&mine&&walking.on)quit()
    mine=!!free();since=performance.now()
  })
  addEventListener('mousemove',e=>{
    if(walking.on&&(free()||refused||e.buttons)){
      // Browsers can report one huge jump as they take the mouse.
      if(performance.now()-since<120)return
      const speed=.0013*1.25**(look.speed-5),most=(v:number)=>Math.max(-90,Math.min(90,v))
      turnView(most(e.movementX)*speed,most(e.movementY)*speed*.85)
    }
  })
  addEventListener('pointerdown',e=>{if(walking.on&&view3.behind&&e.pointerType==='mouse')take()})
  let asked=0
  const take=()=>{
    if(free()||performance.now()-asked<1300)return
    asked=performance.now()
    void Promise.resolve(document.body.requestPointerLock?.()).then(()=>{refused=false},()=>{refused=true})
  }
  return ()=>{
    const want=walking.on&&view3.behind
    if(want&&navigator.userActivation?.isActive)take()
    else if(!want&&free()){mine=false;document.exitPointerLock()}
  }
}
type Direction='left'|'right'|'up'|'down'|'enter'|'back'|'view'|'next'|'action'|'pause'
export const held=(code:string)=>keys.has(code)
// Plus and minus zoom, and so do a controller's triggers. In is 1 and out is -1.
export function zoomKeys(){
  const down=(...codes:string[])=>Number(codes.some(c=>keys.has(c)))
  let v=down('Equal','NumpadAdd')-down('Minus','NumpadSubtract')
  for(const pad of navigator.getGamepads?.()??[])v+=(pad?.buttons[7]?.value??0)-(pad?.buttons[6]?.value??0)
  return Math.abs(v)<.06?0:Math.max(-1,Math.min(1,v))
}
const steppers=new WeakMap<HTMLElement,(step:number)=>void>()
export function stepChoice(button:HTMLElement,change:(step:number)=>void){
  steppers.set(button,change)
}
export function onNavigate(enabled:()=>boolean,handle:(dir:Direction,cmd:string,at:number)=>boolean){
  let focus='',screen='',heldPad='',repeat=0
  let repeatPick=0
  let opener:{screen:string;id:string}|undefined
  let boardPick:{step:string;id:string}|undefined
  const id=(el:HTMLElement)=>el.dataset.cmd||el.dataset.game||el.id||el.getAttribute('href')||''
  // V and Y own the camera. A turn with no available orders must not
  // hand Enter to the view switch just because it's the only button.
  const navigable=(el:HTMLElement)=>el.dataset.cmd!=='map'&&el.offsetWidth&&el.offsetHeight
  const controls=()=>[...document.querySelectorAll<HTMLElement>('#ui button:enabled:not(.edge,.hill-name button),#ui a,#ui input:not([readonly])')]
    .filter(navigable)
  function select(el:HTMLElement){
    const old=document.querySelector('.picked')
    if(old!==el){old?.classList.remove('picked');el.classList.add('picked')}
    focus=id(el)
  }
  function sync(){
    const step=document.querySelector('main')?.dataset.step??''
    const key=document.body.dataset.screen+'-'+step
    if(key!==screen){
      // Returning from a picker or pause should restore the invoking control.
      const overlay=document.body.dataset.screen
      // Walking has its own controls. Restore the exact highlighted spot on
      // return, unless an order has changed the turn, phase or selection.
      if(overlay==='walk'&&screen==='yard-'+step)boardPick={step,id:focus}
      if(boardPick&&(boardPick.step!==step||!['yard','walk','pause'].includes(overlay??'')))boardPick=undefined
      if(overlay==='picker'||overlay==='pause')opener={screen,id:focus}
      focus=opener?.screen===key?opener.id:''
      if(overlay==='yard'&&boardPick){
        focus=boardPick.id
        boardPick=undefined
      }
      if(overlay!=='picker'&&overlay!=='pause')opener=undefined
      screen=key
    }
    const list=controls()
    // On foot a confirmation is an order too. Enter accepts it, Escape backs out.
    const main=list.find(e=>e.matches('[data-main]'))??list.find(e=>id(e)==='confirm')
    const current=(document.body.dataset.screen==='picker'?main:list.find(e=>focus&&id(e)===focus))??main??
      list.find(e=>e.matches('.post.valid,.primary'))??list[0]
    if(current)select(current)
    else document.querySelector('.picked')?.classList.remove('picked')
    return current
  }
  function key(dir:Direction,at:number){
    const el=enabled()?sync():null
    const adjust=el&&steppers.get(el)
    if(adjust&&(dir==='left'||dir==='right')){adjust(dir==='left'?-1:1);return}
    if(handle(dir,el?id(el):'',at)||!el)return
    if(dir==='enter'){
      if(el instanceof HTMLInputElement)el.focus()
      else el.click()
      return
    }
    const dx=Number(dir==='right')-Number(dir==='left'),dy=Number(dir==='down')-Number(dir==='up')
    if(!dx&&!dy)return
    const box=el.getBoundingClientRect()
    let best=Infinity,target:HTMLElement|undefined
    const options=controls()
    for(const other of options){
      if(other===el)continue
      const r=other.getBoundingClientRect()
      // Spots count even off the screen. The view slides over to them.
      if(!other.matches('.post')&&(r.bottom<=0||r.top>=innerHeight||r.right<=0||r.left>=innerWidth))continue
      const x=r.x-box.x+(r.width-box.width)/2,y=r.y-box.y+(r.height-box.height)/2
      const along=x*dx+y*dy
      // Left and right on the board stay on the board. The words around it are up or down.
      if(along<4||dx&&el.matches('.post')&&!other.matches('.post'))continue
      // Words of different lengths in a column line up on one side, not in the middle. If they overlap, they're in line.
      const off=Math.abs(x*dy-y*dx),apart=dy?Math.max(r.left-box.right,box.left-r.right):Math.max(r.top-box.bottom,box.top-r.bottom)
      const cross=el.matches('.post')||other.matches('.post')?off:Math.max(0,apart)+Math.min(off,20)*.1
      // Left and right stay on their own line of words while there's one to go to.
      const score=along+cross*2+cross*cross/along+(dx&&!el.matches('.post')&&Math.abs(y)>.6*Math.min(r.height,box.height)?1e4:0)
      if(score<best){best=score;target=other}
    }
    if(target)select(target)
  }
  function point(e:Event){
    if(!enabled()||!(e.target instanceof Element))return
    const el=e.target.closest<HTMLElement>('#ui button:enabled,#ui a,#ui input:not([readonly])')
    if(el&&navigable(el))select(el)
  }
  addEventListener('pointermove',e=>{if(e.movementX||e.movementY)point(e)})
  addEventListener('pointerdown',point)
  addEventListener('focusin',point)
  const codes:Record<string,Direction>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',
    ArrowUp:'up',KeyW:'up',ArrowDown:'down',KeyS:'down',Escape:'back',Enter:'enter',KeyV:'view',KeyN:'next'}
  addEventListener('keydown',e=>{
    const target=e.target as HTMLElement
    if(target.matches('input')){
      // Leave typing and horizontal caret movement to editable names.
      if(e.code==='Enter'||e.code==='Escape'){e.preventDefault();target.blur();return}
      if(!target.matches('[readonly]')&&e.code!=='ArrowUp'&&e.code!=='ArrowDown')return
      if(!e.code.startsWith('Arrow'))return
      target.blur()
    }
    const dir=codes[e.code]
    if(!dir||e.metaKey||e.ctrlKey||e.altKey)return
    if(walking.on&&(/^Key[WASD]$/.test(e.code)||!walking.choosing&&e.code.startsWith('Arrow')))return
    if(document.body.dataset.screen==='walk'&&/^Key[WASD]$/.test(e.code))return
    if(enabled()||dir==='back')e.preventDefault()
    if(document.body.dataset.screen==='picker'){
      // Match held arrows to the controller repeat rate. New taps always interrupt.
      if(e.repeat&&e.timeStamp<repeatPick)return
      repeatPick=e.timeStamp+165
    }
    if(!e.repeat||['up','down','left','right'].includes(dir))key(dir,e.timeStamp)
  })
  return (now:number)=>{
    if(enabled())sync()
    let dir:Direction|undefined
    for(const pad of navigator.getGamepads?.()??[]){
      if(!pad)continue
      const v=device(pad.index+3)
      if(!pad.buttons[1]?.pressed)backHeld.delete(pad.index)
      if(pad.buttons[5]?.pressed)dir='next'
      else if(pad.buttons[3]?.pressed)dir='view'
      else if(pad.buttons[9]?.pressed)dir='pause'
      else if(pad.buttons[1]?.pressed&&(document.body.dataset.screen!=='walk'||document.querySelector('.cue [data-cmd=cancel]'))){
        backHeld.add(pad.index)
        dir='back'
      }
      else if(v.a)dir=document.body.dataset.screen==='walk'?'action':'enter'
      else if(document.body.dataset.screen==='walk'&&!pad.buttons.slice(12,16).some(b=>b.pressed))continue
      else if(Math.max(Math.abs(v.x),Math.abs(v.y))>.55)
        dir=Math.abs(v.x)>Math.abs(v.y)?v.x<0?'left':'right':v.y<0?'up':'down'
      if(dir)break
    }
    if(dir&&(dir!==heldPad||now>=repeat&&['up','down','left','right'].includes(dir))){
      repeat=now+(dir===heldPad?165:340)
      key(dir,now)
    }
    heldPad=dir??''
  }
}
