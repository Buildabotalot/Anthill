// Holds running, jumping, hits and flying objects to the laws of motion, to figures from published games, and to fairness.
// Prints a pass or a fail for each check. Run: node docs/audit/physics.ts [part of a check's name]   (a few seconds, no browser)
import { games } from '../../src/sim/games.ts'
import { contactMass, initDuel, stepDuel, type Arena, type Input } from '../../src/sim/mini.ts'
import { release } from '../../src/sim/physics.ts'
import { champion, climbs, scale, walk } from '../../src/sim/walk.ts'
import { arc, flight } from '../../src/sim/minigames/berry.ts'
import { landing } from '../../src/sim/minigames/curl.ts'

type Any=any
const only=process.argv[2]??'',still:Input={x:0,y:0,a:false},go=(x:number,y=0,a=false):Input=>({x,y,a})
let failed=0,passed=0
function check(what:string,value:number,limit:number,unit:string,why='',least=false){
  if(!what.includes(only))return
  const ok=least?value>=limit-1e-9:value<=limit+1e-9
  ok?passed++:failed++
  console.log(`${ok?'pass':'FAIL'}  ${what.padEnd(62)} ${value.toFixed(Math.abs(value)<10?2:0).padStart(6)} ${unit.padEnd(5)} ${least?'at least':'at most'} ${limit}${why?'   '+why:''}`)
}
// A duel with every ant put where the check needs it, past the count at the start.
function stage(id:string,at:object[]):Any{
  const g=(games as Any)[id],s=initDuel(g,at.map((_,i)=>({id:String(i),lives:5,power:1,speed:1,shield:0})),71) as Any
  if(s.round){s.round.ready=0;s.round.rest=0;s.round.began=s.tick}
  for(const t of s.tiles)t.breaks=1e6
  if(s.cubes)s.cubes=[]
  if(s.rocks)s.rocks=[]
  if(s.food)s.food=[]
  s.ants.forEach((p:Any,i:number)=>Object.assign(p,{safe:0,vx:0,vy:0,cooldown:0,stun:0},at[i]))
  return s
}
const tick=(id:string,s:Any,...v:Input[])=>stepDuel((games as Any)[id],s as Arena,Object.fromEntries(s.ants.map((p:Any,i:number)=>[p.id,v[i]??still])))
const speed=(p:Any)=>Math.hypot(p.vx,p.vy)
const gap=(a:Any,b:Any)=>Math.hypot(a.x-b.x,a.y-b.y)
const body=1.34,running=['sumo','cookie','crumb','berry','soccer','hot','pincer','scent']

console.log('Running')
for(const id of running){
  const s=stage(id,[{x:-5,y:0,facing:Math.PI/2},{x:0,y:5}]),p=s.ants[0],v:number[]=[]
  for(let i=0;i<50;i++){tick(id,s,go(1));v.push(p.vx)}
  const top=v.at(-1)!;if(top<3)throw new Error(id+' never got going')
  const first=v.findIndex(n=>n>.1*top)+1,most=v.findIndex(n=>n>=.9*top)+1
  let stop=0;while(p.vx>.1*top&&stop<99){tick(id,s);stop++}
  for(let i=0;i<30;i++)tick(id,s,go(-1))
  const back=p.vx;let turn=0;while(p.vx<-.9*back&&turn<99){tick(id,s,go(1));turn++}
  check(id+': press to first movement',first/60,.1,'s','under .1 s feels instant')
  check(id+': time to 90% of top speed',most/60,.25,'s')
  check(id+': time to stop',stop/60,.27,'s')
  check(id+': time to turn right round',turn/60,.55,'s')
  release(s)
}
const flat=()=>Object.assign(champion('g'),{x:-20,z:0,y:0,facing:Math.PI/2}),stride=(a:Any,x:number,jump=false)=>walk(a,{x,y:0,a:false,jump})
{ const a=flat(),v:number[]=[];for(let i=0;i<60;i++){stride(a,1);v.push(a.vx)}
  let stop=0;while(a.vx>.1*v[59]){stride(a,0);stop++}
  for(let i=0;i<40;i++)stride(a,1);let turn=0;while(a.vx>-.9*v[59]&&turn<99){stride(a,-1);turn++}
  check('yard: time to 90% of top speed',(v.findIndex(n=>n>=.9*v[59])+1)/60,.25,'s')
  check('yard: time to stop',stop/60,.27,'s')
  check('yard: time to turn right round',turn/60,.55,'s') }

// Sap runners keep moving until contact. Play the same crossing at
// different render rates, reversing the update order and swapping ends.
{
  const rates=[30,60,90,120,144]
  let error=0,worst=0,wrong=0,stop=0
  for(const hz of rates)for(const reverse of [false,true])for(const side of [-1,1]){
    const s=stage('sap',[{x:-side*2,y:0,facing:side*Math.PI/2},{x:0,y:2,facing:0}])
    const [runner,layer]=s.ants
    s.paths[runner.id]=[-200*side,0]
    s.paths[layer.id]=Array.from({length:12},(_,i)=>[0,-20+20*i]).flat()
    if(reverse)s.ants.reverse()
    let steps=0
    for(let frame=1;frame<=hz;frame++){
      while(steps<Math.floor(frame*60/hz)&&!s.round.rest){
        tick('sap',s);steps++
        if(!runner.respawn)error=Math.max(error,Math.abs(speed(runner)-5.4))
      }
      if(s.round.rest)break
    }
    // After 15 ticks there is still .65 clearance. On tick 16
    // the center enters the .63 contact distance on either approach.
    worst=Math.max(worst,Math.abs(steps-16))
    if(s.round.winner!==layer.id||runner.lives!==4||layer.lives!==5)wrong++
    let t=0
    while(speed(runner)>.8&&t<20){tick('sap',s);t++}
    stop=Math.max(stop,t)
  }
  check('sap: running speed deviation',error,.001,'u/s')
  check('sap: time to stop after hitting a strand',stop/60,.27,'s')
  check('sap: wrong winner when crossing from either side or seat',wrong,0,'')
  check('sap: contact tick error at 30 to 144 Hz',worst,0,'ticks')
}

// Replay contact at the simulation step, varying the render schedule
// and authoring order independently.
function approach(id:string,setup:(s:Any)=>void,input:(s:Any)=>Record<string,Input>,contact:(s:Any)=>boolean){
  let low=Infinity,high=0,wrong=0
  for(const hz of [30,60,90,120,144])for(const reverse of [false,true]){
    const s=stage(id,[{x:-2,y:0},{x:2,y:0}])
    s.ants.sort((a:Any,b:Any)=>+a.id- +b.id)
    setup(s)
    if(reverse)s.ants.reverse()
    for(let frame=1;frame<=hz&&!contact(s);frame++){
      while(s.tick<Math.floor(frame*60/hz)&&!contact(s))stepDuel((games as Any)[id],s,input(s))
    }
    if(!contact(s))wrong++
    low=Math.min(low,s.tick);high=Math.max(high,s.tick)
  }
  check(id+': missed contacts from either order',wrong,0,'')
  check(id+': difference in contact tick from 30 to 144 Hz',high-low,0,'ticks')
}
approach('hot',s=>{s.rocks=[];s.holder='0'},()=>({0:go(1),1:still}),s=>s.holder==='1')

approach('pincer',s=>{s.ants[0].facing=Math.PI/2},s=>({0:go(1,0,s.tick===27),1:still}),s=>s.round.winner==='0')

approach('scent',s=>{s.ink.fill('');s.ink[60]='1'},()=>({0:go(1),1:still}),s=>s.ink[60]==='0')

console.log('Jumping')
{ const a=flat();for(let i=0;i<9;i++)stride(a,0);stride(a,0,true)
  const y=[a.y];while(a.y>0&&y.length<200){stride(a,0);y.push(a.y)}
  const top=Math.max(...y),rise=(y.indexOf(top)+1)/60,fall=(y.length-1-y.indexOf(top))/60
  const pull=y.slice(2,-1).map((v,i)=>-(v-2*y[i+1]+y[i])*3600)
  check('yard: time to the top of a jump',rise,.45,'s')
  check('yard: up and down take the same time',Math.abs(rise-fall),.035,'s','as thrown things do')
  check('yard: gravity changes during a jump',100*(Math.max(...pull)-Math.min(...pull))/Math.max(...pull),1,'%','it never does')
}
for(const [what,want,late] of [['late',.1,true],['early',.08,false]] as const){
  // Late: press on the nth step after running off the can. Early: press n steps before landing.
  let works=0
  const can=climbs[0],onCan=()=>Object.assign(flat(),{x:can.x*scale,z:can.z*scale,y:can.h*scale})
  for(let n=1;n<20;n++){
    const a=flat()
    if(late){
      const b=onCan();let off=0,up=false
      for(let i=0;i<90&&!up&&off<=n;i++){const was=b.air;stride(b,1,off===n-1&&was>0||n===1&&off===1);if(b.air)off++;up=b.vy>9}
      if(up)works=n;else break
    }else{
      const dry=flat();stride(dry,0,true);let land=1;while(dry.y>0){stride(dry,0);land++}
      stride(a,0,true);let up=false;for(let i=1;i<land+9;i++){stride(a,0,i===land-n);up||=i>=land-n&&a.vy>9}
      if(up)works=n;else break
    }
  }
  check(`yard: a jump pressed too ${what} still counts for`,works/60,want,'s',late?'Celeste allows .1':'Celeste allows .08',true)
}
{ const s=stage('cookie',[{x:0,y:0},{x:6,y:6}]),p=s.ants[0];tick('cookie',s,go(1,0,true))
  const y=[p.height];while(p.height>.01&&y.length<99){tick('cookie',s,go(1));y.push(p.height)}
  const top=Math.max(...y);check('cookie: time to the top of a hop',(y.indexOf(top)+1)/60,.45,'s');release(s) }

console.log('Hits')
// One ant runs at another. Speeds are read just before and just after they touch.
function hit(id:string,o:{dash?:boolean;off?:number;m0?:number;m1?:number;flip?:boolean;swap?:boolean;head?:boolean}={}){
  const k=o.flip?-1:1,run={x:-3*k,y:o.off??0,facing:Math.PI/2*k,mass:o.m0??1},rest={x:o.head?3*k:0,y:0,facing:-Math.PI/2*k,mass:o.m1??1}
  const s=stage(id,o.swap?[rest,run]:[run,rest]),a=s.ants[o.swap?1:0],b=s.ants[o.swap?0:1];s.radius=40
  let was:Any=null
  for(let i=0;i<120;i++){
    was={a:[a.vx,a.vy],b:[b.vx,b.vy]}
    const mine=go(k,0,!!o.dash&&i===6),other=o.head?go(-k,0,!!o.dash&&i===6):still
    tick(id,s,...(o.swap?[other,mine]:[mine,other]))
    if(gap(a,b)<2.6&&Math.abs(b.vx-was.b[0])>1)break
  }
  const out={before:was,a:[a.vx*k,a.vy],b:[b.vx*k,b.vy],crossed:(b.x-a.x)*k<0,weight:contactMass(s,b)}
  release(s);return out
}
for(const id of ['sumo','cookie','soccer','berry']){
  const dash=id==='sumo',h=hit(id,{dash}),old=Math.abs(h.before.a[0])
  check(id+': push lost or gained in a hit',100*Math.abs(h.a[0]+h.b[0]-old)/old,15,'%','momentum is kept, less what the feet hold')
  check(id+': energy after a hit',100*(h.a[0]**2+h.b[0]**2)/old**2,100,'%','a hit can only lose energy')
  // Sumo and Cookie Crumble count only part of the extra weight in a hit.
  const heavy=hit(id,{dash,m1:2}),want=2/(1+(dash||id==='cookie'?heavy.weight:2))
  check(id+': knockback of a heavier ant, away from the formula by',100*Math.abs(heavy.b[0]/h.b[0]-want)/want,3,'%',`which gives ${want.toFixed(2)} of a normal ant's`)
  const m=hit(id,{dash,flip:true}),diff=Math.max(Math.abs(m.b[0]-h.b[0]),Math.abs(m.a[0]-h.a[0]))
  check(id+': the same hit from the other side differs by',diff,.02,'')
  const q=hit(id,{dash,swap:true})
  check(id+': the same hit with the players swapped differs by',Math.max(Math.abs(q.b[0]-h.b[0]),Math.abs(q.a[0]-h.a[0])),.02,'')
  const both=hit(id,{dash,head:true})
  check(id+': two ants running head on part unevenly by',Math.abs(both.a[0]+both.b[0]),.05,'')
  check(id+': ants pass through each other head on',+both.crossed,0,'')
}
{ const turn=[0,.3,.6].map(off=>{const h=hit('sumo',{dash:true,off});return h.b[0]})
  check('sumo: a hit off center pushes less than a square one',turn[1]/turn[0],1,'times') }

console.log('Fair when both act at once')
// Two ants in mirrored places press the same thing on the same tick. Over many starts, each should win about half.
{ let left=0;const n=200
  for(let i=0;i<n;i++){
    const s=initDuel((games as Any).soccer,[0,1].map(k=>({id:String(k),lives:5,power:1,speed:1,shield:0})),i+18) as Any
    s.pause=0;s.tick=i;Object.assign(s.pea,{x:0,y:0,vx:0,vy:0});Object.assign(s.ants[0],{x:-1.6,y:0,vx:0,vy:0});Object.assign(s.ants[1],{x:1.6,y:0,vx:0,vy:0})
    tick('soccer',s,go(1,0,true),go(-1,0,true));left+=+(s.pea.vx>.01)+.5*+(Math.abs(s.pea.vx)<=.01)
  }
  check('soccer: two kicks at once favor one side by',100*Math.abs(left/n-.5),8,'pts','an even contest is 0') }
for(const id of ['crumb','sumo','cookie']){
  const s=stage(id,[{x:-3,y:0,facing:Math.PI/2},{x:3,y:0,facing:-Math.PI/2}]),[a,b]=s.ants
  for(let i=0;i<40;i++)tick(id,s,go(1,0,i===20),go(-1,0,i===20))
  check(id+': two dashes at once leave the ants uneven by',Math.abs(a.x+b.x)+Math.abs(a.vx+b.vx),.1,'');release(s)
}

console.log('Room for every ant')
for(const id of ['crumb','berry','soccer'])for(const n of [2,4]){
  const s=stage(id,Array.from({length:n},(_,i)=>({x:3*Math.cos(i*6.28/n),y:3*Math.sin(i*6.28/n)})))
  const to=id==='crumb'?[10,10]:[9.4,0];let least=9
  for(let i=0;i<420;i++){
    if(id==='berry')for(const p of s.ants)p.safe=9
    tick(id,s,...s.ants.map((p:Any)=>{const d=Math.hypot(to[0]-p.x,to[1]-p.y)||1;return go((to[0]-p.x)/d,(to[1]-p.y)/d)}))
    if(i>60)for(const [j,a] of s.ants.entries())for(const b of s.ants.slice(j+1))least=Math.min(least,gap(a,b))
  }
  check(`${id}: ${n} ants pushed against the edge keep their width`,100*least/body,97,'%','',true)
}

console.log('Things that fly, roll and slide')
{ const b={from:{x:0,y:0},x:6,y:0,age:0,id:''} as Any,h:number[]=[];for(let i=0;i<=flight;i++){b.age=i;h.push(arc(b).h)}
  const pull=h.slice(2).map((v,i)=>-(v-2*h[i+1]+h[i]));check('berry: gravity changes along a throw by',100*(Math.max(...pull)-Math.min(...pull))/Math.max(...pull),1,'%','a thrown thing follows one curve') }
{ const s=stage('soccer',[{x:-8,y:-5},{x:8,y:-5}]);Object.assign(s.pea,{x:0,y:3,vx:3,vy:18,last:''})
  let grew=0,bounced=0,old=speed(s.pea)
  for(let i=0;i<200;i++){const dir=Math.sign(s.pea.vy);tick('soccer',s);if(Math.sign(s.pea.vy)!==dir&&!bounced)bounced=speed(s.pea)/old;grew=Math.max(grew,speed(s.pea)-old);old=speed(s.pea)}
  check('soccer: the pea speeds up by itself by',grew,0,'')
  check('soccer: speed the pea keeps off a wall',100*bounced,95,'%','a bounce always loses some') }
{ const s=stage('curl',[{},{}]);s.stones=[{id:'0',x:-3,y:0,vx:.5,vy:0},{id:'1',x:0,y:.4,vx:0,vy:0}]
  let push=0,energy=0;for(let i=0;i<40;i++){
    const m=(k:string)=>s.stones.reduce((t:number,c:Any)=>t+c[k],0),e=()=>s.stones.reduce((t:number,c:Any)=>t+c.vx**2+c.vy**2,0),x=m('vx'),y=m('vy'),was=e()
    tick('curl',s);push=Math.max(push,Math.hypot(m('vx')-x*.92,m('vy')-y*.92));energy=Math.max(energy,e()-was)
  }
  check('curling: push lost or gained when crumbs collide',push,.001,'')
  check('curling: energy gained when crumbs collide',energy,0,'') }
{ const s=stage('curl',[{},{}]);for(let i=0;i<30;i++)tick('curl',s,go(0,0,true))
  // The aim keeps drifting, so ask where it will land on the tick it leaves.
  s.tick++;const aim=landing(s,0);s.tick--;tick('curl',s)
  const c=s.stones[0];for(let i=0;i<200;i++)tick('curl',s)
  check('curling: a crumb stops away from where the aim showed by',c?gap(c,aim):99,.1,'','an ant is 1.34 wide') }
console.log(`\n${passed} passed, ${failed} failed`)
process.exitCode=failed?1:0
