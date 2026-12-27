import assert from 'node:assert/strict'
import { build } from './browser-build.ts'
import { chromium } from 'playwright'
const outDir='test-results/layout'
await build({logLevel:'error',build:{outDir,emptyOutDir:true}})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader',...(process.env.SINGLE_PROCESS?['--single-process']:[])]})
try{
 const p=await browser.newPage()
 await p.route('http://ant.test/**',r=>{
 const path=new URL(r.request().url()).pathname
 return r.fulfill({path:outDir+(path==='/'?'/index.html':path)})
 })
 await p.addInitScript(()=>Object.defineProperty(crypto,'getRandomValues',{value:(a:Uint32Array)=>{a[0]=1;return a}}))
 await p.goto('http://ant.test/')
 async function check(screen:string){
  await p.waitForSelector('body[data-screen='+screen+']',{timeout:60000})
  for(const [width,height] of [[844,390],[1280,720],[1440,900],[1920,1080]]){
    await p.setViewportSize({width,height})
    await p.evaluate(async()=>{await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);await document.fonts.ready})
    const collisions=await p.evaluate(()=>{
      const w=document.createTreeWalker(document.querySelector('main')!,NodeFilter.SHOW_TEXT)
      const boxes:{b:DOMRect,text:string}[]=[],pairs:string[]=[]
      while(w.nextNode()){
        const text=w.currentNode.textContent!.trim()
        if(!text)continue
        const r=document.createRange()
        r.selectNode(w.currentNode)
        const b=r.getBoundingClientRect()
        if(!b.width||!b.height)continue
        if(b.top<0||b.bottom>innerHeight||b.left<0||b.right>innerWidth)pairs.push('outside '+text)
        for(const {b:c,text:a} of boxes){
          if(Math.min(b.right,c.right)-Math.max(b.left,c.left)>1&&Math.min(b.bottom,c.bottom)-Math.max(b.top,c.top)>1)pairs.push(text+' + '+a)
        }
        boxes.push({b,text})
      }
      return pairs
    })
    assert.deepEqual(collisions,[],screen+' at '+width+' by '+height+': '+collisions.join(', '))
  }
 }
 await check('menu')
 const go=async(cmd:string)=>p.locator('[data-cmd='+cmd+']').click({timeout:60000})
 await go('local');await check('setup')
 await go('ant-0');await check('picker')
 await p.keyboard.press('Escape')
 await go('start')
 for(let step=0;step<3;step++){await check('tour');await go('continue')}
 await check('yard')
 await p.keyboard.down('Tab');await p.waitForSelector('.who');await check('yard');await p.keyboard.up('Tab')
 await p.keyboard.press('n');await p.waitForSelector('[data-cmd=confirm]');await check('yard');await p.keyboard.press('Escape')
 await p.keyboard.press('v');await check('walk');await p.keyboard.press('v');await p.waitForTimeout(900)
 await p.keyboard.press('2');await p.waitForSelector('.hill-name');await p.waitForTimeout(900);await check('yard')
 console.log('No text collisions in menu, setup, species, tour, yard, details, walking and hill views at four sizes')
}finally{await browser.close()}
