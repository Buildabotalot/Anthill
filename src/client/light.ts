import * as T from 'three'
import { random } from '../sim/random.ts'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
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
const hasSky=import.meta.env.VITE_SKY==='true'
const sky=hasSky?await new HDRLoader().loadAsync('/light/garden.hdr'):null
if(sky)sky.mapping=T.EquirectangularReflectionMapping
// A real garden photo lights everything, so shells catch believable reflections.
export const look = (s: T.Scene, haze = .05) => { s.fog = new T.FogExp2('#2c4220', haze); s.background = backdrop; if(sky)s.environment=sky;
 s.backgroundIntensity = .95; s.environmentIntensity = .7; s.traverse(o => { if (o instanceof T.HemisphereLight) o.intensity = .9; if (o instanceof T.DirectionalLight) { o.intensity = 3.1; o.color.set('#ffd9a0') } }) }
