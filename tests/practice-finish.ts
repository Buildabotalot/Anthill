// Real menu and animation loop. Observe the return even if WebGL runs in software.
import { chromium } from 'playwright'
import { build } from './browser-build.ts'
import assert from 'node:assert/strict'
const outDir='test-results/practice-finish'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:960,height:600}})
  page.setDefaultTimeout(180000)
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.goto('http://ant.test/')
  for(const id of process.argv.length>2?process.argv.slice(2):['drain']){
    if(await page.getAttribute('body','data-screen')!=='practice'){
      await page.click('[data-cmd=local]')
      await page.click('[data-cmd=practice]')
    }
    await page.click('[data-game='+id+']')
    await page.waitForSelector('body[data-screen=duel]')
    const stats=await page.evaluate(async()=>{
      const gl=document.querySelector('canvas')!.getContext('webgl2')!
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      const renderer=gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
      const times:number[]=[]
      while(document.body.dataset.screen==='duel'&&times.length<2400){
        times.push(await new Promise<number>(resolve=>requestAnimationFrame(resolve)))
        if(times.at(-1)!-times[0]>150000)throw Error('Practice timed out')
      }
      return {renderer,frames:times.length,fps:Math.round(1000*(times.length-1)/(times.at(-1)!-times[0])),screen:document.body.dataset.screen}
    })
    console.log(id,stats)
    assert.equal(stats.screen,'result')
    await page.waitForSelector('body[data-screen=practice]')
    console.log(id,'returned to the list')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
