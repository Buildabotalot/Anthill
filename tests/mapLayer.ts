// Exercise the real multisample resolve and depth occlusion on a small canvas.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'
const dir='test-results/layer'
await build({configFile:false,logLevel:'error',publicDir:false,build:{
  target:'esnext',outDir:dir,emptyOutDir:true,
  lib:{entry:'tests/layerScene.ts',formats:['es'],fileName:()=> 'scene.js'}
}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage()
  const errors:string[]=[]
  page.on('console',m=>{if(m.type()==='error'||m.text().includes('GL_INVALID'))errors.push(m.text())})
  await page.route('http://layer.test/**',r=>r.request().url().endsWith('/scene.js')
    ?r.fulfill({path:dir+'/scene.js'}):r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto('http://layer.test/')
  const frames=await page.evaluate(async()=>{
    const path='./scene.js'
    return (await import(path)).check()
  })
  assert.deepEqual(errors,[])
  assert.deepEqual(frames.map((f:number[])=>f[0]),[1,1,1,2,3,3,4])
  assert.deepEqual(frames.map((f:number[])=>f.slice(1)),[
    [255,0,0],[255,0,0],[0,255,0],[0,255,0],[255,0,0],[255,0,0],[255,0,0]
  ])
  console.log('Cached depth, foreground movement, resize, invalidation and live camera passed')
}finally{await browser.close()}
