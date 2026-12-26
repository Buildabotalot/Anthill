// Plays whole games with only the keyboard, the way a person would, and reports errors and any turn that gets stuck.
// Run npm run build and npm start first, then: node docs/audit/play.mjs [seconds] [folder for screenshots] [address]
// It picks the shortest game. Give it about 600 seconds to reach the end of one.
import { chromium } from 'playwright'
const secs = +process.argv[2] || 70, out = process.argv[3], base = process.argv[4] || 'http://127.0.0.1:8787/'
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] })
const run = async (n, curious) => {
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage(), errs = [], log = [], shots = {}; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()))
  await p.goto(base); await p.waitForSelector('.picked'); const t0 = Date.now(), k = async (key, ms = 140) => { await p.keyboard.press(key); await p.waitForTimeout(ms) }
  await k('ArrowDown'); await k('Enter', 600); await p.locator('[data-cmd^=rounds-]').first().click(); await p.locator('[data-cmd=start]').click(); await p.waitForTimeout(600); let same = 0, last = '', stuck = 0, turns = 0, duels = 0, prev = ''
  while (Date.now() - t0 < secs * 1000) {
    const s = await p.evaluate(() => ({ screen: document.body.dataset.screen, pick: document.querySelector('.picked')?.dataset.cmd ?? '', cue: document.querySelector('.cue h2')?.innerText ?? '', mine: !!document.querySelector('.steps'), step: document.querySelector('.steps b')?.innerText ?? '' }))
    if (s.screen === 'finished') { log.push('FINISHED'); if (out) await p.screenshot({ path: `${out}/b${n}-finished.png` }); break }
    if (!shots[s.screen]) { shots[s.screen] = 1; if (out) await p.screenshot({ path: `${out}/b${n}-${s.screen}.png` }) }
    const mine = s.mine, now = s.screen + s.mine + s.step + s.cue; if (now !== last) { last = now; same = Date.now() } else if (mine && Date.now() - same > 9000) { stuck++; log.push('STUCK: ' + JSON.stringify(s)); same = Date.now(); if (out) await p.screenshot({ path: `${out}/b${n}-stuck${stuck}.png` }) }
    if (s.screen !== prev) { if (s.screen === 'turn' && prev !== 'turn') turns++; if (/duel|dive/.test(s.screen) && !/duel|dive|brief/.test(prev)) duels++; prev = s.screen }
    if (s.screen === 'pause') { await k('Escape', 300); continue }
    if (s.screen === 'tour') { await k('Enter', 300); continue }
    if (s.screen === 'walk' && mine) {
      // On foot: press Enter where it does something, otherwise turn toward the arrow and run.
      const t = await p.evaluate(() => { const e = document.querySelector('.way'); return e && { turn: +e.dataset.turn, far: +e.dataset.far * 6 } })
      const hold = async (key, ms) => { await p.keyboard.down(key); await p.waitForTimeout(ms); await p.keyboard.up(key) }
      if (/^Running/.test(s.cue)) await p.waitForTimeout(300)
      else if (/^Choose who|\?$/.test(s.cue) || s.pick === 'confirm') await k('Enter', 250)
      else if (!t || Math.random() < .03) await k('n', 300)
      else { if (Math.abs(t.turn) > .15) await hold(t.turn > 0 ? 'q' : 'e', Math.min(500, Math.abs(t.turn) / 2.3 * 1000 + 30)); await hold('w', Math.min(700, Math.max(60, t.far * 55))) }
    }
    else if (/duel|play/.test(s.screen)) { const d = 'wasd'[Math.floor(Math.random() * 4)]; await p.keyboard.down(d); await p.waitForTimeout(250); await p.keyboard.up(d); await k('Space', 60) }
    else if (s.screen === 'pile' || s.screen === 'turn' || s.screen === 'dive') await p.waitForTimeout(250)
    else if (!mine) { if (curious) await k(['Enter', 'v', 'ArrowLeft', 'Enter'][Math.floor(Math.random() * 4)], 300); else { await p.keyboard.down('Space'); await p.waitForTimeout(500); await p.keyboard.up('Space') } }
    else if (Math.random() < .3) await k(['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown'][Math.floor(Math.random() * 4)])
    else if (/^(next|confirm)/.test(s.pick) || Math.random() < .8) await k('Enter', 220); else await k('n', 220)
  }
  console.log(`game ${n}${curious ? ', pressing keys on other turns' : ''}: ${turns} turns started, ${duels} duels, stuck ${stuck}, errors ${errs.length}`, errs.slice(0, 2), log.slice(0, 4).join(' | ').slice(0, 500), 'screens:', Object.keys(shots).join(' ')); await p.close()
}
await Promise.all([run(1, false), run(2, true)]); await Promise.race([b.close(), new Promise(r => setTimeout(r, 3000))]); process.exit()
