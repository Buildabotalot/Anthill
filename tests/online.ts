import { chromium, type Page } from 'playwright'
import { build } from './browser-build.ts'
import { Rooms, peer } from '../src/server/rooms.ts'
import { decision } from '../src/sim/bots.ts'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'

const hub=new Rooms(), errors:string[]=[]
hub.seed=()=>0
const server=process.env.GAME_URL
const origin=server||'http://ant.test'
if(!server)await build({logLevel:'error',build:{outDir:'test-results/online',emptyOutDir:true}})
await mkdir('test-results',{recursive:true})
const options={executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]}
const browsers=await Promise.all([chromium.launch(options),chromium.launch(options)])
let fast=false
async function prepare(page:Page,delay=0){
  page.setDefaultTimeout(60000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
  if(server)return
  await page.route('http://ant.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({path:'test-results/online'+(path==='/'?'/index.html':path)})
  })
  // Playwright supplies the WebSocket transport in a sandbox that denies bind().
  await page.routeWebSocket('**/rooms',ws=>{
    const client=peer(msg=>{if(!fast)ws.send(msg)})
    ws.onMessage(data=>{
      const msg=data.toString()
      const packet=JSON.parse(msg)
      if(delay&&(packet.type==='input'||packet.action?.type==='gather'))setTimeout(()=>hub.receive(client,msg),delay)
      else hub.receive(client,msg)
    })
    ws.onClose(()=>hub.disconnect(client))
  })
}
const click=async(p:Page,cmd:string)=>p.click('[data-cmd="'+cmd+'"]')
const screen=async(p:Page,value:string)=>p.waitForSelector('body[data-screen="'+value+'"]',{timeout:60000})
const interval=setInterval(()=>{if(!server&&!fast)hub.step()},1000/60)
try{
  const [a,b]=await Promise.all(browsers.map(browser=>browser.newPage({viewport:{width:1024,height:680}})))
  await Promise.all([prepare(a,120),prepare(b)])
  await a.goto(origin)
  await click(a,'host')
  await a.fill('#name0','Oak')
  await click(a,'speciesSeat-0')
  await screen(a,'picker')
  await a.keyboard.press('ArrowLeft')
  await a.getByText('Silver ant',{exact:true}).waitFor()
  await a.keyboard.press('Enter')
  await screen(a,'online')
  assert.equal(await a.inputValue('#name0'),'Oak')
  await click(a,'connect')
  await screen(a,'room')
  const link=a.url()
  await a.screenshot({path:'test-results/host-room.png'})
  // Join by typing the code, with the keyboard alone. A wrong one says so and lets you type again.
  const type=async(code:string)=>{await b.keyboard.type(code.toLowerCase());await b.keyboard.press('Enter')}
  await b.goto(origin)
  await b.waitForSelector('[data-cmd=host].picked')
  await b.keyboard.press('ArrowDown')
  await b.keyboard.press('Enter')
  await b.waitForSelector('#code:focus')
  await type('zzz')
  await b.getByText('No open room has that code. Check it and try again.',{exact:true}).waitFor()
  assert.equal(await b.inputValue('#code'),'ZZZ')
  await type(new URL(link).searchParams.get('room')!)
  await b.waitForURL(link)
  await b.fill('#name1','Fern')
  assert.ok(await b.locator('[data-cmd=speciesSeat-0]').isDisabled())
  assert.equal(await b.locator('[data-cmd=speciesSeat-0]').textContent(),'Silver ant')
  await click(b,'connect')
  await screen(b,'room')
  await a.getByText('Fern',{exact:true}).first().waitFor()
  await a.screenshot({path:'test-results/friends.png'})
  assert.equal(await b.locator('[data-cmd^=category-]').count(),0)
  for(const button of await a.locator('[data-cmd^=category-]:not([data-cmd=category-shoot])').all())await button.click()
  await click(a,'launch')
  await screen(a,'tour')
  // Capture the first turn and its countdown in the same frame. The host
  // clock can advance to placement between separate Playwright requests.
  const announcement=a.waitForFunction(()=>document.body.dataset.screen==='turn'&&document.querySelector('main')?.innerText)
  for(let i=0;i<3&&await a.getAttribute('body','data-screen')==='tour';i++){
    await a.keyboard.press('Enter')
    await a.evaluate(()=>new Promise(requestAnimationFrame))
  }
  assert.match(String(await (await announcement).jsonValue()),/Placing starts in \d+ s/)
  await Promise.all([screen(a,'yard'),screen(b,'yard')])
  const watching=b.locator('.cue')
  assert.match(await watching.innerText(),/Oak is planning/)
  assert.doesNotMatch(await watching.innerText(),/Go faster/)
  const home=(await a.locator('.post.valid[data-cmd$="2"]').first().getAttribute('data-cmd'))!
  const across=({g:'w',w:'g',p:'s',s:'p'} as Record<string,string>)[home.at(-2)!]
  const enemy='spot-'+across+'2'
  // A command stays on screen until the room acknowledges it. Target the
  // expected phase so fast clicks never use the preceding snapshot.
  async function order(p:Page,step:string,key:string){
    await p.click('body[data-screen=yard] main[data-step^="'+step+'/"] [data-cmd="'+key+'"]')
  }
  for(const [p,turn,spot] of [[a,'1',home.slice(0,-1)+'1'],[b,'2',enemy]] as const){
    await order(p,turn+'/harvest',spot)
    await order(p,turn+'/harvest','all')
    await order(p,turn+'/harvest','next')
    // Attack opens behind your ant. V goes back to the map, and it stays that way.
    await p.waitForSelector('body[data-screen=walk] .cue')
    if(p===a){
      // A room snapshot from before the gather must not dismiss the count picker.
      await p.waitForSelector('.party:has-text("6 ants with you")')
      assert.match(await p.locator('.cue h2').innerText(),/Attack with 6 ants/)
      await p.keyboard.press('ArrowLeft')
      await p.waitForSelector('.party:has-text("5 ants with you")')
      await p.keyboard.press('Escape')
      await p.waitForSelector('.party:not(:has-text("with you"))')
    }
    await p.keyboard.press('v')
    await order(p,turn+'/march','next')
    await order(p,turn+'/regroup','pass')
  }
  await order(a,'5/harvest',home)
  await order(a,'5/harvest','all')
  await order(a,'5/harvest','next')
  await a.locator('main[data-step^="5/march/"] [data-cmd="'+enemy+'"]').hover()
  await a.waitForSelector('[data-cmd="'+enemy+'"].picked')
  await a.keyboard.press('ArrowDown')
  await a.locator('.forecast').filter({hasText:'Your lives'}).waitFor()
  await a.keyboard.press('Enter')
  await Promise.all([screen(a,'duel'),screen(b,'duel')])
  if(!server){
    const match=[...hub.rooms.values()][0].game!
    assert.ok(match.duels.includes('toss')&&!match.duels.includes('sumo'))
    assert.ok(match.duels.includes(match.battle!.game!))
    assert.match(await a.locator('.tl').innerText(),/Oak/)
    assert.match(await b.locator('.tl').innerText(),/Fern/)
  }
  await a.keyboard.down('w')
  await a.keyboard.press('Space')
  await a.waitForTimeout(320)
  await a.keyboard.up('w')
  await a.screenshot({path:'test-results/room.png'})
  await b.goto('about:blank')
  await a.waitForSelector('body[data-screen=yard]',{timeout:60000})
  await a.getByText('Fern Bot',{exact:false}).first().waitFor()
  await b.goto(link)
  await screen(b,'yard')
  await a.getByText('Fern Bot',{exact:false}).first().waitFor({state:'hidden'})
  assert.ok((await b.locator('main').innerText()).includes('Fern'))
  if(!server){
    const r=[...hub.rooms.values()][0],s=r.game!
    assert.equal(r.peers.size,2)
    assert.equal(s.players[0].species,'silver')
    // The clock runs out on the host's turn, and the host reads why it ended.
    assert.equal(s.active,'0')
    await a.mouse.move(2,2)
    s.remaining=20
    await a.getByText('Time ran out, so your turn ended.',{exact:true}).waitFor()
    fast=true
    for(let t=0;t<500000&&!s.winner;t++){
      const p=r.peers.get(r.seats[s.active]?.token)
      if(p&&['harvest','build','march','regroup'].includes(s.phase))
        hub.receive(p,JSON.stringify({type:'action',turn:s.turn,phase:s.phase,id:s.active,action:decision(s)}))
      hub.step()
    }
    assert.ok(s.winner)
    fast=false;hub.publish(r)
    await Promise.all([screen(a,'finished'),screen(b,'finished')])
    assert.equal(await a.locator('[data-cmd=home]').innerText(),'Back to title')
    await click(a,'home')
    await screen(a,'menu')
    console.log('Full room match finished on turn',s.turn,'with scripted orders after reconnect')
  }
  assert.deepEqual(errors,[])
  console.log('Two browsers, duel, bot takeover and seat restore passed '+(server?'live server':'Playwright WebSocket transport, 120 ms input delay'))
}finally{
  clearInterval(interval)
  await Promise.all(browsers.map(browser=>browser.close()))
}
