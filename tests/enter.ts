// Browser smoke for keyboard recommendations and a practice duel.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'

declare global {interface Window { crownOffset():number; walkAcrossMap():{steps:number[],rest:number} }}
const outDir='test-results/keyboard-'+process.pid
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'lesson-camera',enforce:'pre',
  transform(source,id){
    if(id.endsWith('/client/main.ts'))return source+`
      import {bird} from './zoom.ts'
      import {hills} from '../sim/board.ts'
      import {stands} from './crowd.ts'
      window.walkAcrossMap=()=>{
        const s=structuredClone(world),a=s.players[1].ant
        // A person holding a direction has no route. Replay a steady
        // stretch of their walk while the viewer stays on the map.
        const start=performance.now()/1000
        resetZoom()
        a.vx=12
        const positions=[]
        for(let i=1;i<=60;i++){
          a.x+=.2
          if(drawYard(s,start+i/60)&&i>48)positions.push(stands['1'].x*6)
        }
        return {steps:positions,rest:stands['1'].rest}
      }
      window.crownOffset=()=>{
        const hill=hills[world.players[0].home]
        return Math.hypot(bird.x-hill.x,bird.z-hill.z)
      }`
  }
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1080,height:680}})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.addInitScript(()=>Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{a[0]=1;return a}}))
  await page.goto('http://ant.test/')
  page.setDefaultTimeout(60000)
  const click=async(cmd:string)=>page.locator('[data-cmd="'+cmd+'"]').click()
  await click('local')
  await click('start')
  await page.waitForSelector('[data-cmd=continue]')
  await page.waitForTimeout(950)
  await page.screenshot({path:'test-results/tour.png'})
  const offset=await page.evaluate(()=>window.crownOffset())
  assert.ok(offset<.1,'First lesson should center on the home crown')
  for(let n=0;n<3;n++){
    if(await page.getAttribute('body','data-screen')!=='tour')break
    await page.keyboard.press('Enter')
    await page.evaluate(()=>new Promise(requestAnimationFrame))
  }
  await page.waitForSelector('body[data-screen=yard] .picked')
  assert.equal(await page.locator('.leaders > div').count(),2)
  await page.screenshot({path:'test-results/place.png'})
  const {steps,rest}=await page.evaluate(()=>window.walkAcrossMap())
  assert.equal(steps.length,12,'render every step of the other player')
  assert.ok(steps.slice(1).every((x,i)=>Math.abs(x-steps[i]-.2)<.03),'stay on the walking path')
  assert.ok(rest<.01,'a walking ant should not step aside like a parked one')
  await page.keyboard.down('Enter')
  await page.waitForSelector('[data-cmd=next].picked')
  await page.keyboard.up('Enter')
  const picks=['Hold Enter']
  for(let i=0;i<7;i++){
    const state=await page.evaluate(()=>({
      step:document.querySelector('main')?.dataset.step??'',
      cmd:document.querySelector<HTMLElement>('.picked')?.dataset.cmd??''
    }))
    if(state.step.startsWith('2/'))break
    if(state.step.startsWith('1/march/')){
      // Attack opens behind your ant. From above, a target is already picked, and N moves on.
      assert.equal(await page.getAttribute('body','data-screen'),'walk')
      assert.match(await page.locator('.cue h2').textContent()??'',/Running|Attack with/)
      await page.keyboard.press('v')
      await page.waitForSelector('body[data-screen=yard] .forecast')
      picks.push(await page.locator('.picked').first().getAttribute('data-cmd')??'')
      await page.keyboard.press('n')
      await page.waitForFunction(()=>!document.querySelector('main')?.dataset.step?.startsWith('1/march/'))
      continue
    }
    picks.push(state.cmd)
    await page.keyboard.press('Enter')
    await page.waitForFunction(previous=>document.querySelector('main')?.dataset.step!==previous,state.step)
    await page.waitForFunction(()=>!document.querySelector('.cue h2')?.textContent?.startsWith('You took'))
    await page.evaluate(()=>new Promise(requestAnimationFrame))
  }
  console.log('Enter choices',picks.join(' '))
  assert.ok(picks.includes('next')&&picks.filter(cmd=>cmd.startsWith('spot-')).length>=1&&picks.length<=7)
  assert.match(await page.locator('main').getAttribute('data-step')??'',/^2\//)
  await page.keyboard.press('Escape')
  await click('exit')
  await click('home')
  await click('local')
  await click('practice')
  await page.locator('[data-game=sumo]').click()
  await page.waitForSelector('body[data-screen=duel]')
  await page.keyboard.press('Space')
  await page.screenshot({path:'test-results/keyboard-duel.png'})
  assert.deepEqual(errors,[])
  console.log('Enter-only turn and duel passed with no console errors')
}finally{await browser.close()}
