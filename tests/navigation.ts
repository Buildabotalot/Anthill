import { build } from 'vite'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const outDir='test-results/nav'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('http://ant.test/**',r=>{
      const path=new URL(r.request().url()).pathname
      return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
    })
    await page.addInitScript(()=>{
      Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{a[0]=1;return a}})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{
        index:0,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:document.body?.dataset.pad===String(i)}))
      }]})
    })
  for(const pad of [false,true]){
    await page.goto('http://ant.test/')
    async function press(key:string){
      if(!pad)await page.keyboard.press(key)
      else await page.evaluate(async i=>{
        const frame=()=>new Promise(requestAnimationFrame)
        document.body.dataset.pad=String(i)
        await frame()
        delete document.body.dataset.pad
        await frame()
      },({Enter:0,Escape:1,ArrowDown:13,ArrowUp:12,ArrowRight:15,ArrowLeft:14} as Record<string,number>)[key])
    }
    const expectPick=async(cmd:string)=>{
      try{await page.waitForSelector('.picked[data-cmd^="'+cmd+'"]',{timeout:45000})}
      catch{throw new Error('Expected '+cmd+', saw '+await page.locator('.picked').first().getAttribute('data-cmd',{timeout:2000}))}
    }
    await expectPick('host')
    await press('ArrowDown');await expectPick('local');await press('Enter')
    await expectPick('start');await press('Enter')
    await expectPick('spot-');await press('Enter')
    await expectPick('place');await press('Enter')
    await page.waitForSelector('[data-cmd=next]')
    await page.keyboard.press('n')
    await page.waitForFunction(()=>document.querySelector('main')?.dataset.step?.includes('/march/'))
    await page.keyboard.press('n')
    await page.waitForSelector('[data-cmd=pass]')
    await page.keyboard.press('n')
    await page.waitForFunction(()=>document.querySelector('main')?.dataset.step?.startsWith('2/'))
    await press('Enter')
    assert.equal(await page.getAttribute('body','data-screen'),'yard')
    if(!pad){
      await page.keyboard.down('Space')
      await page.waitForFunction(()=>document.querySelector('main')?.dataset.step?.startsWith('5/harvest/'),null,{timeout:60000})
      await page.keyboard.up('Space')
      await page.keyboard.press('v')
      await page.waitForSelector('body[data-screen=walk] .cue')
      await page.keyboard.press('n')
      await page.waitForSelector('body[data-screen=walk] [data-cmd=confirm]')
      await press('Escape')
    }
    await press('Escape');await expectPick('resume')
    await press('ArrowDown');await press('ArrowDown');await expectPick('exit')
    await press('Enter');await expectPick('host')
    assert.deepEqual(errors,[])
    console.log((pad?'Gamepad':'Keyboard')+' title, placement, end turn and return passed')
  }
}finally{await browser.close()}
