// Browser check for practice games. Advance the real sim with the browser's
// keyboard and pad inputs, sampling the same frames even on software WebGL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'

const outDir='test-results/practice'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'practice-check',enforce:'pre',
  transform(_,id){
    if(!id.endsWith('/client/main.ts'))return
    return `
      import {games} from '../sim/games.ts'
      import {stepDuel} from '../sim/mini.ts'
      import {drawDuel,camera,prepare} from './arena.ts'
      import {beginDuel,inputs} from './input.ts'
      import './style.css'
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{axes:[Number(window.pad||0),0],buttons:[{pressed:!!window.pressed}]}]})
      window.start=(id,seats,defender=-1)=>{
        const game=games[id],s=game.init(seats.map((_,i)=>({id:String(i),speed:1,power:1,shield:0,lives:5,defender:i===defender})),77)
        beginDuel(seats)
        prepare(id)
        const draw=()=>drawDuel(id,s,seats,0,game.over(s))
        window.brief=()=>drawDuel(id,s,seats,180)
        return new Promise(resolve=>{
          function ready(){
            draw()
            if(document.body.dataset.screen!=='duel')return requestAnimationFrame(ready)
            const fixed=camera.matrixWorld.clone()
            window.advance=t=>{
              while(s.tick<t&&!game.over(s))stepDuel(game,s,inputs(seats))
              draw()
              if(!fixed.equals(camera.matrixWorld))throw Error('moving camera')
              return s
            }
            resolve()
          }
          document.body.dataset.screen='loading'
          ready()
        })
      }
    `
  }
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1100,height:680}})
  const errors:string[]=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.goto('http://ant.test/')
  await page.waitForFunction(()=>typeof (window as any).start==='function')
  const snap=async(name:string)=>page.screenshot({path:'test-results/'+name+'.png'})
  const step=(t:number)=>page.evaluate(t=>(window as any).advance(t),t)
  // Two keyboards, each steering from the previous reading of the next ledge.
  const down=new Set<string>()
  async function hold(keys:string[]){
    for(const key of down)if(!keys.includes(key)){await page.keyboard.up(key);down.delete(key)}
    for(const key of keys)if(!down.has(key)){await page.keyboard.down(key);down.add(key)}
  }
  for(const slow of [false,true]){
    await page.evaluate(()=>(window as any).start('drain',[1,2]))
    let s=await step(0),seen=s
    for(let t=0;t<1500&&s.water<16;t+=6){
      const keys:string[]=[]
      if(!slow||t<180){
        for(const [i,p] of seen.ants.entries()){
          const dx=seen.ledges[p.layer+1]-p.x
          if(Math.abs(dx)>1.75)keys.push(i?(dx<0?'ArrowLeft':'ArrowRight'):(dx<0?'a':'d'))
          if(t%(i?72:66)===12)keys.push(i?'Enter':'Space')
        }
      }
      await hold(keys)
      if(t%12===0)seen=s
      s=await step(t+6)
      if(t===300)await snap(slow?'drain-slow':'drain-pair')
      if(await page.getAttribute('body','data-screen')==='result')break
    }
    await hold([])
    assert.equal(await page.getAttribute('body','data-screen'),'result')
    assert.ok(s.water<=16)
    if(slow){
      assert.ok(s.ants.every((p:any)=>p.layer<8))
      assert.deepEqual(s.scores,s.best)
    }else{
      assert.equal(Math.max(s.scores[0],s.scores[1]),16)
      assert.ok(Math.min(s.scores[0],s.scores[1])>=8)
    }
    console.log('Drain pair',s.tick,s.water,s.scores)
    await snap(slow?'drain-flood':'drain-rim')
  }
  await page.evaluate(()=>(window as any).start('crumb',[1,2]))
  await page.evaluate(()=>{
    const s=(window as any).advance(1)
    s.ants[0].x=-3
    s.ants[1].x=3
    s.bags[0]=[1,1,1]
    s.bags[1]=[3]
  })
  await step(2)
  for(const seat of ['.tl','.tr'])assert.match(await page.locator(seat).innerText(),/Return home!/)
  await snap('crumb-return')
  await page.evaluate(()=>(window as any).start('tunnels',[1,2]))
  await page.keyboard.down('a');await page.keyboard.down('ArrowUp')
  assert.match(await page.locator('.bc').innerText(),/4 s/)
  const secret=await step(239)
  assert.deepEqual(secret.picks,[])
  await snap('tunnels')
  const reveal=await step(269)
  assert.deepEqual(reveal.picks,[0,1])
  const [first,second]=reveal.prizes
  const winner=first%3+1===second?1:0
  assert.equal(reveal.scores[winner],4+Math.max(first,second))
  assert.equal(reveal.scores[1-winner],4)
  assert.match(await page.locator('.bc').innerText(),/beats|steals/)
  await snap('tunnels-reveal')
  await page.keyboard.up('a');await page.keyboard.up('ArrowUp')
  await page.keyboard.down('d');await page.keyboard.down('ArrowRight')
  const clash=await step(510)
  assert.deepEqual(clash.picks,[2,2]);assert.deepEqual(clash.banked,[0,0])
  assert.match(await page.locator('.bc').innerText(),/Clash!/)
  await snap('tunnels-clash')
  await step(1200)
  assert.equal(await page.getAttribute('body','data-screen'),'result')
  for(const defender of [-1,1]){
    await page.evaluate(i=>(window as any).start('tunnels',[1,2],i),defender)
    const tie=await step(1200)
    assert.equal(tie.tick,840)
    assert.equal(tie.scores[0],tie.scores[1])
    const text=await page.locator('.tc').innerText()
    assert.match(text,defender<0?/Draw/:/defender wins ties/)
    assert.match(text,/Tied at 4 points/)
    await snap(defender<0?'tunnels-draw':'tunnels-defender')
  }
  await page.evaluate(()=>(window as any).start('tunnels',[1,2,3,0]))
  await page.evaluate(()=>{(window as any).pad=-1})
  const four=await step(270)
  assert.deepEqual(four.picks.slice(0,3),[2,2,0])
  await snap('tunnels-four')
  await page.keyboard.up('d');await page.keyboard.up('ArrowRight')
  await page.evaluate(()=>(window as any).start('sumo',[0,1]))
  assert.match(await page.locator('.bc').innerText(),/or click\s+Dash/)
  await page.evaluate(()=>(window as any).brief())
  assert.match(await page.locator('.tc').innerText(),/use the mouse: hold to move, click to dash/)
  await page.evaluate(()=>(window as any).start('sumo',[0,1]))
  const start=await step(0)
  const local=start.ants[1]
  await page.mouse.move(550,340)
  await page.mouse.down()
  const run=await step(12)
  assert.ok(Math.hypot(run.ants[1].x,run.ants[1].y)<3.1)
  assert.equal(run.ants[1].cooldown,0)
  await page.mouse.move(810,340,{steps:5})
  const steer=await step(23)
  await page.mouse.up()
  const right=steer.ants[1].vx*local.y-steer.ants[1].vy*local.x
  assert.ok(right>0,'turn right from the local seat')
  const stop=await step(36)
  assert.equal(stop.ants[1].cooldown,0,'dragging does not dash')
  await page.mouse.click(550,290)
  const dash=await step(37)
  assert.equal(dash.ants[1].cooldown,60)
  assert.equal(dash.ants[0].cooldown,0)
  await snap('sumo-mouse')
  await page.evaluate(()=>(window as any).start('sumo',[1,2]))
  await page.mouse.click(550,340)
  const shared=await step(1)
  assert.equal(shared.ants[0].cooldown,60)
  assert.equal(shared.ants[1].cooldown,0)
  await page.evaluate(()=>(window as any).start('sumo',[1,2]))
  await page.mouse.move(550,340)
  await page.mouse.down()
  await page.mouse.move(700,340)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  assert.equal((await step(2)).ants[0].cooldown,0,'no dash after losing focus')
  await page.evaluate(()=>(window as any).start('cookie',[1,0]))
  assert.match(await page.locator('.bc').innerText(),/or click\s+Lunge/)
  const biscuit=(await step(0)).ants[0]
  await page.mouse.click(550,340)
  const lunge=(await step(1)).ants[0]
  assert.ok(lunge.cooldown>0,'a click lunges')
  assert.ok(lunge.vx*-biscuit.x+lunge.vy*-biscuit.y>0,'toward the click, in the middle')
  console.log('Sumo and Cookie passed mouse movement, drag, dash and local seat selection')
  await page.evaluate(()=>(window as any).start('toss',[1,2]))
  await page.keyboard.down('d');await page.keyboard.down('ArrowLeft')
  await step(8)
  await page.keyboard.up('d');await page.keyboard.up('ArrowLeft')
  await page.keyboard.down('Space');await page.keyboard.down('Enter')
  await step(46)
  await snap('toss-aim')
  await page.keyboard.up('Space');await page.keyboard.up('Enter')
  const flight=await step(65)
  assert.ok(flight.discs.every((d:{left:number})=>d.left===4))
  await snap('toss-flight')
  const score=await step(115)
  assert.ok(score.scores[0]>0&&score.scores[1]>0)
  const displayed=await page.locator('main > div > b + div.big').allTextContents()
  // A fraction of a point can decide the spot even if both totals round to 44.
  assert.deepEqual(displayed,[0,1].map(i=>'Best '+score.scores[i]))
  await page.mouse.move(530,380)
  await page.mouse.down()
  await page.mouse.move(495,510)
  await step(118)
  await page.mouse.up()
  const thrown=await step(125)
  assert.equal(thrown.discs[0].left,3)
  assert.equal(thrown.discs[1].left,4)
  await snap('toss-flick')
  await page.evaluate(()=>(window as any).start('toss',[3,0,0,0]))
  await page.evaluate(()=>{(window as any).pad=.5;(window as any).pressed=true})
  await step(40)
  await page.evaluate(()=>{(window as any).pressed=false})
  const pads=await step(50)
  assert.equal(pads.discs[0].left,4)
  await snap('toss-four')
  console.log('Cap Toss passed shared keyboards, pointer flick, four ants and pad release')
  for(const id of ['hose','berry','crumb','drain','hoops','draw','twig','soccer']){
    await page.evaluate(id=>(window as any).start(id,[1,3]),id)
    const warmup=id==='draw'?180:0
    if(warmup)await step(warmup)
    await page.keyboard.down('d')
    await page.keyboard.down('Space')
    await page.evaluate(()=>{(window as any).pad=-1;(window as any).pressed=true})
    const active=await step(warmup+6)
    assert.equal(active.ants.length,2)
    if(id==='berry')assert.ok(active.ants.every((p:any)=>p.buffer===6))
    else if(id==='hoops')assert.ok(active.nuts.every((n:any)=>n.held===6))
    else if(id==='draw')assert.equal(active.early.length,2)
    else if(id==='hose'||id==='twig')assert.ok(active.ants.every((p:any)=>p.hop>0))
    else if(id==='drain')assert.ok(active.ants.every((p:any)=>p.height>0))
    else assert.ok(active.ants.every((p:any)=>p.cooldown>0))
    await page.keyboard.up('Space')
    await page.keyboard.up('d')
    await page.evaluate(()=>{(window as any).pad=0;(window as any).pressed=false})
    await step(warmup+75)
    await snap('practice-'+id)
    if(id==='hoops'){
      assert.match(await page.locator('.tl').innerText(),/Short\. More power/)
      await step(1400)
      assert.equal(await page.getAttribute('body','data-screen'),'result')
      const lastShot=await page.locator('.tl').innerText()
      assert.match(lastShot,/Short/)
      assert.doesNotMatch(lastShot,/More power/)
    }
    if(id==='berry')assert.match(await page.locator('.tc').innerText(),/Safe for/)
    console.log(id,'passed keyboard and pad on the same screen')
  }
  // One leads and the other answers, each on their own signal.
  await page.evaluate(()=>(window as any).start('tug',[1,3]))
  let tug=await step(17)
  while(!tug.call)tug=await step(tug.tick+1)
  for(const [i,cue,title] of [[0,'call',/, pull!$/],[1,'answer',/^Pull back!$/]] as const){
    const before=await step(tug[cue]+15)
    assert.match(await page.locator('.tc').innerText(),title)
    await page.keyboard.down('Space')
    await page.evaluate(()=>{(window as any).pressed=true})
    tug=await step(tug[cue]+20)
    await page.keyboard.up('Space')
    await page.evaluate(()=>{(window as any).pressed=false})
    assert.equal(tug.scores[i]-before.scores[i],3,'pull '+cue)
  }
  await snap('practice-tug')
  console.log('tug passed a pull and an answer')
  for(const id of ['curl','jump','sprint','snail','bubble']){
    await page.evaluate(id=>(window as any).start(id,[1,3]),id)
    const when:Record<string,number>={curl:12,jump:40,sprint:68,snail:58,bubble:2}
    const t=when[id]
    if(id==='sprint'){
      await step(t-15)
      assert.equal(await page.locator('.tc').innerText(),'Step!')
    }
    const before=await step(t)
    await page.keyboard.down('Space')
    await page.evaluate(()=>{(window as any).pressed=true})
    const active=await step(t+6)
    await page.keyboard.up('Space')
    await page.evaluate(()=>{(window as any).pressed=false})
    const after=await step(t+8)
    if(id==='sprint')assert.equal(after.scores[0]-before.scores[0],3)
    if(id==='curl')assert.equal(after.stones.length,2)
    else if(id==='jump'||id==='bubble')assert.ok(active.ants.every((p:any)=>p.height>0))
    else for(const i of [0,1])assert.ok(after.scores[i]>before.scores[i],id+' seat '+i)
    await snap('practice-'+id)
    await step(1400)
    assert.equal(await page.getAttribute('body','data-screen'),'result')
    if(id==='snail')assert.doesNotMatch(await page.locator('main').innerText(),/Wait|Poke!|Hiding/)
    console.log(id,'two local players through result')
  }
  assert.deepEqual(errors,[])
  console.log('Three Tunnels passed two keyboards, shared picks, gamepad, four ants and a fixed camera')
}finally{await browser.close()}
