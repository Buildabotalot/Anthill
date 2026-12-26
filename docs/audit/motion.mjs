// Finds jumpy transitions. Films each one in Chrome and reports how its change is spread over time.
// Run the game first, then: node docs/audit/motion.mjs [address] [folder for film strips]
import { chromium } from 'playwright'
const [base = 'http://127.0.0.1:5173/', out] = process.argv.slice(2), wait = ms => new Promise(r => setTimeout(r, ms))
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] })
const reader = await (await b.newContext()).newPage()
// How much of the picture changed from each frame to the next, at 96 by 60 pixels.
const compare = frames => reader.evaluate(async list => {
  const c = new OffscreenCanvas(96, 60), g = c.getContext('2d', { willReadFrequently: true }), px = []
  for (const s of list) { g.drawImage(await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + s)).blob()), 0, 0, 96, 60); px.push(g.getImageData(0, 0, 96, 60).data) }
  const diff = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) n += Math.abs(a[i] - b[i]); return n / a.length }
  return { step: px.slice(1).map((p, i) => diff(p, px[i])), whole: diff(px[0], px.at(-1)) }
}, frames)
async function film(name, p, act, ms = 1600) {
  const cdp = await p.context().newCDPSession(p), shots = []
  cdp.on('Page.screencastFrame', f => { shots.push({ at: f.metadata.timestamp * 1000, data: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 480, maxHeight: 300 }); await wait(250)
  const from = Date.now(); await act(); await wait(ms); await cdp.send('Page.stopScreencast'); await cdp.detach()
  const first = shots.findLastIndex(f => f.at <= from), used = shots.slice(Math.max(0, first)); if (used.length < 2) return console.log(name.padEnd(30), 'nothing moved')
  const { step, whole } = await compare(used.map(f => f.data)), top = Math.max(...step), k = step.indexOf(top)
  // Grass and idle ants always move a little, so count only what's above that.
  const idle = [...step].sort((a, b) => a - b)[Math.floor(step.length / 4)], total = step.reduce((n, x) => n + Math.max(0, x - idle), 0)
  const busy = step.map((x, i) => x > Math.max(.25, top * .06) ? used[i + 1].at : 0).filter(Boolean), took = busy.length > 1 ? busy.at(-1) - busy[0] : 0
  const share = (top - idle) / Math.max(total, .01), cut = whole > 1.2 && share > 1 / 3
  console.log(name.padEnd(30), (cut ? 'JUMPS ' : 'smooth'), `biggest single frame ${(100 * share).toFixed(0)}% of the movement, at ${Math.round(used[k + 1].at - from)} ms, moving for ${Math.round(took)} ms, ${used.length} frames`)
  if (out) { const fs = await import('node:fs'), pick = [-2, -1, 0, 1, 2, 5, 10, 20].map(d => used[Math.min(used.length - 1, Math.max(0, k + 1 + d))]); pick.forEach((f, i) => fs.writeFileSync(`${out}/${name.replace(/\W+/g, '-')}-${i}.jpg`, Buffer.from(f.data, 'base64'))) }
}
const open = async (path = '') => { const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(); await p.goto(base + path); await p.waitForTimeout(1500); return p }
const click = (p, text) => () => p.evaluate(t => [...document.querySelectorAll('button,a')].find(e => e.innerText.trim().startsWith(t))?.click(), text), key = (p, k) => () => p.keyboard.press(k)
// Skip the opening tour and wait for a turn where the views can be switched.
const myTurn = async p => { for (let i = 0; i < 60; i++) { const s = await p.evaluate(() => [document.body.dataset.screen, !!document.querySelector('.steps')]); if (s[0] === 'yard' && s[1]) break; if (s[0] === 'tour') await p.keyboard.press('Enter'); await wait(300) } await wait(1500) }
const runs = [
  async () => { const p = await open('ants.html'); await film('picker: next species', p, key(p, 'ArrowRight')); await film('picker: next again', p, key(p, 'ArrowRight')); await film('picker: troop type', p, key(p, 'ArrowDown')) },
  async () => { const p = await open(); await film('title to setup', p, click(p, 'Play on this screen')); await film('setup back to title', p, key(p, 'Escape')) },
  async () => { const p = await open(); await click(p, 'Play on this screen')(); await wait(800); await film('start a game', p, click(p, 'Start'), 3000); await myTurn(p); await film('view 1, your ant', p, key(p, '1')); await film('view 2, one hill', p, key(p, '2')); await film('next hill', p, () => p.click('[data-cmd=nextHill]')); await film('zoom back out', p, key(p, 'z')); await film('zoom in on an ant', p, key(p, 'z')); await film('view 3, bird\'s-eye', p, key(p, '3')); await film('open the Escape menu', p, key(p, 'Escape')) },
  async () => { const p = await open(); await click(p, 'Play on this screen')(); await wait(800); await click(p, 'Practice a mini game')(); await wait(800); await film('practice list to duel', p, () => p.click('[data-game=sumo]'), 2500) },
]
for (const run of runs) await run().catch(e => console.log('stopped:', e.message.slice(0, 200)))
await b.close()
