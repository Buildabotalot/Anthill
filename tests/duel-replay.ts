// node tests/duel-replay.ts — check actual server and browser snapshots, including chunk poses.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'
import { replay } from './duel-frames.ts'

const dir='test-results/replay'
await build({configFile:false,logLevel:'error',publicDir:false,build:{
  target:'esnext',outDir:dir,emptyOutDir:true,
  lib:{entry:'tests/duel-frames.ts',formats:['es'],fileName:()=> 'frames.js'}
}})
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  args:process.env.SINGLE_PROCESS?['--single-process','--enable-unsafe-swiftshader']:[]
})
try{
  const page=await browser.newPage()
  await page.route('http://ant.test/**',route=>route.request().url().endsWith('/frames.js')
    ?route.fulfill({path:dir+'/frames.js'})
    :route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto('http://ant.test/')
  const actual:string[]=await page.evaluate(async()=>{
    const module='./frames.js'
    return (await import(module)).replay()
  })
  const expected=replay()
  assert.equal(actual.length,expected.length)
  expected.forEach((frame,i)=>{
    const {id,tick}=JSON.parse(frame)
    if(actual[i]!==frame){
      const at=[...frame].findIndex((c,j)=>c!==actual[i][j])
      console.error('Snapshot',i,frame.slice(at-50,at+55),actual[i].slice(at-50,at+55))
    }
    assert.ok(actual[i]===frame,`${id} differs at tick ${tick}`)
  })
  console.log(`Node and Chromium agree on all ${actual.length} duel snapshots`)
}finally{await browser.close()}
