// Drag new ants onto the board with a real mouse, and let go of them in all the wrong places.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from 'vite'

const outDir='test-results/drag'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors:string[]=[]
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
  const read=()=>page.evaluate(()=>({
    left:Number(document.querySelector('.cue h2')?.textContent?.match(/\d+/)?.[0]??(document.querySelector('.cue h2')?.textContent?.includes('ant')?1:0)),
    why:document.querySelector('.cue p')?.textContent??'',screen:document.body.dataset.screen,holding:document.body.dataset.hand==='full',
    posts:Object.fromEntries([...document.querySelectorAll<HTMLElement>('.post:not(:empty)')].map(e=>[e.dataset.cmd!.slice(5),Number(e.querySelector('span')!.textContent)]))
  }))
  const wait=(ms:number)=>page.waitForTimeout(ms)
  async function spot(id:string){
    const b=(await page.locator('[data-cmd=spot-'+id+']').boundingBox())!
    return [b.x+b.width/2,b.y+b.height/2] as const
  }
  async function row(){
    const b=(await page.locator('.cue').boundingBox())!
    return [page.viewportSize()!.width/2+2,b.y-50] as const
  }
  async function grab(){await page.mouse.move(...await row(),{steps:3});await page.mouse.down()}
  async function carry(id:string,steps=8){await page.mouse.move(...await spot(id),{steps})}
  async function drop(id:string,steps=8){await grab();await carry(id,steps);await page.mouse.up();await wait(700)}
  async function test(name:string,run:(start:Awaited<ReturnType<typeof read>>)=>Promise<void>){
    await page.goto('http://ant.test/')
    await page.click('[data-cmd=local]');await page.click('[data-cmd=start]')
    await page.waitForSelector('body[data-screen=yard] .steps')
    await wait(1800)
    const start=await read()
    assert.equal(start.left,5)
    await run(start)
    console.log(name,'passed')
  }
  await test('Slow drag and fast fling',async s=>{
    await drop('s3',20);await drop('s1',1)
    const now=await read()
    assert.equal(now.posts.s3,s.posts.s3+1);assert.equal(now.posts.s1,s.posts.s1+1);assert.equal(now.left,3)
  })
  await test('Letting go in the grass, outside the window or on a rival',async s=>{
    await grab();await page.mouse.move(300,760,{steps:5});await page.mouse.up();await wait(500)
    await grab();await page.mouse.move(1500,1000,{steps:5});await page.mouse.up();await wait(500)
    await drop('w2')
    const now=await read()
    assert.deepEqual(now.posts,s.posts);assert.equal(now.left,5);assert.match(now.why,/rival holds/)
  })
  await test('A full spot',async()=>{
    for(let i=0;i<4;i++)await drop('s6',4)
    await grab();await carry('s6');await wait(500)
    assert.match((await read()).why,/full/)
    await page.mouse.up();await wait(500)
    const now=await read()
    assert.equal(now.posts.s6,12);assert.equal(now.left,1)
  })
  await test('Five on five spots, one moved, one taken back',async s=>{
    for(const id of ['s1','s2','s3','s4','s5'])await drop(id,5)
    assert.equal((await read()).left,0)
    await page.mouse.move(...await spot('s3'));await page.mouse.down();await carry('s6');await page.mouse.up();await wait(700)
    assert.equal((await read()).posts.s6,s.posts.s6+1)
    await page.keyboard.press('Escape');await wait(600)
    const now=await read()
    assert.equal(now.left,1);assert.equal(now.posts.s6,s.posts.s6)
    await drop('s6')
    await page.keyboard.press('Enter')
    await page.waitForFunction(()=>document.querySelector('main')?.dataset.step?.includes('/march/'))
  })
  await test('A resize, Escape and V while carrying',async s=>{
    await grab();await page.mouse.move(700,500,{steps:4})
    await page.setViewportSize({width:1280,height:720});await wait(300)
    await carry('s3');await page.mouse.up();await wait(700)
    assert.equal((await read()).posts.s3,s.posts.s3+1)
    for(const key of ['Escape','v']){
      await grab();await carry('s2');await page.keyboard.press(key);await wait(300)
      assert.equal((await read()).holding,false)
      await page.mouse.up()
      if(key==='v'){
        assert.equal((await read()).screen,'walk')
        await page.keyboard.press('v')
      }
      await wait(1100)
      const now=await read()
      assert.equal(now.left,4);assert.equal(now.posts.s2,s.posts.s2)
    }
    await page.setViewportSize({width:1440,height:900})
  })
  assert.deepEqual(errors,[])
}finally{await browser.close()}
