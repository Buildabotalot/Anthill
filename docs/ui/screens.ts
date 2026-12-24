// Seven screens drawn over the real game scene. Open /docs/ui/?s=title, pick, lobby, walk, map, battle or duel.
import '@fontsource/barlow-semi-condensed/400.css'
import '@fontsource/barlow-semi-condensed/500.css'
import '@fontsource/barlow-semi-condensed/600.css'
import './ui.css'
import * as T from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { camera, renderer } from '../../src/client/arena.ts'
import { ant } from '../../src/client/ant.ts'
import { ball, Batch, box, meadow, pebble, sceneBase, tube } from '../../src/client/art.ts'
import { drawYard, yardScene } from '../../src/client/yard.ts' // yard.ts needs: export const yardScene = scene
import { sumoView } from '../../src/client/minigames/sumo.ts'
import { hills, ids, links, spots } from '../../src/sim/board.ts'
import { ground as height, scale } from '../../src/sim/walk.ts'
import { newWorld } from '../../src/sim/world.ts'
import { random } from '../../src/sim/random.ts'

const which = new URLSearchParams(location.search).get('s') ?? 'title'
const ui = document.querySelector<HTMLElement>('#ui')!
const colors = ['#f4533e', '#429fff', '#ffcb37', '#bd81ff']
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02
const sky = await new HDRLoader().loadAsync('/light/garden.hdr'); sky.mapping = T.EquirectangularReflectionMapping
// Behind the yard is a hedge far out of focus: soft green shapes, a few specks of sun, and dusk light above.
function hedge() {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, rng = { seed: 77 }, r = () => random(rng); c.width = 2048; c.height = 1024
  const f = g.createLinearGradient(0, 0, 0, 1024); [[0, '#c9b98a'], [.3, '#8f9a5c'], [.42, '#4c6230'], [.5, '#2c4220'], [1, '#22331a']].forEach(([o, k]) => f.addColorStop(o as number, k as string)); g.fillStyle = f; g.fillRect(0, 0, 2048, 1024)
  g.filter = 'blur(16px)'
  for (let i = 0; i < 520; i++) { const y = 300 + r() * 260; g.globalAlpha = .1 + r() * .3; g.fillStyle = ['#3d5a26', '#55752f', '#2a4420', '#6f8a3a', '#1f3519'][Math.floor(r() * 5)]; g.beginPath(); g.ellipse(r() * 2048, y, 20 + r() * 70, 16 + r() * 50, r() * 3, 0, 7); g.fill() }
  g.filter = 'blur(5px)'
  for (let i = 0; i < 46; i++) { g.globalAlpha = .06 + r() * .2; g.fillStyle = r() < .6 ? '#d9d58a' : '#f1d9a0'; g.beginPath(); g.arc(r() * 2048, 290 + r() * 190, 7 + r() * 17, 0, 7); g.fill() }
  const x = new T.CanvasTexture(c); x.mapping = T.EquirectangularReflectionMapping; x.colorSpace = T.SRGBColorSpace; return x
}
const backdrop = hedge()
// A real garden photo lights everything, so shells catch believable reflections.
const look = (s: T.Scene, haze = .05) => { s.fog = new T.FogExp2('#2c4220', haze); s.background = backdrop; s.environment = sky; s.backgroundIntensity = .95; s.environmentIntensity = .7; s.traverse(o => { if (o instanceof T.HemisphereLight) o.intensity = .9; if (o instanceof T.DirectionalLight) { o.intensity = 3.1; o.color.set('#ffd9a0') } }) }
const shot = (p: number[], at: number[], fov = 38) => { camera.fov = fov; camera.position.set(p[0], p[1], p[2]); camera.lookAt(at[0], at[1], at[2]); camera.updateProjectionMatrix() }
const lives = (n: number, of: number) => `<div class="lives">${'<i></i>'.repeat(n)}${'<i class="lost"></i>'.repeat(of - n)}</div>`
const icon: Record<string, string> = {
  leaf: '<svg viewBox="0 0 20 20"><path d="M3 17C2 8 8 2 18 2c0 10-5 16-13 14z" fill="#8ed04b"/><path d="M3 18 13 7" stroke="#4b7f22" stroke-width="1.3" fill="none"/></svg>',
  sugar: '<svg viewBox="0 0 20 20"><path d="M10 2l7 4v8l-7 4-7-4V6z" fill="#fff"/><path d="M10 10l7-4v8l-7 4z" fill="#d9dfe6"/><path d="M10 10L3 6v8l7 4z" fill="#eef1f5"/></svg>',
  grit: '<svg viewBox="0 0 20 20"><path d="M4 14l2-8 6-3 5 5-1 7-7 3z" fill="#d9b27c"/><path d="M12 3l5 5-1 7-5-5z" fill="#b98d57"/></svg>',
  sap: '<svg viewBox="0 0 20 20"><path d="M10 2c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z" fill="#f2a01e"/><path d="M8 11c-1 2-.5 4 1 5" stroke="#ffe0a0" stroke-width="1.4" fill="none" stroke-linecap="round"/></svg>' }
function place(x: number, y: number, z: number, html: string) { const v = new T.Vector3(x, y, z).project(camera); return `<div class="at" style="left:${(1 + v.x) * 50}%;top:${(1 - v.y) * 50}%">${html}</div>` }
const soil = async (name: string, repeat: number) => { const m = new T.MeshStandardMaterial(), load = async (f: string) => { const x = await new T.TextureLoader().loadAsync(`/textures/${name}/${f}.jpg`); x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(repeat, repeat); x.anisotropy = 8; return x }; [m.map, m.normalMap, m.roughnessMap] = await Promise.all(['color', 'normal', 'roughness'].map(load)); m.map!.colorSpace = T.SRGBColorSpace; m.normalScale.set(1.6, 1.6); return m }
function stage() { const { scene, sun } = sceneBase(); scene.background = new T.Color('#e9cf9c'); scene.fog = new T.FogExp2('#e9cf9c', .021); sun.position.set(-16, 17, -9); const g = new T.Group(); meadow(g); scene.add(g); look(scene); return { scene, ground: g } }

if (which === 'map') {
  // A game in round 4: every colony has moved, two hills are shared and one is still wild.
  const s = newWorld(16), hold: Record<string, [string, string]> = {
    p1: ['0', '6'], p2: ['0', '3'], p3: ['0', '2'], p4: ['0', '1'], p5: ['0', '1'], p6: ['0', '4'], c2: ['0', '5'], g1: ['1', '4'], g2: ['1', '2'], g3: ['1', '3'], g4: ['1', '1'], g5: ['1', '2'], g6: ['1', '5'], c1: ['1', '3'], c5: ['1', '2'],
    s1: ['2', '3'], s2: ['2', '4'], s3: ['2', '2'], s4: ['2', '1'], s5: ['2', '1'], s6: ['2', '3'], b2: ['2', '4'], b6: ['2', '2'], b7: ['2', '6'], w1: ['3', '2'], w2: ['3', '5'], w3: ['3', '3'], w4: ['3', '1'], w5: ['3', '1'], w6: ['3', '4'], b1: ['3', '3'],
  }
  for (const i of ids) { const [owner, n] = hold[i] ?? ['', '']; if (n) s.posts[i] = { ...s.posts[i], owner, troops: Array(+n).fill(0) } }
  drawYard(s, .4)
  // Paint each colony's land: a soft patch on every spot, and a band along every path between two of its spots.
  const paint = (g: T.BufferGeometry, c: string, o: number) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); yardScene.add(m) }
  const y = (x: number, z: number) => height(x * scale, z * scale) / scale + .05
  const drape = (g: T.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setY(i, y(p.getX(i), p.getZ(i))); return g }
  for (const i of ids) if (s.posts[i].owner) paint(drape(new T.RingGeometry(0, 1.25, 40, 5).rotateX(-Math.PI / 2).translate(spots[i].x, 0, spots[i].z)), colors[+s.posts[i].owner], .78)
  for (const [i, j] of links) {
    const a = spots[i], b = spots[j], o = s.posts[i].owner; if (!o || o !== s.posts[j].owner) continue
    const d = Math.hypot(b.x - a.x, b.z - a.z), g = new T.PlaneGeometry(.62, Math.max(.1, d - 2.4), 3, Math.ceil(d * 5)).rotateX(-Math.PI / 2).rotateY(Math.atan2(b.x - a.x, b.z - a.z)).translate((a.x + b.x) / 2, 0, (a.z + b.z) / 2)
    paint(drape(g), colors[+o], .6)
  }
  renderer.render(yardScene, camera)
  const makes: Record<string, string> = { g: 'leaf', p: 'sugar', s: 'grit', w: 'sap' }, pick = 'c6'
  const label = (h: string) => { const all = ids.filter(i => spots[i].hill === h), feet = all.filter(i => spots[i].level === 'foot').length, k = makes[h]; return `<b>${hills[h].name}</b> ${k ? icon[k] + feet : `<span class="any">${Object.values(icon).join('')}</span>` + feet}` }
  const count = (id: string, f: (i: string) => number) => ids.filter(i => s.posts[i].owner === id).reduce((n, i) => n + f(i), 0)
  const bag = [[4, 2, 0, 1], [0, 5, 1, 0], [1, 0, 3, 2], [2, 1, 0, 4]], names = ['You', 'Mia', 'Sam', 'Bot']
  ui.className = 'map'
  ui.innerHTML = `${ids.map(i => place(spots[i].x, spots[i].y + .1, spots[i].z, `<b class="n ${s.posts[i].owner ? '' : 'wild'} ${i === pick ? 'pick' : ''}">${spots[i].level === 'crown' ? '<i>♛</i>' : ''}${s.posts[i].troops.length}</b>`)).join('')}
    ${Object.entries(hills).map(([k, h]) => place(h.x, .3, h.z + (h.z < 0 ? -6.7 : 4.9), `<div class="hill">${label(k)}</div>`)).join('')}
    <div class="tl"><div class="big"><b>Your turn</b></div><div class="dim">Round 4 of 8</div></div>
    <div class="tc steps"><span class="done">Harvest</span><span class="done">Build</span><b>March</b><span>Regroup</span><span class="clock">0:48</span></div>
    <table class="tr who"><tr><td></td><td>Spots</td><td>Crowns</td><td>Ants</td>${Object.values(icon).map(v => `<td>${v}</td>`).join('')}</tr>
      ${names.map((n, i) => `<tr class="${i ? '' : 'on'}" style="--c:${colors[i]}"><td><u></u>${n}</td><td>${count(String(i), () => 1)}</td><td>${count(String(i), k => +(spots[k].level === 'crown'))}</td><td>${count(String(i), k => s.posts[k].troops.length)}</td>${bag[i].map(v => `<td>${v}</td>`).join('')}</tr>`).join('')}</table>
    <div class="bc"><div class="big"><b>March 4 ants up Compost Heap</b></div><div class="dim keys"><span>Arrows pick a spot</span><span>Enter to march</span><span>N next step</span><span>V change view</span></div></div>`
} else if (which === 'pick') {
  const { scene, ground } = stage(), b = new Batch(scene, 1600)
  const dirt = new T.Mesh(new T.CircleGeometry(16, 90), await soil('soil', 5)); dirt.rotation.x = -Math.PI / 2; dirt.position.y = -.02; dirt.receiveShadow = true; scene.add(dirt)
  const all = [['fire', 'Fire ant'], ['bullet', 'Bullet ant'], ['blue', 'Steel blue ant'], ['honeypot', 'Honeypot ant'], ['weaver', 'Weaver ant'], ['silver', 'Silver ant']], at = 1
  ant(b, 'bullet', -.25, 0, 0, 1.05, .98, .5, '', true, 1.1); ant(b, 'fire', -4.6, 0, -2.8, 1.05, .9, .2, '', true, .4); ant(b, 'blue', 4.6, 0, -2.8, 1.05, .9, 1.4, '', true, 2)
  ground.position.y = -.4; b.flush(); shot([0, 1.15, 6.6], [0, .28, 0], 40); renderer.render(scene, camera)
  ui.innerHTML = `<div class="tl"><h2>Pick your ant</h2></div>
    <div class="bc picker"><h1>${all[at][1]}</h1><div class="big dim">Big and armored, with one of the most painful stings of any insect.</div>
      <div class="row big">${all.map(([, n], i) => `<span class="${i === at ? 'on' : i === 3 ? 'taken' : ''}">${n.replace(' ant', '')}${i === 3 ? '<small>Mia</small>' : ''}</span>`).join('')}</div>
      <div class="dim keys"><span>Left and right to flip</span><span>Up and down for troop types</span><span>Enter to pick</span></div></div>`
} else if (which === 'title' || which === 'walk') {
  const s = newWorld(16); const a = s.players[0].ant
  if (which === 'title') { Object.assign(a, { x: -9 * 6, z: -5 * 6, y: 0, facing: 2.35, count: 0, walk: .9 }) } else Object.assign(a, { x: a.x + 6, z: a.z + 21, facing: 2.5, count: 5, walk: 1.2 })
  drawYard(s, .4, '0', which === 'title' ? 0 : -.6); look(yardScene, .035)
  const x = a.x / 6, z = a.z / 6, y = camera.position.y
  if (which === 'title') shot([x - 1.0, .26, z + .42], [x + 1.02, .5, z - 1.12], 42)
  else { const f = a.facing; shot([x - Math.sin(f) * 2.2, y - .55, z - Math.cos(f) * 2.2], [x + Math.sin(f) * 1.6, y - 1.15, z + Math.cos(f) * 1.6], 46) }
  renderer.render(yardScene, camera)
  if (which === 'title') ui.innerHTML = `<h1 class="tl">Ant Hill</h1><nav class="bl menu"><span class="on">Play with friends</span><span>Play on this screen</span><span>Walk the yard</span><span>Meet the ants</span></nav>`
  else {
    const near = Object.entries(spots).filter(([, p]) => Math.hypot(p.x - x, p.z - z) < 9 && new T.Vector3(p.x, p.y + .6, p.z).project(camera).z < 1).map(([i, p]) => place(p.x, p.y + .82, p.z, `<b class="big">${s.posts[i].troops.length}</b>`)).join('')
    ui.innerHTML = `${near}<div class="tl"><div class="big"><b>Your march</b></div><div class="dim">0:48</div></div>
      <div class="tr score">${[['You', 9], ['Mia', 10], ['Sam', 7], ['Bot', 6]].map(([n, v], i) => `<div style="--c:${colors[i]}"><div class="n">${v}</div><div class="dim">${n}</div></div>`).join('')}</div>
      <div class="bl stock"><span>${icon.leaf}4</span><span>${icon.sugar}2</span><span>${icon.grit}3</span><span>${icon.sap}1</span></div>
      <div class="br"><b>5</b> <span class="dim">ants with you</span></div>`
  }
} else {
  const { scene, ground } = stage(); const b = new Batch(scene, 1600)
  if (which === 'lobby') {
    const xs = [-3.9, -1.3, 1.3, 3.9]
    b.add(tube, '#6d4a2f', 0, -.33, 0, .34, 15, .34, 0, 0, Math.PI / 2); b.add(tube, '#7d5838', 5.6, .1, -.5, .12, 2.4, .12, .4, 0, -.7)
    for (let i = 0; i < 60; i++) b.add(pebble, i % 2 ? '#5a3b24' : '#8b6340', -7 + i * .24, -.05 + .05 * Math.sin(i * 7), .22 * Math.sin(i * 3), .1, .03, .05, 0, i)
    xs.forEach((x, i) => ant(b, String(i), x, 0, 0, .5 - i * .1, .62, i * .9, '', true, i))
    ground.position.y = -1.6; b.flush(); shot([0, 1.35, 9.4], [0, .62, 0], 40); renderer.render(scene, camera)
    const seats = [['You', 'Keyboard'], ['Mia', 'Online'], ['Sam', 'Controller'], ['Bot', 'Open seat']]
    ui.innerHTML = `<div class="tl"><h2>Room FERN</h2><div class="dim big">Copy link</div></div>${xs.map((x, i) => place(x, -.92, .4, `<div class="big"><b>${seats[i][0]}</b></div><div class="dim">${seats[i][1]}</div>`)).join('')}
      <div class="bl"><div class="row big"><span class="label">Mini games</span><span>Survive</span><span>Shoot</span><span>Race</span><span>Grab</span><span class="off">Outsmart</span></div><div class="row big"><span class="label">Length</span><span class="off">Quick</span><span>Full</span></div></div><h2 class="br">Start</h2>`
  }
  if (which === 'battle') {
    for (let i = 0; i < 260; i++) b.add(pebble, ['#8a5a36', '#a06b41', '#75492b'][i % 3], Math.sin(i * 12.9) * 9, -.03, Math.cos(i * 7.7) * 6 - 1, .05 + (i % 7) * .025, .05, .07, 0, i)
    const dirt = new T.Mesh(new T.CircleGeometry(13, 80), await soil('soil', 5)); dirt.rotation.x = -Math.PI / 2; dirt.position.y = -.02; dirt.receiveShadow = true; scene.add(dirt)
    ant(b, '0', -1.75, 0, 0, Math.PI / 2 - .12, .95, .6, '', true, 1.2); ant(b, '1', 1.75, 0, 0, -Math.PI / 2 + .12, .95, 2.1, '', true, .3)
    for (let i = 0; i < 6; i++) ant(b, '0', -4 - (i % 3) * 1.25, 0, -1.2 - Math.floor(i / 3) * 1.3 + (i % 2) * .4, Math.PI / 2, .72, i, 'helmet', false, i)
    for (let i = 0; i < 2; i++) ant(b, '1', 4.2 + i * 1.3, 0, -1.4 + i * .5, -Math.PI / 2, .72, i, 'runner', false, i)
    b.add(ball, '#f5b53a', -2.55, .2, 1.55, .2, .19, .2); for (let i = 0; i < 4; i++) b.add(box, '#5d3b22', -1.72 + i * .09, .1 + i * .012, 1.62, .1, .05, .5, .1, .4 + i * .02, .12)
    b.flush(); shot([0, .95, 7.6], [0, .72, 0], 40); renderer.render(scene, camera)
    ui.innerHTML = `<div class="tc"><h2>Bottle Cap Sumo</h2><div class="big">Shove them off the cap. Space to dash.</div></div>
      <div class="bl"><div class="huge">7</div><div class="big">You</div></div><div class="br"><div class="huge">3</div><div class="big">Mia</div></div>
      ${place(-2.55, -.22, 1.55, '<b>1</b> Honeydew')}${place(-1.55, -.22, 1.62, '<b>2</b> Bark shield')}<div class="bc big">Sam can join <b>4</b></div>`
  }
  if (which === 'duel') {
    ground.position.y = -3.4; sumoView(scene)({ radius: 7 } as never)
    ant(b, '0', -.7, .03, 3.6, Math.PI - .22, .9, 1.1, '', true, 1); ant(b, '1', .9, .03, -1.6, .35, .9, 2.4, '', true, 2)
    b.flush(); shot([-.25, 2.05, 8.1], [.15, .35, -.6], 50); look(scene); renderer.render(scene, camera)
    ui.innerHTML = `<div class="tl"><div class="big"><b>You</b></div>${lives(4, 5)}</div><h2 class="tc">18</h2><div class="tr"><div class="big"><b>Mia</b></div>${lives(2, 3)}</div>`
  }
}
document.body.dataset.ready = '1'
