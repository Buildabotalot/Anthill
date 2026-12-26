import { chromium } from 'playwright'
import { build } from './browser-build.ts'
import assert from 'node:assert/strict'
await build({logLevel:'error',build:{outDir:'test-results/perf',emptyOutDir:true}})
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH,
  headless:!process.env.HEADED,
  args:[...(process.env.SINGLE_PROCESS?['--single-process']:[]),'--enable-unsafe-swiftshader']
})
try{
  const p=await browser.newPage({viewport:{width:1280,height:800}})
  const errors:string[]=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await p.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:'test-results/perf'+(path==='/'?'/index.html':path)})
  })
  await p.goto('http://ant.test/')
  await p.waitForSelector('body[data-screen=menu]')
  console.log(await p.evaluate(()=>{
    const gl=document.querySelector('canvas')!.getContext('webgl2')!
    const ext=gl.getExtension('WEBGL_debug_renderer_info')
    return gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)
  }))
  async function sample(screen:string){
    await p.waitForSelector('body[data-screen='+screen+']')
    await p.keyboard.down('w')
    const stats=await p.evaluate(async()=>{
      const times:number[]=[]
      do{
        const t=await new Promise<number>(resolve=>requestAnimationFrame(resolve))
        times.push(t)
      }while(times.length<4||times.at(-1)!-times[0]<3000)
      const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b)
      return {frames:intervals.length,fps:((times.length-1)*1000/(times.at(-1)!-times[0])).toFixed(1),
        p95:intervals[Math.floor(intervals.length*.95)].toFixed(1)}
    })
    await p.keyboard.up('w')
    console.log(screen,stats.fps+' fps, p95 '+stats.p95+' ms ('+stats.frames+' frames)')
  }
  await p.click('[data-cmd=walk]')
  await sample('walk')
  await p.keyboard.press('Escape')
  await p.click('[data-cmd=exit]')
  await p.click('[data-cmd=local]')
  await p.click('[data-cmd=practice]')
  await p.click('[data-game=sumo]')
  await sample('duel')
  assert.deepEqual(errors,[])
}finally{await browser.close()}
