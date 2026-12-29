// Exercise real keyboard handlers and the match clock through a full quick game.
// The separate WebGL smoke test checks the pixels. Here we advance frames by hand.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'

const outDir='test-results/playthrough'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'playthrough-clock',
  enforce:'pre',
  transform(source,id){
    if(id.endsWith('/client/arena.ts'))return source+'\nrenderer.render=(_,camera)=>camera.updateMatrixWorld()'
    if(id.endsWith('/client/main.ts'))return source+`
      window.spectate=()=>{
        world=newWorld(1,3,8,0)
        world.intro=0
        world.phase='duel'
        seats.splice(0,4,0,1,0,0)
        count=3
        const ants=['0','2'].map(id=>({id,lives:4,speed:1,power:1,shield:0}))
        const armies=ants.map(({id})=>({id,from:id==='0'?'g2':'w2',troops:[1,1,1,1],item:-1}))
        world.battle={arena:games.tunnels.init(ants,7),game:'tunnels',armies,to:'w2'}
      }
      window.matchStatus=()=>world&&({met:world.met??[],
        turn:world.turn,phase:world.phase,revision:world.revision,
        mine:!!seats[+world.active],intro:world.intro,
        x:world.players[+world.active].ant.x,z:world.players[+world.active].ant.z
      })`
  }
}]})
declare global {
  interface Window {
    advanceFrame:(ms?:number)=>void
    spectate:()=>void
    matchStatus:()=>{met:string[];turn:number;phase:string;revision:number;mine:boolean;intro:number;x:number;z:number}|null
  }
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors:string[]=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('http://ant.test/**',route=>{
    const path=new URL(route.request().url()).pathname
    return route.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.addInitScript(()=>{
    localStorage.setItem('yardTour','seen')
    const fill=crypto.getRandomValues.bind(crypto)
    Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{
      if(a instanceof Uint32Array&&a.length===1){a[0]=1;return a}
      return fill(a)
    }})
    let time=0,id=0
    const queue=new Map<number,FrameRequestCallback>()
    window.requestAnimationFrame=f=>{queue.set(++id,f);return id}
    window.cancelAnimationFrame=i=>{queue.delete(i)}
    window.advanceFrame=(ms=250)=>{
      time=(time||performance.now())+ms
      const callbacks=[...queue.values()]
      queue.clear()
      for(const callback of callbacks)callback(time)
    }
  })
  // The keyboard may inspect a remote fight but cannot place or attack.
  await page.goto('http://ant.test/')
  await page.waitForFunction(()=>!!window.spectate,undefined,{polling:100})
  await page.evaluate(async()=>{
    const screen=()=>document.body.dataset.screen
    const key=(type:string,code:string)=>document.body.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code}))
    const tap=(code:string)=>{key('keydown',code);key('keyup',code);window.advanceFrame(40)}
    window.spectate()
    for(let n=0;n<200&&screen()!=='duel';n++){
      window.advanceFrame(0)
      await new Promise(r=>setTimeout(r,20))
    }
    if(!document.querySelector('[data-cmd=spectate]'))throw Error('No spectator control')
    key('keydown','Tab');window.advanceFrame(40)
    if(!document.querySelector('.who')||document.querySelectorAll('.post:not(:empty)').length!==38)
      throw Error('Missing spectator details')
    key('keyup','Tab');window.advanceFrame(40)
    if(screen()!=='duel')throw Error('Tab did not return to the fight')
    tap('KeyV');tap('ArrowRight')
    for(let i=0;i<10;i++)window.advanceFrame()
    if(screen()!=='yard'||!document.querySelector('.hill-name')||document.querySelector('.post:enabled'))
      throw Error('Spectators need read-only hill navigation')
    for(let n=0;n<100&&screen()==='yard';n++)window.advanceFrame()
    if(screen()!=='result')throw Error('The running fight must bring spectators back for the result')
  })
  for(const plan of ['opening','overhead','interrupt','walking'] as const){
    await page.goto('http://ant.test/')
    await page.waitForFunction(()=>!!window.matchStatus,undefined,{polling:100})
    const result=await page.evaluate(async plan=>{
      const press=(code:string)=>{
        for(const type of ['keydown','keyup'])document.body.dispatchEvent(new KeyboardEvent(type,{bubbles:true,code}))
      }
      const screen=()=>document.body.dataset.screen
      const step=()=>document.querySelector('main')?.dataset.step
      if(plan==='opening')localStorage.removeItem('yardTour')
      window.advanceFrame()
      press('ArrowDown');press('ArrowDown');press('Enter')
      if(plan==='overhead'){
        document.querySelector<HTMLButtonElement>('[data-cmd=ant-0]')!.click()
        window.advanceFrame()
        const title=()=>document.querySelector('.picker h1')?.textContent
        const original=title()
        press('ArrowRight');window.advanceFrame()
        const next=title()
        press('ArrowDown');window.advanceFrame()
        const outgoing=document.querySelector<HTMLElement>('.picker h1 [data-outgoing]')
        if(!original||!next||original===next||title()!==next||outgoing?.dataset.title!==original)
          throw Error('Changing caste interrupted the species transition')
        press('Escape');window.advanceFrame()
      }
      document.querySelector<HTMLButtonElement>('[data-cmd^=rounds-]')!.click()
      const knew=(localStorage.getItem('met')??'').split(' ').filter(Boolean)
      document.querySelector<HTMLButtonElement>('[data-cmd=start]')!.click()
      if(window.matchStatus()!.met.join()!==knew.map(game=>'0'+game).join())throw Error('Forgot the mini games met before')
      const actions:string[]=[]
      let reported=false,checkedMove=false
      const turns=new Set<number>()
      let previous='',idle=0,duels=0,last=''
      for(let i=0;i<8000;i++){
        window.advanceFrame();window.advanceFrame()
        if(i%15===0)await new Promise(r=>setTimeout(r,0))
        if(screen()==='tour'){press('Enter');continue}
        const state=window.matchStatus()!
        // Give the browser time to import the arena before fast-forwarding the duel.
        if(state.phase==='brief'&&screen()==='dive'){
          for(let n=0;n<200&&screen()==='dive';n++){
            await new Promise(r=>setTimeout(r,10))
            window.advanceFrame(0)
          }
          if(screen()!=='brief')throw Error('Duel briefing did not load')
        }
        if(plan==='opening'&&state.turn===2)return {turns:1,duels,actions,reported}
        if(screen()==='finished'){
          if(duels&&!localStorage.getItem('met'))throw Error('Did not remember the mini games met')
          const summary=document.querySelector('main .tl p.big')?.textContent??''
          const reason=state.intro?/^Held \d+ crowns at the start of the turn\.$/:
            /^(Most|Held \d+ crowns, and had the most) points when the rounds ran out\.( More ants broke the tie\.)?$/
          if(!reason.test(summary))throw Error('Missing reason for victory: '+summary)
          if(plan==='walking'&&!checkedMove)throw Error('No Move pickup checked')
          return {turns:turns.size,duels,actions,reported}
        }
        if(screen()==='duel'&&last!=='duel')duels++
        if(screen()==='result'&&!/(took|kept) the spot, with \d+ ants? left/.test(document.querySelector('main')!.textContent!))
          throw Error('Duel result should say who has the spot and how many ants are left')
        last=screen()!
        if(state.intro||!['walk','yard'].includes(last))continue
        if(document.querySelector('.views .picked'))throw Error('A camera control took the turn selection')
        if(state.phase==='march'&&document.querySelector('[data-cmd=confirm]')){
          const words=document.querySelector('.cue')!.textContent!
          if(!/\d attacks? left\?You can still fight a rival/.test(words))throw Error('Unclear fight limit: '+words)
        }
        if(!state.mine){
          if(plan==='interrupt'){
            if(i%4===0)press('KeyV')
            else press('Enter')
          }
          continue
        }
        if(plan==='opening'){
          // Follow the first suggested attack, including a real fight with wild ants.
          if(!actions.length){
            actions.push('hold')
            document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'Enter'}))
            for(let n=0;n<20&&!document.querySelector('[data-cmd=next].picked');n++){
              await new Promise(r=>setTimeout(r,110))
              window.advanceFrame()
            }
            document.body.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,code:'Enter'}))
          }else if(last==='walk'){
            actions.push('view');press('KeyV')
          }else{
            const text=document.querySelector('.cue h2')?.textContent??''
            if(/^You (took|lost)/.test(text))reported=true
            if(/lost the attack/.test(text)&&!/and 2 ants\. 4 ran home$/.test(text))throw Error('Wrong losses: '+text)
            const cmd=document.querySelector<HTMLElement>('.picked')?.dataset.cmd
            if(!cmd)continue
            if(state.phase==='march'&&cmd.startsWith('spot-')&&!duels){
              const cue=document.querySelector('.cue')!.textContent!
              const lives=document.querySelector('.forecast .lives')
              if(!cue.includes('Send 6 ants')||lives?.querySelectorAll('i').length!==5||!cue.includes('(max)'))throw Error('Unexplained life count: '+cue+' '+lives?.textContent)
            }
            actions.push(cmd.split('-')[0]);press('Enter')
          }
          if(actions.length>6)throw Error('Too many opening steps: '+actions.join(' '))
          continue
        }
        if(!turns.has(state.turn)){
          if(last!=='yard')throw Error('Turn '+state.turn+' opened in '+last)
          turns.add(state.turn)
          if(plan==='walking'){
            if(turns.size===1){
              const picked=()=>document.querySelector<HTMLElement>('.post.picked')?.dataset.cmd
              const initial=picked()
              for(const code of ['ArrowRight','ArrowDown','ArrowUp','ArrowLeft']){
                press(code)
                if(picked()&&picked()!==initial)break
              }
              const chosen=picked()
              if(!chosen||chosen===initial)throw Error('No alternative starting spot')
              for(const view of ['walk','yard']){
                press('KeyV')
                window.advanceFrame();window.advanceFrame()
                if(screen()!==view)throw Error('Expected '+view+', saw '+screen())
              }
              if(picked()!==chosen)throw Error('V lost the highlighted spot')
            }
            press('KeyV')
            continue
          }
        }
        // Attack opens behind your ant. Go back to the map once, and it stays that way.
        if(plan!=='walking'&&last==='walk'){press('KeyV');continue}
        if(plan==='walking'){
          if(last!=='walk'||!document.querySelector('.cue')?.textContent)throw Error('Missing walking controls')
        }
        const current=[state.revision,step(),last,document.querySelector('.cue h2')?.textContent,document.querySelector<HTMLElement>('.picked')?.dataset.cmd].join(' ')
        idle=current===previous?idle+1:0
        // Next ignores Enter for a fifth of a second after the last ant lands. This match runs faster than that, so wait as a player would.
        if(idle===1&&state.phase==='harvest')await new Promise(r=>setTimeout(r,200))
        if(idle>=12)throw Error('No progress in six seconds: '+current)
        previous=current
        const forward=document.querySelectorAll('button[data-cmd=next],button[data-cmd=pass],button[data-cmd=confirm]')
        if(forward.length>1)throw Error('Competing end-step actions')
        if(plan==='walking'){
          const cue=()=>document.querySelector('.cue h2')?.textContent??''
          if(state.phase==='march'&&state.turn===1&&!duels){
            // Attack starts at the troops, facing a legal target. Only the player moves.
            window.advanceFrame();window.advanceFrame()
            const still=window.matchStatus()!
            if(still.x!==state.x||still.z!==state.z||!cue().startsWith('Attack with'))
              throw Error('Expected to start still at the troops: '+cue())
            press('Enter');window.advanceFrame()
            if(!cue().startsWith('Lead your'))throw Error('Expected to lead the attackers')
            document.body.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,code:'KeyW'}))
            try{
              for(let n=0;n<40&&!cue().startsWith('Attack ');n++)window.advanceFrame()
            }finally{document.body.dispatchEvent(new KeyboardEvent('keyup',{bubbles:true,code:'KeyW'}))}
            if(!cue().startsWith('Attack '))throw Error('Walking forward missed the target: '+cue())
            press('Enter')
            continue
          }
          if(state.turn===1&&duels&&!reported){
            if(!/^You (took|lost)/.test(cue()))throw Error('Missing fight result on foot: '+cue())
            reported=true
          }
          if(state.phase==='regroup'&&!checkedMove){
            if(cue().startsWith('Running'))continue
            if(cue().startsWith('Choose who')){
              press('Enter');window.advanceFrame()
              if(!cue().startsWith('Bring'))throw Error('Expected to choose a group')
              press('Enter');window.advanceFrame()
              if(!cue().startsWith('Lead your'))throw Error('Offered to drop ants at the pickup spot')
              checkedMove=true
            }
          }
          const confirm=!!document.querySelector('[data-cmd=confirm]')
          if(confirm&&!document.querySelector('[data-cmd=confirm].picked'))throw Error('Enter would cancel the step')
          press(confirm||state.phase==='harvest'&&!idle?'Enter':'KeyN')
        }
        else press('Enter')
      }
      throw Error('Match did not finish')
    },plan)
    if(plan==='opening'){
      assert.deepEqual(result.actions,['hold','next','view','spot','spot','spot'])
      assert.ok(result.reported&&result.duels===1)
    }else{
      assert.ok(result.turns>1&&result.duels>0)
      if(plan==='walking')assert.ok(result.reported)
    }
    assert.deepEqual(errors,[])
    console.log(plan,result.turns,'human turns,',result.duels,'duels, no stalls or page errors')
  }
}finally{await browser.close()}
