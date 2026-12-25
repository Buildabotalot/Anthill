import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'
import { species, speciesKeys } from '../src/sim/species.ts'
import { kinds } from '../src/sim/content.ts'

const outDir='test-results/free-walk'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1280,height:800}})
  page.setDefaultTimeout(60000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  await page.route('http://ant.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  async function shot(id:string){
    await page.waitForTimeout(800)
    await page.screenshot({path:'test-results/'+id+'.png'})
  }
  await page.goto('http://ant.test/ants.html')
  await page.waitForSelector('[data-cmd=spin]')
  await page.keyboard.press('Space')
  await page.getByText('Rotate',{exact:true}).waitFor()
  for(const key of speciesKeys){
    await page.getByRole('heading',{name:species[key].name,exact:true}).waitFor()
    for(const name of ['Champion',...kinds.map(k=>k.troop)]){
      await page.getByRole('button',{name:new RegExp(name)}).waitFor()
      if(key==='fire'||name==='Champion')await shot(key+'-'+name)
      await page.keyboard.press('ArrowDown')
    }
    await page.keyboard.press('ArrowRight')
  }
  await page.keyboard.press('Equal')
  await page.mouse.move(380,320)
  await page.mouse.down()
  await page.mouse.move(490,320)
  await page.mouse.up()
  await shot('rotated')
  assert.deepEqual(errors,[])
  console.log('Turntable passed for all six species and five castes')
  await page.goto('http://ant.test/?walk')
  await page.waitForSelector('body[data-screen=walk]')
  await shot('trail')
  await page.keyboard.down('ArrowUp')
  await page.keyboard.press('ShiftLeft')
  await page.waitForTimeout(500)
  await page.keyboard.press('f')
  await page.waitForTimeout(260)
  await page.keyboard.up('ArrowUp')
  await page.keyboard.press('y')
  await page.getByText('From behind').waitFor()
  await page.keyboard.press('y')
  await page.getByText('From above').waitFor()
  await shot('trail-turn')
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-cmd=exit]')
  assert.deepEqual(errors,[])
  console.log('Walk link, dash, jump, both views and pause passed with no console errors')
}finally{await browser.close()}
