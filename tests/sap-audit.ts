// node tests/sap-audit.ts [seeds] [wild]
// Play each plan in both roles, then optionally compare the short clock
// with a full game on the same seeds for every wild matchup.
import { idle,initDuel,stepDuel,stick } from '../src/sim/mini.ts'
import { sap,type Trails } from '../src/sim/minigames/sap.ts'

const n=Number(process.argv[2]??500)
function start(i:number,attack=5,defend=5,short=false){
  return initDuel(sap,[attack,defend].map((lives,j)=>({
    id:j&&short?'wild':String(j),lives,speed:1,power:1,shield:0,defender:j===1
  })),(0x18acf021+Math.imul(i,0x9e3779b1))>>>0)
}
const plans=['idle','circle','press','intercept','spiral'] as const
function script(s:Trails,id:string,plan:typeof plans[number]){
  if(plan==='idle')return idle
  if(plan==='press')return stick(0,0,s.tick%2===0)
  const p=s.ants.find(a=>a.id===id)!,q=s.ants.find(a=>a!==p)!
  if(plan==='circle')return stick(-p.y,p.x)
  if(plan==='intercept')return stick(q.x+q.vx*.45-p.x,q.y+q.vy*.45-p.y)
  // Wind in one ant-width per lap. Save the jump for a strand directly
  // ahead, including the return across our own line.
  const target=6.7-(s.tick-s.round!.began)*.005
  const angle=Math.atan2(p.x,p.y)+Math.PI/2+Math.max(-.66,Math.min(.66,(Math.hypot(p.x,p.y)-target)*.9))
  const x=p.x+p.vx*.14,y=p.y+p.vy*.14
  let danger=false
  for(const path of Object.values(s.paths))for(let k=0;k<path.length;k+=2)
    if((path[k]*.01-x)**2+(path[k+1]*.01-y)**2<.66**2)danger=true
  return stick(Math.sin(angle),Math.cos(angle),danger)
}
for(const plan of plans){
  let wins=0
  for(let i=0;i<n;i++)for(const id of ['0','1']){
    const s=start(i)
    while(!sap.over(s))stepDuel(sap,s,{[id]:script(s,id,plan)})
    wins+=Number(sap.result(s).ranking[0]===id)
  }
  const pct=100*wins/(2*n)
  console.log(plan,wins,'of',2*n,pct.toFixed(1)+'%')
  if(plan==='intercept'||plan==='spiral'?pct>70:pct>=15)process.exitCode=1
}
if(process.argv.includes('wild')){
  for(let a=1;a<=5;a++)for(let b=1;b<=4;b++){
    const [full,short]=[false,true].map(quick=>{
      let wins=0
      for(let i=0;i<n;i++){
        const s=start(i,a,b,quick)
        while(!sap.over(s))stepDuel(sap,s,{})
        wins+=Number(sap.result(s).ranking[0]==='0')
      }
      return wins
    })
    console.log(a+'v'+b,'full',full,'wild',short,'of',n,'gap',((short-full)*100/n).toFixed(1))
    if(Math.abs(short-full)*100>8*n)process.exitCode=1
  }
}
