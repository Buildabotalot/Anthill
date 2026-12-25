// Browser check for practice games. Advance the real sim with the browser's
// keyboard and pad inputs, sampling the same frames even on software WebGL.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { build } from './browser-build.ts'

const outDir='test-results/practice'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'practice-check',enforce:'pre',
  transform(_,id){
    if(!id.endsWith('/client/main.ts'))return
    return `
      import {games} from '../sim/games.ts'
      import {stepDuel} from '../sim/mini.ts'
      import {drawDuel,camera,prepare} from './arena.ts'
      import {beginDuel,inputs} from './input.ts'
      import './style.css'
      Object.defineProperty(navigator,'getGamepads',{value:()=>[{axes:[Number(window.pad||0),0],buttons:[]}]})
      window.start=(id,seats)=>{
        const game=games[id],s=game.init(seats.map((_,i)=>({id:String(i),speed:1,power:1,shield:0,lives:5})),77)
        beginDuel(seats)
        prepare(id)
        const draw=()=>drawDuel(id,s,seats,0,game.over(s))
        return new Promise(resolve=>{
          function ready(){
            draw()
            if(document.body.dataset.screen!=='duel')return requestAnimationFrame(ready)
            const fixed=camera.matrixWorld.clone()
            window.advance=t=>{
              while(s.tick<t&&!game.over(s))stepDuel(game,s,inputs(seats))
              draw()
              if(!fixed.equals(camera.matrixWorld))throw Error('moving camera')
              return s
            }
            resolve()
          }
          document.body.dataset.screen='loading'
          ready()
        })
      }
    `
  }
}]})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage({viewport:{width:1100,height:680}})
  const errors:string[]=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.goto('http://ant.test/')
  await page.waitForFunction(()=>typeof (window as any).start==='function')
  const snap=async(name:string)=>page.screenshot({path:'test-results/'+name+'.png'})
  const step=(t:number)=>page.evaluate(t=>(window as any).advance(t),t)
  await page.evaluate(()=>(window as any).start('tunnels',[1,2]))
  await page.keyboard.down('a');await page.keyboard.down('ArrowUp')
  const secret=await step(119)
  assert.deepEqual(secret.picks,[])
  await snap('tunnels')
  const reveal=await step(149)
  assert.deepEqual(reveal.picks,[0,1])
  assert.equal(reveal.scores[0],2+reveal.prizes[0])
  assert.equal(reveal.scores[1],2+reveal.prizes[1])
  await snap('tunnels-reveal')
  await page.keyboard.up('a');await page.keyboard.up('ArrowUp')
  await page.keyboard.down('d');await page.keyboard.down('ArrowRight')
  const clash=await step(312)
  assert.deepEqual(clash.picks,[2,2]);assert.deepEqual(clash.banked,[0,0])
  await snap('tunnels-clash')
  await step(1200)
  assert.equal(await page.getAttribute('body','data-screen'),'result')
  await page.evaluate(()=>(window as any).start('tunnels',[1,2,3,0]))
  await page.evaluate(()=>{(window as any).pad=-1})
  const four=await step(150)
  assert.deepEqual(four.picks.slice(0,3),[2,2,0])
  await snap('tunnels-four')
  assert.deepEqual(errors,[])
  console.log('Three Tunnels passed two keyboards, shared picks, gamepad, four ants and a fixed camera')
}finally{await browser.close()}
