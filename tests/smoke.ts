import { build } from './browser-build.ts'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Serve only the production build in memory, including in a sandbox with no sockets.
await build({ logLevel: 'error' })
await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', ...(process.env.SINGLE_PROCESS ? ['--single-process'] : [])]
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  // Seed the local match so the host always opens this browser scenario.
  await page.addInitScript(()=>{
    const original=crypto.getRandomValues.bind(crypto)
    Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{
      if(a instanceof Uint32Array&&a.length===1){a[0]=1;return a}
      return original(a)
    }})
  })
  // Software WebGL can take several seconds to draw one frame. Only scale
  // Playwright's waits for page elements, never the game clock or inputs.
  const wait=Number(process.env.SMOKE_WAIT_MS)||0
  page.setDefaultTimeout(wait||60000)
  const errors: string[] = []
  page.on('pageerror', e => { console.error(e); errors.push(e.message) })
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.route('http://ant.test/**', route => {
    const path = new URL(route.request().url()).pathname
    return route.fulfill({ path: 'dist' + (path === '/' ? '/index.html' : path) })
  })
  await page.goto('http://ant.test/')
  await page.waitForSelector('body[data-screen="menu"]')
  async function shot(name:string){
    if(!['dive','pile','map-duel'].includes(name))await page.waitForTimeout(950)
    await page.screenshot({path:'test-results/'+name+'.png'})
  }
  await shot('title')
  const click=async(cmd:string)=>page.click('[data-cmd="'+cmd+'"]',{timeout:wait||60000})
  await click('walk')
  await page.waitForSelector('body[data-screen=walk]')
  await page.keyboard.down('w')
  await page.waitForTimeout(400)
  await page.keyboard.up('w')
  await shot('walk')
  await page.keyboard.press('Escape')
  await click('exit')
  await click('local')
  assert.equal(await page.locator('[data-cmd=count]').textContent(),'2 colonies')
  await shot('lobby')
  const selected=async(level:string)=>assert.ok(await page.locator('[data-cmd=bots-'+level+']').evaluate(b=>b.classList.contains('on')))
  await selected('Easy')
  await click('bots-Smart')
  await selected('Smart')
  await click('bots-Easy')
  // This scenario needs the four-colony truce and the direct corner crossing.
  await click('count')
  await click('count')
  await click('ant-0')
  await page.waitForSelector('body[data-screen=picker]')
  await page.keyboard.press('ArrowLeft')
  await page.getByText('Silver ant',{exact:true}).waitFor()
  await shot('pick')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('[data-cmd=ant-0]').textContent(),'Silver ant')
  await click('start')
  // The tour goes at the player's own pace.
  await page.waitForSelector('body[data-screen=tour]')
  for(let i=0;i<3;i++){await page.keyboard.press('Enter');await page.waitForTimeout(200)}
  await page.waitForSelector('body[data-screen=yard]')
  assert.equal(await page.locator('.post').count(),38)
  // Your six spots, and the one next door a rival holds.
  assert.equal(await page.locator('.post:not(:empty)').count(),7)
  await page.keyboard.down('Tab')
  await page.waitForSelector('.who')
  assert.equal(await page.locator('.post:not(:empty)').count(),38)
  await page.keyboard.up('Tab')
  await page.waitForSelector('.leaders')
  const hidden=await page.locator('.post').evaluateAll(nodes=>nodes.filter(n=>{
    const b=n.getBoundingClientRect()
    return document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)?.closest('.post')!==n
  }).map(n=>n.getAttribute('aria-label')))
  assert.deepEqual(hidden,[])
  const cue=page.locator('.cue')
  assert.equal(await cue.locator('.steps b').textContent(),'Place')
  assert.match(await cue.locator('h2').textContent()??'',/5 new ants/)
  assert.match(await cue.locator('p').textContent()??'',/harder to take/)
  assert.match(await cue.locator('.keys').textContent()??'',/Enter Place 1.*Hold Enter Place all/)
  assert.match(await page.locator('.goal').textContent()??'',/Hold 3 crowns until your next turn to win/)
  const lines=await cue.locator(':scope > *').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top))
  assert.equal(lines.length,4)
  assert.ok(lines.every((y,i)=>y>500&&(!i||y>lines[i-1])))
  await shot('yard')
  await page.locator('.post.valid[aria-label*=" crown"]').hover()
  await cue.locator('p').filter({hasText:/crown.*Makes 1 new ant/}).waitFor({timeout:wait||3000})
  await page.mouse.move(1,1)
  await page.keyboard.press('v')
  await page.waitForSelector('body[data-screen=walk]')
  await shot('orders-walk')
  assert.match(await cue.locator('h2').innerText(),/here\?/)
  assert.equal(await page.locator('.way').count(),0,'No turn arrow when standing on the suggested spot')
  await page.keyboard.press('v')
  await page.waitForSelector('body[data-screen=yard]')
  await page.keyboard.press('z')
  await page.waitForSelector('.hill-name')
  await page.waitForTimeout(1050)
  await shot('hill')
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('z')
  await page.waitForSelector('.area')
  await page.waitForTimeout(1050)
  const home=(await page.locator('.post.valid[data-cmd$="2"]').first().getAttribute('data-cmd'))!
  const across=({g:'w',w:'g',p:'s',s:'p'} as Record<string,string>)[home.at(-2)!]
  const phase=async(step:string)=>{
    await page.waitForSelector('body[data-screen=yard] main[data-step^="'+step+'/"]')
  }
  await click(home.slice(0,-1)+'4')
  await click('all')
  await click('next')
  await page.waitForSelector('body[data-screen=walk] .cue')
  await shot('attack-walk')
  // Both ways of choosing Back must return the followers, just like Escape.
  for(const control of ['click','pad']){
    // The first choice opens by itself.
    if(control==='pad')await page.keyboard.press('Enter')
    await page.locator('.cue [data-cmd=cancel]').waitFor({timeout:wait||3000})
    assert.match(await page.locator('.party').innerText(),/\d ants? with you/)
    if(control==='click')await click('cancel')
    else await page.evaluate(async()=>{
      const buttons=Array.from({length:16},(_,i)=>({pressed:i===1}))
      Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[{index:0,axes:[0,0],buttons}]})
      await new Promise(requestAnimationFrame)
      buttons[1].pressed=false
      await new Promise(requestAnimationFrame)
      Reflect.deleteProperty(navigator,'getGamepads')
    })
    await page.locator('.party:not(:has-text("with you"))').waitFor({timeout:wait||3000})
    assert.equal(await page.locator('.cue [data-cmd=cancel]').count(),0)
  }
  await page.keyboard.press('v')
  await phase('1/march')
  await page.waitForSelector('.route .path')
  await page.waitForSelector('.forecast')
  assert.match(await page.locator('.forecast').textContent()??'',/fight|ahead|behind.*Head start.*Win.*Lose/)
  await shot('attack')
  assert.ok(await page.locator('[data-cmd=spot-'+across+'2]').isDisabled())
  await click('next')
  await phase('1/regroup')
  await click('pass')
  await page.keyboard.down('Space')
  await phase('5/harvest')
  await page.keyboard.up('Space')
  await click(home)
  await click('all')
  await click('next')
  await phase('5/march')
  const enemy=page.locator('[data-cmd=spot-'+across+'2]')
  await enemy.hover()
  await page.waitForSelector('.route .path')
  await page.waitForSelector('[data-cmd=spot-'+across+'2].picked')
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowDown')
  await page.locator('.forecast').filter({hasText:'Head start'}).waitFor()
  await shot('forecast')
  // The dive can finish between two Playwright calls. Observe it from
  // before the order, even if the renderer is blocked taking a picture.
  await page.evaluate(()=>{
    const seen=new MutationObserver(()=>{
      if(document.body.dataset.screen==='dive'){
        document.body.dataset.sawDive='yes'
        seen.disconnect()
      }
    })
    seen.observe(document.body,{attributes:true,attributeFilter:['data-screen']})
  })
  await page.keyboard.press('Enter')
  await page.waitForSelector('body[data-saw-dive=yes]')
  await shot('dive')
  await page.waitForSelector('body[data-screen=duel]')
  await page.keyboard.press('Space')
  await shot('map-duel')
  await page.goto('http://ant.test/ants.html')
  await page.waitForSelector('body[data-screen=picker]')
  await shot('ant')
  await page.goto("http://ant.test/")
  for (const id of ["sumo","cookie"]) {
    await click('local')
    await click('practice')
    await page.click("[data-game="+id+"]")
    await page.waitForSelector("body[data-screen=duel]")
    await page.keyboard.down("d")
    await page.keyboard.press("Space")
    await page.waitForTimeout(350)
    await page.keyboard.up("d")
    await page.screenshot({path:"test-results/"+id+".png"})
    await page.keyboard.press("Escape")
    await click("exit")
  }
  assert.deepEqual(errors, [])
  console.log('Browser smoke passed, 0 console errors')
} finally {
  await browser.close()
}
