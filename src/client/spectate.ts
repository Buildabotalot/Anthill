import type { World } from '../sim/world.ts'

// A shared screen stays on the arena if any local seat is fighting.
export function spectator(s:World,seats:number[]){
  return !!s.battle?.arena&&(s.phase==='brief'||s.phase==='duel')&&
    !s.battle.armies.some(a=>seats[+a.id])
}
export function boardVisit(){
  let pinned=false,previous=0
  return {
    get open(){return previous!==0},
    toggle(){pinned=!pinned},
    frame(s:World,seats:number[],details:boolean,view:{mode:number}){
      if(!spectator(s,seats))pinned=false
      if((pinned||details)&&spectator(s,seats)){
        previous||=view.mode
        view.mode=3
      }else if(previous){
        view.mode=previous
        previous=0
      }
      return this.open
    }
  }
}
export const visit=boardVisit()
