// Browser smoke for keyboard recommendations and a practice duel.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from 'vite'

const outDir='test-results/keyboard-'+process.pid
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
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
  for(let n=0;n<3;n++){
    if(await page.getAttribute('body','data-screen')!=='tour')break
    await page.keyboard.press('Enter')
    await page.evaluate(()=>new Promise(requestAnimationFrame))
  }
  await page.waitForSelector('body[data-screen=yard] .picked')
  const picks:string[]=[]
  for(let i=0;i<70;i++){
    const info=await page.evaluate(()=>({
      step:document.querySelector('main')?.dataset.step??'',
      cmd:document.querySelector<HTMLElement>('.picked')?.dataset.cmd??''
    }))
    if(info.step.startsWith('2/'))break
    if(info.cmd)picks.push(info.cmd)
    if(i===0)await page.screenshot({path:'test-results/place.png'})
    await page.keyboard.press('Enter')
    await page.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)})
  }
  console.log('Enter choices',picks.join(' '))
  assert.ok(picks.includes('next')&&picks.some(cmd=>cmd.startsWith('spot-'))&&picks.length<70)
  assert.match(await page.locator('main').getAttribute('data-step')??'',/^2\//)
  await page.keyboard.press('Escape')
  await click('exit')
  await click('local')
  await page.locator('[data-game=sumo]').click()
  await page.waitForSelector('body[data-screen=duel]')
  await page.keyboard.press('Space')
  await page.screenshot({path:'test-results/keyboard-duel.png'})
  assert.deepEqual(errors,[])
  console.log('Enter-only turn and duel passed with no console errors')
}finally{await browser.close()}
