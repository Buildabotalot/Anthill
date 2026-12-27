// node docs/audit/pace.mjs [build or Vite URL] [picture directory] [baseline picture directory]
// Use UNLOCKED=1 for throughput with the display limit off. Use HZ=120 to
// supply the panel rate for raw callback gaps. Draws use the game's selected
// cadence, so a planned 60 Hz lock on a 120 Hz display counts as on time.
// firstMs runs from the action to the first submitted draw. cpuMs measures
// time in renderer.render, which can include waiting for the GPU.
// The normal run measures animation callbacks, not physical scanout.
import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'

// WIDTH, HEIGHT and RATIO default to 1440, 900 and 2. SAMPLE_MS controls steady samples.
const [address='build',out='test-results/pace/current',baseline]=process.argv.slice(2)
const {CHROMIUM_PATH,SINGLE_PROCESS,WIDTH,HEIGHT,RATIO,HZ,UNLOCKED,SAMPLE_MS}=process.env
const viewport={width:+WIDTH||1440,height:+HEIGHT||900},ratio=+RATIO||2
const duration=+SAMPLE_MS||5000,local=address==='build'
const site='http://pace.test/',dir=resolve(out,'site')
await mkdir(out,{recursive:true})
if(local){
  const {build}=await import('../../tests/browser-build.ts')
  await build({logLevel:'error',build:{outDir:dir,emptyOutDir:true},plugins:[{
    name:'measure-presentation',enforce:'pre',
    transform(code,id){
      if(id.endsWith('/client/arena.ts'))return code+'\nwindow.paceRenderer=renderer'
      if(id.endsWith('/client/sharp.ts'))return code+'\nwindow.paceBudget=typeof picture==="undefined"?null:picture'
    }
  }]})
}
const browser=await chromium.launch({
  ...(CHROMIUM_PATH?{executablePath:CHROMIUM_PATH}:{channel:'chrome'}),
  args:[...(SINGLE_PROCESS?['--single-process']:[]),...(CHROMIUM_PATH?['--enable-unsafe-swiftshader']:['--use-angle=metal','--enable-gpu']),
    ...(UNLOCKED?['--disable-gpu-vsync','--disable-frame-rate-limit']:[])]
})
const rows=[],errors=[]
const percentile=(values,q)=>{
  const a=values.slice().sort((x,y)=>x-y)
  return a.length?+a[Math.ceil(a.length*q)-1].toFixed(2):null
}
try{
  const page=await browser.newPage({viewport,deviceScaleFactor:ratio})
  page.setDefaultTimeout(180000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  if(local)await page.route(site+'**',r=>r.fulfill({path:dir+(r.request().url()===site?'/index.html':new URL(r.request().url()).pathname)}))
  await page.addInitScript(()=>{
    localStorage.setItem('yardTour','seen')
    const original=crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues=a=>{if(a instanceof Uint32Array&&a.length===1){a[0]=1;return a}return original(a)}
  })
  await page.goto(local?site:address)
  const screen=s=>page.waitForSelector('body[data-screen="'+s+'"]')
  await screen('menu')
  const device=await page.evaluate(async({local,unlocked,ratio})=>{
    const renderer=local?window.paceRenderer:(await import('/src/client/arena.ts')).renderer
    const budget=local?window.paceBudget:(await import('/src/client/sharp.ts')).picture
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
    // For uncapped throughput, test a fixed resolution with no 60 Hz gate.
    if(unlocked){
      renderer.setPixelRatio(ratio);renderer.setPixelRatio=()=>{}
      if(budget){budget.due=()=>true;budget.frame=()=>{}}
    }
    const render=renderer.render.bind(renderer)
    let draws=0,cpu=0,triangles=0,frames=[],previous=performance.now(),stamp=0
    renderer.render=(...args)=>{
      const started=performance.now()
      render(...args)
      if(renderer.getRenderTarget())return
      cpu+=performance.now()-started
      draws+=renderer.info.render.calls;triangles+=renderer.info.render.triangles
    }
    function sample(t){
      const now=performance.now()
      frames.push({t,now,gap:unlocked||!stamp?now-previous:t-stamp,draws,cpu,triangles,
        ratio:renderer.getPixelRatio(),hz:unlocked?0:budget?.target})
      stamp=t
      draws=cpu=triangles=0;previous=now
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
    window.take=()=>{const result=frames;frames=[];return result}
    let start=0
    function begin(){
      frames=[];draws=cpu=triangles=0
      start=performance.now()
    }
    // Ignore time Playwright spent locating the control. Capture the action
    // before the game handles it, including synchronous work in the handler.
    window.startSample=event=>{
      if(event)addEventListener(event,begin,{capture:true,once:true})
      else begin()
    }
    window.endSample=()=>new Promise(resolve=>{
      const check=()=>frames.length>=2?resolve({start,frames:window.take()}):requestAnimationFrame(check)
      requestAnimationFrame(check)
    })
    return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  },{local,ratio,unlocked:!!UNLOCKED})
  const take=()=>page.evaluate(()=>window.take())
  await page.waitForTimeout(800)
  const calibration=await take()
  const tick=percentile(calibration.slice(1).map(f=>f.gap),.2)
  const hz=+HZ||(!UNLOCKED&&tick>6&&tick<11?120:60)
  console.log(device,viewport,'requested ratio',ratio,UNLOCKED?'unlocked':hz+' Hz')
  const software=/swiftshader|llvmpipe/i.test(device)
  if(software)console.warn('Software rendering. Use this run to check behavior only.')
  const click=cmd=>page.locator('[data-cmd="'+cmd+'"]').evaluate(b=>b.click())
  const key=k=>page.keyboard.press(k)
  const comparisons={}
  async function capture(name){
    const shot=await page.screenshot({path:out+'/'+name+'.png'})
    // Taking the picture holds up the page. Don't count that against the next sample.
    await page.waitForTimeout(500)
    if(!baseline)return
    const before=await readFile(baseline+'/'+name+'.png')
    const delta=await page.evaluate(async images=>{
      const arrays=[]
      for(const b64 of images){
        const bitmap=await createImageBitmap(await (await fetch('data:image/png;base64,'+b64)).blob())
        const c=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=c.getContext('2d')
        ctx.drawImage(bitmap,0,0);bitmap.close()
        arrays.push(ctx.getImageData(0,0,c.width,c.height).data)
      }
      const [a,b]=arrays
      if(a.length!==b.length)throw Error('Picture sizes differ')
      let sum=0,changed=0
      for(let i=0;i<a.length;i+=4){
        let d=0
        for(let j=i;j<i+3;j++)d+=Math.abs(a[j]-b[j])
        sum+=d;if(d>60)changed++
      }
      return {meanChannelError:+(sum/(a.length*.75)).toFixed(2),changedPercent:+(changed*400/a.length).toFixed(2)}
    },[before.toString('base64'),shot.toString('base64')])
    comparisons[name]=delta
    console.log(name,'picture',delta)
  }
  async function sample(name,act,ms=duration){
    const event=!act?'':(name==='setup to map'||name==='first fight')?'click':'keydown'
    await page.evaluate(type=>window.startSample(type),event)
    await act?.()
    await page.waitForTimeout(ms)
    const {start,frames}=await page.evaluate(()=>window.endSample())
    if(!start||!frames.length)throw Error('No sample for '+name)
    const presented=frames.filter(f=>f.draws)
    // Software rendering uses static troops even in close-up. It can go
    // completely idle once the flight to the selected spot has finished.
    const still=name==='map idle'||software&&name==='close'
    if(!presented.length&&!still)errors.push('No draws during '+name)
    // Compare actual drawn frames to the active target. Do not count an idle
    // stretch as one long missed frame on the next action.
    const intervals=[]
    let last
    for(const f of frames){
      if(f.draws){
        const dt=!last?f.gap:UNLOCKED?f.now-last.now:f.t-last.t
        intervals.push({dt,late:dt>1450/(f.hz||hz)})
        last=f
      }else if(last&&f.t-last.t>1500/(f.hz||hz))last=undefined
    }
    const gaps=intervals.map(f=>f.dt),late=intervals.filter(f=>f.late).length
    // Raw callback gaps also expose stalls in idle screens and transitions.
    const callbackLate=frames.filter(f=>f.gap>1450/hz).length
    const first=presented[0]
    const row={name,target:frames.at(-1).hz||hz,ratio:frames.at(-1).ratio,callbacks:frames.length,
      callbackLate,callbackMaxMs:percentile(frames.map(f=>f.gap),1),drawn:presented.length,late,latePct:gaps.length?+(100*late/gaps.length).toFixed(2):null,
      firstMs:first?+(first.now-start).toFixed(1):null,
      firstLate:act&&first?first.now-start>1450/(first.hz||hz):null,
      medianMs:percentile(gaps,.5),p99Ms:percentile(gaps,.99),maxMs:percentile(gaps,1),
      cpuMs:percentile(presented.map(f=>f.cpu),.5),draws:percentile(presented.map(f=>f.draws),.5),
      triangles:percentile(presented.map(f=>f.triangles),.5)}
    console.log(JSON.stringify(row));rows.push(row)
    await writeFile(out+'/'+name.replaceAll(' ','-')+'.json',JSON.stringify(frames))
  }
  // The first real press starts the sound, which stalls a frame or two. Players make it on the title, so make it there too.
  await sample('first press',()=>key('ArrowDown'),700)
  await click('local');await screen('setup')
  await sample('setup to map',async()=>{await click('start');await page.waitForSelector('body[data-screen=yard] .steps')},1300)
  await page.waitForTimeout(2500)
  await capture('map')
  await sample('map idle')
  // Repeatedly hover a recruit to exercise the foreground over a fixed yard.
  const cue=await page.locator('.cue').boundingBox()
  const size=Math.max(38,Math.min(viewport.width*.036,viewport.height*.062))
  let inside=false,pending=false
  async function pulse(){
    if(pending)return
    pending=true;inside=!inside
    try{await page.mouse.move(inside?viewport.width/2:2,inside?cue.y-size*.92:2)}
    finally{pending=false}
  }
  await pulse()
  if(!await page.evaluate(()=>document.body.dataset.hand==='over'))throw Error('Pointer missed the placement row')
  const timer=setInterval(()=>pulse().catch(e=>errors.push(e.message)),250)
  try{await sample('map active')}finally{clearInterval(timer)}
  await page.mouse.move(2,2)
  await sample('map to close',async()=>{await key('z');await page.waitForSelector('.hill-name')},1500)
  await capture('close')
  await sample('close')
  await sample('close to map',()=>key('3'),1500)
  await sample('map to walking',async()=>{await key('1');await screen('walk')},1200)
  await capture('walk')
  try{await sample('walking',()=>page.keyboard.down('w'))}finally{await page.keyboard.up('w')}
  await sample('walking to map',async()=>{await key('3');await screen('yard')},1200)
  await key('Escape');await click('exit');await click('local');await click('practice')
  await sample('first fight',async()=>{await page.locator('[data-game=sumo]').evaluate(b=>b.click());await screen('brief')},700)
  await capture('fight')
  await screen('duel');await sample('duel')
  console.table(rows.map(({name,target,ratio,drawn,latePct,firstMs,medianMs,p99Ms,maxMs,cpuMs,draws})=>
    ({name,target,ratio,drawn,latePct,firstMs,medianMs,p99Ms,maxMs,cpuMs,draws})))
  await writeFile(out+'/frames.json',JSON.stringify({device,viewport,hz,ratio,unlocked:!!UNLOCKED,rows,comparisons,errors},null,2))
  if(errors.length)throw Error(errors.join('\n'))
}finally{await browser.close()}
