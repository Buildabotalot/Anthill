// Drag new ants onto the board with a real mouse, and let go of them in all the wrong places.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'

const outDir='test-results/drag'
// Observe the authoritative board independently of optimistic HUD counts.
// crowd() puts 8 ants on the home crown, so four more fill it. many() deals the most new ants a turn can bring and more.
declare global {interface Window {crowd:()=>void;many:()=>void;board:()=>{turn:number;from?:string;to?:string;sent?:number;posts:Record<string,number>}}}
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'read-board',enforce:'pre',
  transform(source,id){
    if(id.endsWith('/client/main.ts'))return source+`
      window.crowd=()=>{world.posts.s6.troops=Array(8).fill(world.posts.s6.troops[0])}
      window.many=()=>{world.grants[0].count=30}
      window.board=()=>({turn:world.turn,from:world.battle?.armies[0].from,to:world.battle?.to,
        sent:world.battle?.armies[0].troops.length,
        posts:Object.fromEntries(Object.entries(world.posts).map(([id,p])=>[id,p.troops.length]))})`
  }
}]})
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
  // Let at least two game frames run, even with software WebGL.
  const wait=(ms:number)=>page.evaluate(ms=>new Promise<void>(resolve=>{
    const until=performance.now()+ms
    function check(){if(performance.now()>=until)resolve();else requestAnimationFrame(check)}
    requestAnimationFrame(()=>requestAnimationFrame(check))
  }),ms)
  async function spot(id:string){
    const b=(await page.locator('[data-cmd=spot-'+id+']').boundingBox())!
    return [b.x+b.width/2,b.y+b.height/2] as const
  }
  async function row(){
    const b=(await page.locator('.cue').boundingBox())!
    const {width,height}=page.viewportSize()!,size=Math.min(width*.036,height*.062)
    const shift=(await read()).left%2?0:size*1.125
    return [width/2+shift,b.y-size] as const
  }
  async function grab(){
    await page.mouse.move(...await row())
    await page.mouse.down()
    assert.equal((await read()).holding,true,'missed a new ant')
  }
  async function take(id:string){await page.mouse.move(...await spot(id));await page.mouse.down()}
  async function attackStep(){
    await page.keyboard.press('Enter')
    await page.waitForSelector('body[data-screen=walk] main[data-step*="/march/"]')
    await page.keyboard.press('v')
    await page.waitForSelector('body[data-screen=yard] .forecast')
    await wait(1100)
  }
  async function carry(id:string,steps=8){await page.mouse.move(...await spot(id),{steps})}
  async function drop(id:string,steps=8){await grab();await carry(id,steps);await page.mouse.up();await wait(700)}
  let restart=true
  async function test(name:string,run:(start:Awaited<ReturnType<typeof read>>)=>Promise<void>){
    if(restart){
      await page.goto('http://ant.test/')
      await page.click('[data-cmd=local]');await page.click('[data-cmd=start]')
      await page.waitForSelector('body[data-screen=yard] .steps')
      await page.evaluate(()=>window.crowd())
      await wait(1800)
    }else{
      const count=5-(await read()).left
      for(let i=0;i<count;i++)await page.keyboard.press('Escape')
      await wait(900)
    }
    const start=await read()
    assert.equal(start.left,5)
    await run(start)
    restart=!(await page.locator('main[data-step*="/harvest/"]').count())
    console.log(name,'passed')
  }
  await test('Slow drag and fast fling',async s=>{
    await page.screenshot({path:'test-results/place-row.png'})
    await grab();await carry('s3',8)
    await page.waitForSelector('[data-cmd=spot-s3] .plus')
    await wait(280)
    await page.screenshot({path:'test-results/place-lift.png'})
    await page.mouse.up();await wait(700)
    await drop('s1',1)
    const now=await read()
    assert.equal(now.posts.s3,s.posts.s3+1);assert.equal(now.posts.s1,s.posts.s1+1);assert.equal(now.left,3)
  })
  await test('Letting go in the grass, outside the window or on a rival',async s=>{
    await grab();await page.mouse.move(300,760,{steps:5});await page.mouse.up();await wait(500)
    await grab();await page.mouse.move(1500,1000,{steps:5});await page.mouse.up();await wait(500)
    await drop('w2',2)
    const now=await read()
    assert.deepEqual(now.posts,s.posts);assert.equal(now.left,5);assert.match(now.why,/rival holds/)
  })
  await test('A full spot',async()=>{
    for(let i=0;i<4;i++)await drop('s6',1)
    await grab();await carry('s6',2);await wait(500)
    assert.match((await read()).why,/full/)
    await page.mouse.up();await wait(500)
    const now=await read()
    assert.equal(now.posts.s6,12);assert.equal(now.left,1)
  })
  await test('Reassign, undo by key and drag, click, commit and drag an attack',async s=>{
    for(const id of ['s1','s2','s3','s4','s5'])await drop(id,1)
    assert.equal((await read()).left,0)
    await page.mouse.move(...await spot('s3'));await page.mouse.down();await carry('s6',2);await page.mouse.up();await wait(700)
    assert.equal((await read()).posts.s6,s.posts.s6+1)
    await page.keyboard.press('Escape');await wait(600)
    const now=await read()
    assert.equal(now.left,1);assert.equal(now.posts.s6,s.posts.s6)
    await drop('s6',1)
    await take('s6');await page.mouse.move(...await row());await page.mouse.up()
    await wait(700)
    assert.equal((await read()).left,1)
    await page.mouse.click(...await spot('s6'))
    await page.getByText('All placed',{exact:true}).waitFor()
    assert.equal((await page.evaluate(()=>window.board())).posts.s6,s.posts.s6)
    await attackStep()
    assert.equal((await page.evaluate(()=>window.board())).posts.s6,s.posts.s6+1)
    await take('s6');await page.mouse.move(450,590)
    await page.waitForSelector('body[data-hand=full] .route .path')
    const path=()=>page.locator('.route .path').getAttribute('d')
    const before=await path()
    await page.mouse.move(360,575)
    await page.waitForFunction(d=>document.querySelector('.route .path')?.getAttribute('d')!==d,before)
    assert.equal(await page.locator('.forecast').count(),0)
    await page.mouse.up()
    assert.equal((await page.evaluate(()=>window.board())).from,undefined)
    await take('s6');await carry('b2',1)
    await page.getByText('Release to attack with 8 ants',{exact:true}).waitFor()
    await page.waitForSelector('.forecast')
    await wait(280)
    await page.screenshot({path:'test-results/drag-attack.png'})
    await page.mouse.up()
    const attack=await page.evaluate(()=>window.board())
    assert.deepEqual([attack.from,attack.to,attack.sent,attack.posts.s6],['s6','b2',8,1])
  })
  await test('Resize, Escape, V, hold Enter and drag a capacity-limited move',async s=>{
    await grab();await page.mouse.move(700,500,{steps:4})
    await page.setViewportSize({width:1280,height:720});await wait(300)
    await carry('s3',2);await page.mouse.up();await wait(700)
    assert.equal((await read()).posts.s3,s.posts.s3+1)
    for(const key of ['Escape','v']){
      await grab();await carry('s2',2);await page.keyboard.press(key);await wait(300)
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
    await wait(700)
    await page.mouse.move(...await spot('s1'))
    await page.keyboard.down('Enter')
    try{await page.getByText('All placed',{exact:true}).waitFor()}finally{await page.keyboard.up('Enter')}
    await attackStep()
    await page.keyboard.press('n')
    await page.waitForSelector('main[data-step*="/regroup/"]')
    const before=await page.evaluate(()=>window.board())
    await take('s6');await carry('s1',1)
    const n=Math.min(before.posts.s6-1,12-before.posts.s1)
    await page.getByText('Move '+n+' here',{exact:true}).waitFor()
    await wait(280)
    await page.screenshot({path:'test-results/drag-move.png'})
    await page.mouse.up()
    const after=await page.evaluate(()=>window.board())
    assert.deepEqual([after.turn,after.posts.s6,after.posts.s1],[2,before.posts.s6-n,before.posts.s1+n])
  })
  restart=true
  await test('a long row of new ants keeps the board going',async s=>{
    await page.evaluate(()=>window.many())
    await page.getByText('Drag your 30 new ants',{exact:false}).waitFor()
    await wait(1500)
    await page.screenshot({path:'test-results/drag-many.png'})
    await page.mouse.move(...await spot('s1'))
    await page.keyboard.press('Enter')
    await wait(900)
    const now=await read()
    assert.deepEqual([now.left,now.posts.s1],[29,s.posts.s1+1])
  })
  assert.deepEqual(errors,[])
}finally{await browser.close()}
