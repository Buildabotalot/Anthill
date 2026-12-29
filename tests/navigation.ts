import { build } from './browser-build.ts'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const outDir='test-results/nav'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
    const page=await browser.newPage({viewport:{width:1280,height:720}})
    page.setDefaultTimeout(60000)
    const errors:string[]=[]
    page.on('pageerror',e=>errors.push(e.message))
    await page.route('http://ant.test/**',r=>{
      const path=new URL(r.request().url()).pathname
      return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
    })
    await page.addInitScript(()=>{
      localStorage.setItem('yardTour','seen')
      Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{a[0]=1;return a}})
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{
        index:0,axes:[0,0],buttons:Array.from({length:16},(_,i)=>({pressed:document.body?.dataset.pad===String(i)}))
      }]})
    })
  // A name field keeps its horizontal caret. Vertical arrows leave the
  // editor and continue from the field, even after the room is resized.
  await page.goto('http://ant.test/')
  await page.waitForSelector('[data-cmd=host].picked')
  await page.keyboard.press('Enter')
  await page.locator('#name3').fill('Fern')
  await page.keyboard.press('ArrowLeft')
  assert.ok(await page.locator('#name3:focus').count())
  await page.keyboard.press('ArrowUp')
  await page.waitForSelector('[data-cmd=speciesSeat-3].picked')
  await page.keyboard.press('Enter')
  await page.waitForSelector('body[data-screen=picker] .picked')
  await page.locator('[data-cmd=species-4]').hover()
  await page.waitForSelector('[data-cmd=species-4].picked[data-main]')
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('[data-cmd=species-5].picked[data-main]')
  await page.getByRole('heading',{name:'Silver ant',exact:true}).waitFor()
  await page.keyboard.press('Escape')
  await page.waitForSelector('[data-cmd=speciesSeat-3].picked')
  await page.locator('[data-cmd=capacity]').focus()
  await page.keyboard.press('ArrowLeft')
  await page.getByText('3 colonies',{exact:true}).waitFor()
  await page.keyboard.press('ArrowRight')
  await page.waitForSelector('[data-cmd=capacity].picked')
  assert.equal(await page.inputValue('#name3'),'Fern')
  console.log('Room name, species return and bidirectional capacity passed')
  for(const pad of [false,true]){
    await page.goto('http://ant.test/')
    async function press(key:string){
      if(!pad)await page.keyboard.press(key==='View'?'v':key)
      else await page.evaluate(async i=>{
        const frame=()=>new Promise(requestAnimationFrame)
        document.body.dataset.pad=String(i)
        await frame()
        delete document.body.dataset.pad
        await frame()
      },({Enter:0,Escape:1,View:3,Start:9,ArrowDown:13,ArrowUp:12,ArrowRight:15,ArrowLeft:14} as Record<string,number>)[key])
    }
    const expectPick=async(cmd:string)=>{
      try{await page.waitForSelector('.picked[data-cmd^="'+cmd+'"]',{timeout:45000})}
      catch{throw new Error('Expected '+cmd+', saw '+await page.locator('.picked').first().getAttribute('data-cmd',{timeout:2000}))}
    }
    await expectPick('host')
    await press('ArrowDown');await expectPick('join')
    await press('ArrowDown');await expectPick('local')
    await press('ArrowDown');await expectPick('walk')
    await press('ArrowUp');await expectPick('local');await press('Enter')
    await expectPick('start');await press('Enter')
    await expectPick('spot-')
    if(pad){
      await press('Enter')
      await press('View')
      await page.waitForSelector('body[data-screen=walk]')
      const before=await page.locator('.cue h2').innerText()
      assert.match(before,/4 (new )?ants/)
      await press('Start')
      await page.waitForSelector('body[data-screen=pause]',{timeout:3000})
      await press('Start')
      await page.waitForSelector('body[data-screen=walk]')
      assert.equal(await page.locator('.cue h2').innerText(),before)
      await press('View')
      await expectPick('spot-')
    }
    // Five ants on this board. The pad already placed one before switching views.
    for(let i=pad?1:0;i<4;i++)await press('Enter')
    // Timestamp the extra key during the final placement itself. A round
    // trip through Playwright can take longer than the whole input burst.
    const burst=pad?null:await page.evaluateHandle(()=>{
      const taps:KeyboardEvent[]=[]
      addEventListener('keydown',()=>{
        taps.push(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}))
      },{once:true})
      return taps
    })
    await press('Enter')
    await expectPick('next')
    if(burst){
      await burst.evaluate(([tap])=>document.body.dispatchEvent(tap))
      await burst.dispose()
    }
    await page.waitForTimeout(250)
    assert.equal(await page.locator('.picked[data-cmd=next]').count(),1)
    await press('Enter')
    await page.waitForFunction(()=>document.querySelector('main')?.dataset.step?.includes('/march/'))
    // From above, Down goes past the fewest ants to the way out of the step, and Up comes back.
    await press('View')
    await expectPick('spot-')
    for(let i=0;i<12;i++)await press('ArrowDown')
    await expectPick('next')
    await press('ArrowUp');await expectPick('spot-')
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
    await press('ArrowDown');await expectPick('rules');await press('Enter');await page.getByText('How to play').waitFor();await press('Escape');await expectPick('rules')
    await press('ArrowDown');await press('ArrowDown');await expectPick('look')
    await press('ArrowRight');await page.getByText('Mouse speed 6').waitFor();await press('ArrowLeft');await page.getByText('Mouse speed 5').waitFor()
    await press('ArrowDown');await expectPick('effects')
    await press('ArrowDown');await expectPick('music')
    await press('ArrowDown');await expectPick('exit')
    // Leaving a match asks first, and Enter alone keeps you in it.
    await press('Enter');await expectPick('resume');await press('ArrowDown');await expectPick('home');await press('Enter');await expectPick('host')
    assert.deepEqual(errors,[])
    console.log((pad?'Gamepad':'Keyboard')+' title, placement, end turn and return passed')
  }
}finally{await browser.close()}
