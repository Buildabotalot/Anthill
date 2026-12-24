import { stick, type Input } from '../sim/mini.ts'
export const devices = ['Bot','WASD','Arrows','Pad 1','Pad 2','Pad 3','Pad 4']
export const buttons = ['Bot','Space','Enter','A','A','A','A']
const keys = new Set<string>()
const taps = new Set<string>()
const blocked=new Set<number>()
// An intro press must be released before it can count as a new action.
export function beginDuel(seats:number[]){
  blocked.clear()
  taps.clear()
  for(const d of seats)if(d&&device(d).a)blocked.add(d)
}
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input,select')) return
  if(e.code==='Space' || e.code.startsWith('Arrow'))e.preventDefault()
  keys.add(e.code)
  if(!e.repeat)taps.add(e.code)
})
addEventListener('keyup',e=>{
  keys.delete(e.code)
  if(e.code==='Space')blocked.delete(1)
  if(e.code==='Enter')blocked.delete(2)
})
addEventListener('blur',()=>{keys.clear();taps.clear();blocked.clear()})
export function device(which:number):Input {
  if(which<3) {
    const [l,r,u,d,a]=which===1?['KeyA','KeyD','KeyW','KeyS','Space']:['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter']
    const hit=taps.delete(a)
    return stick(+keys.has(r)-+keys.has(l),+keys.has(d)-+keys.has(u),hit||keys.has(a))
  }
  const pad=navigator.getGamepads?.()[which-3]
  const down=(n:number)=>Number(!!pad?.buttons[n]?.pressed)
  const axis=(n:number)=>Math.abs(pad?.axes[n]??0)>.2?pad!.axes[n]:0
  return stick(axis(0)+down(15)-down(14),axis(1)+down(13)-down(12),!!down(0))
}
let angle=0
export function aimCamera(value:number){angle=value}
export function inputs(seats:number[]){
  const values:Record<string,Input>={}
  seats.forEach((d,i)=>{if(d){
    const {x,y,a}=device(d)
    if(!a)blocked.delete(d)
    values[i]=stick(x*Math.cos(angle)+y*Math.sin(angle),y*Math.cos(angle)-x*Math.sin(angle),a&&!blocked.has(d))
  }})
  return values
}

export let yaw=0
export function resetYaw(angle:number){yaw=angle}
export function rotate(delta:number){yaw+=delta}
export function walkInputs(seats:number[],follow:string) {
  const out:Record<string,import('../sim/walk.ts').WalkInput>={}
  seats.forEach((d,i)=>{
    if(!d)return
    const pad=d>=3?navigator.getGamepads?.()[d-3]:null
    const key=(code:string,button:number)=>pad?!!pad.buttons[button]?.pressed:keys.has(code)
    if(String(i)===follow){
      const axis=pad?.axes[2]??0
      yaw-=.046*(Math.abs(axis)>.18?axis:Number(keys.has('KeyE'))-Number(keys.has('KeyQ')))
    }
    const v=device(d)
    out[i]={x:v.x*Math.cos(yaw)+v.y*Math.sin(yaw),y:v.y*Math.cos(yaw)-v.x*Math.sin(yaw),a:v.a,
      jump:key(d===2?'ShiftRight':'KeyF',1),dash:key(d===2?'Slash':'ShiftLeft',2)}
  })
  return out
}
export function onNavigate(enabled:()=>boolean){
  let focus='',last=0
  function key(dir:string){
    const choices=[...document.querySelectorAll<HTMLElement>('button:not(:disabled),select:not(:disabled),a')]
    if(!choices.length)return
    let i=choices.findIndex(e=>e===document.activeElement||focus&&focus===e.outerHTML)
    if(dir==='enter'&&i>=0){
      const el=choices[i]
      if(el instanceof HTMLSelectElement){
        el.selectedIndex=(el.selectedIndex+1)%el.options.length
        el.dispatchEvent(new Event('change',{bubbles:true}))
      }else el.click()
      return
    }
    i=i<0?0:(i+(dir==='back'?-1:1)+choices.length)%choices.length
    choices[i].focus();focus=choices[i].outerHTML
  }
  addEventListener('keydown',e=>{
    if(!enabled()||(e.target as HTMLElement).matches('input,select'))return
    if(['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','Enter','Space'].includes(e.code)){
      e.preventDefault()
      key(['Enter','Space'].includes(e.code)?'enter':['ArrowUp','ArrowLeft'].includes(e.code)?'back':'forward')
    }
  })
  return (now:number)=>{
    if(!enabled()||now-last<215)return
    for(const pad of navigator.getGamepads?.()??[]){
      if(!pad)continue
      const v=device(pad.index+3)
      if(v.a||Math.max(Math.abs(v.x),Math.abs(v.y))>.55){
        key(v.a?'enter':v.x+v.y<0?'back':'forward');last=now;break
      }
    }
  }
}
