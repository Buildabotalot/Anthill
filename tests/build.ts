// Exercise the word row, resource costs and board previews with a stocked colony.
import assert from 'node:assert/strict'
import {build} from './browser-build.ts'
import {chromium} from 'playwright'
const outDir='test-results/build-check'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'build-fixture',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/client/main.ts'))return code.replace('rounds,undefined,lineup','rounds,0,lineup').replace('    resetView()\n  }','    world.turn=17;world.phase="build";world.intro=0;world.players[+world.active].stock=[3,2,1,1];resetView()\n  }')
  }
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors:string[]=[]
  page.setDefaultTimeout(60000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.addInitScript(()=>{
    localStorage.setItem('yardTour','seen')
    Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{a[0]=1;return a}})
  })
  await page.goto('http://ant.test/')
  await page.click('[data-cmd=local]')
  await page.click('[data-cmd=start]')
  await page.waitForSelector('.builds .picked')
  const press=(key:string)=>page.keyboard.press(key)
  const label=page.locator('.builds .picked')
  await label.filter({hasText:'bigger head start'}).waitFor()
  await press('ArrowRight')
  await label.filter({hasText:'1 more ant'}).waitFor()
  await page.locator('.proposed').filter({hasText:'+1'}).waitFor()
  await page.waitForTimeout(800)
  await page.screenshot({path:'test-results/build-preview.png'})
  for(let i=0;i<14;i++)await press('ArrowDown')
  await page.waitForSelector('[data-cmd=next].picked')
  await press('ArrowUp')
  await label.filter({hasText:'1 more ant'}).waitFor()
  await press('ArrowRight')
  await label.filter({hasText:'shortcut'}).waitFor()
  await page.waitForSelector('.route .path')
  await press('Enter')
  await page.waitForSelector('[data-cmd=buy-dig]',{state:'detached'})
  assert.equal(await page.locator('[data-cmd=buy-wall]').count(),0)
  assert.match(await page.locator('.builds').textContent()??'',/Wall.*needs 1 more grit/)
  await press('n')
  await page.waitForSelector('main[data-step*="/march/"]')
  assert.deepEqual(errors,[])
  console.log('Compare, preview, buy, spend and skip passed')
}finally{await browser.close()}
