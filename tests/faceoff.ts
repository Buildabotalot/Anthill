// Freeze the pile-on timer so all army layouts can be checked at each viewport.
import assert from 'node:assert/strict'
import {build} from './browser-build.ts'
import {chromium} from 'playwright'
const outDir='test-results/battle-check'
await build({logLevel:'error',build:{outDir,emptyOutDir:true},plugins:[{
  name:'battle-fixture',enforce:'pre',
  transform(_,id){
    if(!id.endsWith('/client/main.ts'))return
    return `
      import {newWorld} from '../sim/world.ts'
      import {renderMap} from './map.ts'
      import './style.css'
      window.fight=(n,game)=>{
        const s=newWorld(1,4,8,0)
        s.turn=5;s.intro=0;s.phase='pile';s.timer=325
        s.battle={to:'w2',armies:s.players.slice(0,n).map(({id},i)=>({
          id,from:['g2','w2','c2','b2'][i],item:-1,troops:Array([7,1,12,3][i]).fill(i)
        })),game,arena:null}
        s.posts.w4.owner='3'
        s.posts.w5.owner='3'
        s.posts.w6.owner='2'
        for(const p of s.players)p.items=['Growth spurt','Bark shield']
        renderMap(s,[1,2,3,4],1,'0')
      }
    `
  }
}]})
declare global {interface Window {fight:(n:number,game:string)=>void}}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
  args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
  const page=await browser.newPage()
  await page.route('http://ant.test/**',r=>{
    const path=new URL(r.request().url()).pathname
    return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
  })
  await page.goto('http://ant.test/')
  await page.waitForFunction(()=>!!window.fight)
  for(const [width,height] of [[1280,720],[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height})
    // Quick Draw saves both power-ups for another game, which is the longest text.
    for(const game of ['sumo','draw'])for(const n of [2,3,4]){
      const boxes=await page.evaluate(async([n,game])=>{
        window.fight(n,game)
        await document.fonts.ready
        const rect=(e:Element)=>e.getBoundingClientRect().toJSON()
        for(const army of document.querySelectorAll('.army')){
          const count=rect(army.querySelector('strong')!),name=rect(army.querySelector('b')!)
          if(count.height<innerHeight*.065||count.bottom>name.top)throw Error('Army count is small or covers the name')
          for(const item of army.querySelectorAll('.powers > *')){
            const power=rect(item)
            if(power.left<rect(army).left-1||power.right>rect(army).right+1)throw Error('Power-up outside army')
          }
        }
        return Array.from(document.querySelectorAll('.army,.invitations'),rect)
      },[n,game] as const)
      if(width===1440)await page.screenshot({path:'test-results/battle-'+game+'-'+n+'.png'})
      assert.equal(await page.locator('.army').count(),n)
      const invites=await page.locator('button[data-cmd^="join-"]').allTextContents()
      assert.equal(new Set(invites).size,invites.length)
      if(n<4)assert.ok(invites.length)
      assert.equal(await page.locator('.army strong').nth(1).innerText(),'1 ant')
      assert.ok(boxes[0].left<width*.06&&boxes[1].right>width*.94)
      for(const [i,b] of boxes.entries()){
        assert.ok(b.top>height*.56&&b.bottom<=height&&b.left>=0&&b.right<=width,'army or join option outside foreground '+[width,n,i,b.top])
        for(const c of boxes.slice(0,i))assert.ok(b.left>=c.right||c.left>=b.right||b.top>=c.bottom||c.top>=b.bottom,'overlap '+[width,n,i])
      }
    }
  }
  console.log('Army counts and invitations fit in all 18 layouts')
}finally{await browser.close()}
