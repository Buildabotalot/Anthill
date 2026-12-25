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
        window.result=()=>drawDuel(id,s,seats,0,true)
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
  for(const id of ['cookie','crumb','twig']){
    await page.evaluate(id=>(window as any).start(id,[1,0]),id)
    await snap('locate-'+id)
    const marks=page.locator('.duel-pointer')
    assert.equal(await marks.count(),1,'show just the local player against a bot')
    const before=await marks.boundingBox()
    assert.ok(before&&before.x>0&&before.y>0&&before.x<1100&&before.y<680)
    await page.keyboard.down('w')
    await step(12)
    const after=await marks.boundingBox({timeout:1000})
    if(id==='twig'){
      const fall=await step(24)
      assert.ok(fall.ants[0].offAt!==undefined)
      assert.equal(await marks.count(),0)
    }
    await page.keyboard.up('w')
    assert.ok(after&&Math.abs(before.y-after.y)>2,'the pointer follows the ant')
    await page.evaluate(id=>(window as any).start(id,[1,2]),id)
    assert.equal(await marks.count(),2,'mark both keyboard players')
    await snap('locate-pair-'+id)
  }
  for(const [id,tip] of [['cookie',/breaks/],['curl',/hold.*release/i],['toss',/closest throw/i],['berry',/All ants protected/]] as const){
    await page.evaluate(id=>(window as any).start(id,[1,2]),id)
    if(id!=='berry')await page.evaluate(()=>(window as any).brief())
    assert.match(await page.locator('.tc').innerText(),tip)
    await snap('tip-'+id)
  }
  await page.evaluate(()=>(window as any).start('hoops',[1,2]))
  await page.keyboard.down('Space')
  await step(10)
  await page.keyboard.up('Space')
  await step(50)
  assert.match(await page.locator('.tl').innerText(),/Short/)
  await step(85)
  assert.match(await page.locator('.tl').innerText(),/Short/)
  await snap('hoops-miss')
  for(const [id,beat,label] of [['sprint',69,'Step!'],['tug',34,'Pull!']] as const){
    await page.evaluate(id=>(window as any).start(id,[1,2]),id)
    await step(beat-15)
    assert.equal(await page.locator('.tc').innerText(),'Get set')
    await step(beat)
    assert.equal(await page.locator('.tc').innerText(),label)
    await page.keyboard.press('Space')
    assert.equal((await step(beat+1)).scores[0],7)
  }
  await page.evaluate(()=>(window as any).start('tunnels',[1,2]))
  await page.keyboard.down('a')
  await page.keyboard.down('ArrowLeft')
  const tie=await step(1200)
  await page.keyboard.up('a')
  await page.keyboard.up('ArrowLeft')
  assert.deepEqual(tie.scores,{'0':4,'1':4})
  assert.match(await page.locator('.tc').innerText(),/4–4 tie.*first in play order/i)
  await snap('tunnels-tie')
  await page.evaluate(()=>(window as any).start('hoops',[1,2],1))
  await step(1080)
  assert.match(await page.locator('.tc').innerText(),/0–0 tie.*Defender holds the spot/)
  await page.evaluate(()=>(window as any).start('sumo',[1,2],1))
  // A result-screen fixture only. Current Sumo plays until elimination.
  await page.evaluate(()=>(window as any).result())
  assert.match(await page.locator('.tc').innerText(),/lives tie.*Defender holds the spot/)
  await snap('sumo-tie')
  await page.evaluate(()=>(window as any).start('sumo',[1,2]))
  const opening=await step(1)
  await page.mouse.move(400,350)
  await page.mouse.down()
  await page.mouse.move(500,350,{steps:4})
  const running=await step(28)
  assert.ok(running.ants[0].x>opening.ants[0].x+1,'drag right to steer')
  assert.equal(running.ants[0].dash,0)
  assert.ok(Math.abs(running.ants[1].x-opening.ants[1].x)<.01)
  await page.mouse.up()
  assert.ok((await step(30)).ants[0].dash>0,'release to dash')
  await snap('sumo-drag')
  await page.evaluate(()=>(window as any).start('sumo',[1,2]))
  await page.mouse.click(420,310)
  assert.ok((await step(2)).ants[0].dash>0,'quick click between frames')
  await page.evaluate(()=>(window as any).start('sumo',[1,2]))
  await page.mouse.down()
  await page.mouse.move(520,310)
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
  await page.mouse.up()
  assert.equal((await step(2)).ants[0].dash,0,'no dash after losing focus')
  await page.evaluate(()=>(window as any).start('tunnels',[1,2]))
  await page.keyboard.down('a');await page.keyboard.down('ArrowUp')
  const secret=await step(119)
  assert.deepEqual(secret.picks,[])
  await snap('tunnels')
  const reveal=await step(149)
  assert.deepEqual(reveal.picks,[0,1])
  assert.equal(reveal.scores[0],4+reveal.prizes[0])
  assert.equal(reveal.scores[1],4+reveal.prizes[1])
  await snap('tunnels-reveal')
  await page.keyboard.up('a');await page.keyboard.up('ArrowUp')
  await page.keyboard.down('d');await page.keyboard.down('ArrowRight')
  const clash=await step(312)
  assert.deepEqual(clash.picks,[2,2]);assert.deepEqual(clash.banked,[0,0])
  await snap('tunnels-clash')
  await step(1200)
  assert.equal(await page.getAttribute('body','data-screen'),'result')
  await page.evaluate(()=>(window as any).start('tunnels',[1,2,3,0]))
  await page.evaluate(()=>{(window as any).pad=-1})
  const four=await step(150)
  assert.deepEqual(four.picks.slice(0,3),[2,2,0])
  await snap('tunnels-four')
  await page.keyboard.up('d');await page.keyboard.up('ArrowRight')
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
  const displayed=await page.locator('main > div > div.big').allTextContents()
  // A lead of a tenth can decide the post even if both totals round to 44.
  assert.deepEqual(displayed,[0,1].map(i=>String(score.scores[i])))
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
    await page.keyboard.down('d')
    await page.keyboard.down('Space')
    await page.evaluate(()=>{(window as any).pad=-1;(window as any).pressed=true})
    const active=await step(6)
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
    await step(75)
    await snap('practice-'+id)
    console.log(id,'passed keyboard and pad on the same screen')
  }
  for(const id of ['curl','jump','sprint','snail','bubble','tug']){
    await page.evaluate(id=>(window as any).start(id,[1,3]),id)
    const when:Record<string,number>={curl:12,jump:40,sprint:68,snail:38,bubble:2,tug:33}
    const t=when[id]
    const before=await step(t)
    await page.keyboard.down('Space')
    await page.evaluate(()=>{(window as any).pressed=true})
    const active=await step(t+6)
    await page.keyboard.up('Space')
    await page.evaluate(()=>{(window as any).pressed=false})
    const after=await step(t+8)
    if(id==='curl')assert.equal(after.stones.length,2)
    else if(id==='jump'||id==='bubble')assert.ok(active.ants.every((p:any)=>p.height>0))
    else for(const i of [0,1])assert.ok(after.scores[i]>before.scores[i],id+' seat '+i)
    await snap('practice-'+id)
    await step(1400)
    assert.equal(await page.getAttribute('body','data-screen'),'result')
    console.log(id,'two local players through result')
  }
  assert.deepEqual(errors,[])
  console.log('Three Tunnels passed two keyboards, shared picks, gamepad, four ants and a fixed camera')
}finally{await browser.close()}
