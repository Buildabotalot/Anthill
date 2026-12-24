import { build } from 'vite'
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'

// Serve only the production build in memory, including in a sandbox with no sockets.
await build({ logLevel: 'error' })
await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: ['--enable-unsafe-swiftshader', ...(process.env.SINGLE_PROCESS ? ['--single-process'] : [])]
})
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const errors: string[] = []
  page.on('pageerror', e => { console.error(e); errors.push(e.message) })
  page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()) })
  await page.route('http://ant.test/**', route => {
    const path = new URL(route.request().url()).pathname
    return route.fulfill({ path: 'dist' + (path === '/' ? '/index.html' : path) })
  })
  await page.goto('http://ant.test/')
  await page.waitForSelector('body[data-screen="menu"]')
  for (const id of ["sumo","cookie"]) {
    await page.goto("http://ant.test/")
    await page.click("[data-game="+id+"]")
    await page.waitForSelector("body[data-screen=duel]")
    await page.keyboard.down("d")
    await page.keyboard.press("Space")
    await page.waitForTimeout(350)
    await page.keyboard.up("d")
    await page.screenshot({path:"test-results/"+id+".png"})
  }
  assert.deepEqual(errors, [])
  console.log('Browser smoke passed, 0 console errors')
} finally {
  await browser.close()
}
