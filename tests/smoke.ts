import { build } from 'vite'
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
  page.setDefaultTimeout(60000)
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
  const click=async(cmd:string)=>page.click('[data-cmd="'+cmd+'"]',{timeout:60000})
  await click('walk')
  await page.waitForSelector('body[data-screen=walk]')
  await page.keyboard.down('w')
  await page.waitForTimeout(400)
  await page.keyboard.up('w')
  await shot('walk')
  await page.keyboard.press('Escape')
  await click('exit')
  await click('local')
  await shot('lobby')
  await click('ant-0')
  await page.waitForSelector('body[data-screen=picker]')
  await page.keyboard.press('ArrowLeft')
  await page.getByText('Silver ant',{exact:true}).waitFor()
  await shot('pick')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator('[data-cmd=ant-0]').textContent(),'Silver ant')
  await click('start')
  await page.waitForSelector('body[data-screen=yard]')
  assert.equal(await page.locator('.post').count(),38)
  assert.equal(await page.locator('.post:not(:empty)').count(),6)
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
  assert.match(await page.locator('.goal').textContent()??'',/Hold 3 crowns to win. You have 1/)
  const lines=await cue.locator(':scope > *').evaluateAll(nodes=>nodes.map(n=>n.getBoundingClientRect().top))
  assert.equal(lines.length,4)
  assert.ok(lines.every((y,i)=>y>500&&(!i||y>lines[i-1])))
  await shot('yard')
  await page.keyboard.press('v')
  await page.waitForSelector('body[data-screen=walk]')
  await shot('orders-walk')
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
  await phase('1/march')
  await click(home.slice(0,-1)+'4')
  await phase('1/march/'+home.slice(5,-1)+'4')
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
  await click(home)
  await phase('5/march/'+home.slice(5))
  await click('spot-'+across+'2')
  await page.waitForSelector('.route line')
  for(let i=0;i<4;i++){
    await click('less')
    await page.getByText(String(5-i),{exact:true}).and(page.locator('.orders b')).waitFor()
  }
  await click('go')
  await page.waitForSelector('body[data-screen=pile]')
  await shot('pile')
  await page.waitForSelector('body[data-screen=dive]')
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
