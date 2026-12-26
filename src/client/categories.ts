import { games, rotation } from '../sim/games.ts'
import type { Category } from '../sim/mini.ts'

export const labels:Record<Category,string>={survive:'Survive',shoot:'Shoot',grab:'Grab',race:'Race',outsmart:'Outsmart'}
const available=[...new Set(rotation.map(id=>games[id].category))]
const enabled=new Set(available)
export const selectedCategories=()=>available.filter(c=>enabled.has(c))

export function categoryControls(){
  return '<span class="label">Fights</span>'+available.map(c=>
    `<button data-cmd="category-${c}" aria-pressed="${enabled.has(c)}" class="${enabled.has(c)?'on':'off'}">${labels[c]}</button>`).join('')
}
export function toggleCategory(el:HTMLElement,cmd:string){
  const category=cmd.slice(9) as Category
  if(!available.includes(category))return
  if(enabled.has(category)){
    if(enabled.size===1)return
    enabled.delete(category)
  }else enabled.add(category)
  el.setAttribute('aria-pressed',String(enabled.has(category)))
  el.classList.toggle('on',enabled.has(category))
  el.classList.toggle('off',!enabled.has(category))
}
