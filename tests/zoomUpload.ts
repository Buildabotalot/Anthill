// Exercise full-detail WebGL even on a software runner. Count allocations
// while zooming, not raster time. The smoke test checks the rendered image.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { build } from './browser-build.ts'
const outDir='test-results/zoom'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'zoom-trace',enforce:'pre',
  transform(code,id){
    if(id.endsWith('/client/arena.ts'))return code.replace(/^export const software=.*$/m,'export const software=false')
  },
  transformIndexHtml:{order:'pre',handler:s=>s.replace('src/client/main.ts','tests/zoomScene.ts')}
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:2})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.addInitScript(()=>{
    for(const method of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
      Object.defineProperty(WebGL2RenderingContext.prototype,method,{value:()=>{}})
    }
  })
  await page.goto('http://ant.test/')
  const trace=await page.waitForFunction(()=>Reflect.get(window,'zoomTrace'))
  const {start,end,created}=await trace.jsonValue()
  assert.deepEqual(errors,[])
  assert.ok(start>30&&end<4)
  assert.deepEqual(created,{})
  console.log('First map zoom allocated no programs, textures, vertex arrays or buffers')
}finally{await browser.close()}
