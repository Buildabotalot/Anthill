import './style.css'
import { games, type GameId } from '../sim/games.ts'
import { stepDuel } from '../sim/mini.ts'
import { drawDuel, show, ui } from './arena.ts'
import { devices, inputs } from './input.ts'
import { badge, colony } from './art.ts'

const seats=[1,0,0,0]
let count=4
function menu(){
  show('menu',`<section class="card center stack"><h1>Ant Hill</h1><small>Duel practice</small>
    <div class="row">Colonies<select id="count">${[2,3,4].map(i=>`<option ${i===count?'selected':''}>${i}</option>`).join('')}</select></div>
    ${seats.slice(0,count).map((d,i)=>`<div class="row"><span>${badge(String(i))} ${colony[i]}</span>
    <select aria-label="${colony[i]}" data-seat="${i}">${devices.map((name,j)=>`<option value="${j}" ${j===d?'selected':''}>${name}</option>`).join('')}</select></div>`).join('')}
    <div class="row">${Object.values(games).map(g=>`<button class="primary" data-game="${g.id}">${g.name}</button>`).join('')}</div></section>`)
}
ui.onchange=e=>{
  const el=e.target as HTMLSelectElement
  if(el.id==='count')count=+el.value
  else {
    const d=+el.value, i=Number(el.dataset.seat), j=seats.indexOf(d)
    if(d&&j!==-1)seats[j]=seats[i]
    seats[i]=d
  }
  menu()
}
ui.onclick=e=>{
  const id=(e.target as HTMLElement).dataset.game as GameId
  if(!games[id])return
  const game=games[id], s=game.init(seats.slice(0,count).map((_,i)=>({id:String(i),lives:5,speed:1,power:1,shield:0})),crypto.getRandomValues(new Uint32Array(1))[0])
  let intro=180, ending=120, last=performance.now(), bank=0
  function frame(now:number){
    bank+=Math.min(.25,(now-last)/1000)*60; last=now
    while(bank>=1){
      if(intro)intro--
      else if(!game.over(s))stepDuel(game,s,inputs(seats))
      else ending--
      bank--
    }
    if(ending<=0){menu();return}
    drawDuel(id,s,seats,intro,game.over(s))
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
}
menu()
