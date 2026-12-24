import { stick, type Input } from '../sim/mini.ts'
export const devices = ['Bot','WASD','Arrows','Pad 1','Pad 2','Pad 3','Pad 4']
export const buttons = ['Bot','Space','Enter','A','A','A','A']
const keys = new Set<string>()
const taps = new Set<string>()
addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches('input,select')) return
  if(e.code==='Space' || e.code.startsWith('Arrow'))e.preventDefault()
  keys.add(e.code)
  if(!e.repeat)taps.add(e.code)
})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('blur',()=>{keys.clear();taps.clear()})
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
export function inputs(seats:number[]){
  const values:Record<string,Input>={}
  seats.forEach((d,i)=>{if(d)values[i]=device(d)})
  return values
}
