// A colony with no spots must be able to start a fight without first gathering troops.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { build } from './browser-build.ts'

const outDir='test-results/exiles'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'last-spot',enforce:'pre',
  transform(source,id){
    if(id.endsWith('/client/main.ts'))return source.replace('    resetZoom()',`
      world=newWorld(0,2,5,0)
      for(const post of Object.values(world.posts))if(post.owner==='0')post.owner='1'
      world.active='1';world.phase='regroup';world.turn=2
      apply(world,'1',{type:'pass'})
      resetZoom()`)
  }
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  await page.route('http://ant.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.addInitScript(()=>localStorage.setItem('yardTour','seen'))
  await page.goto('http://ant.test/')
  await page.click('[data-cmd=local]')
  await page.click('[data-cmd=start]')
  await page.waitForSelector('.forecast')
  const cue=page.locator('.cue')
  assert.match(await cue.innerText(),/4 exiles/)
  assert.doesNotMatch(await cue.innerText(),/How many/)
  await page.keyboard.press('v')
  await page.waitForSelector('body[data-screen=walk]')
  assert.match(await cue.innerText(),/4 exiles/)
  assert.match(await cue.innerText(),/Enter Attack/)
  await page.keyboard.press('Enter')
  await page.waitForSelector('body[data-screen=brief]')
}finally{await browser.close()}
