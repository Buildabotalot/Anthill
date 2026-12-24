import * as T from 'three'
const renderer = new T.WebGLRenderer({ canvas: document.querySelector('canvas')!, antialias: true })
renderer.setSize(innerWidth, innerHeight)
const scene = new T.Scene()
scene.background = new T.Color(0xabc576)
const camera = new T.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100)
camera.position.z = 6
scene.add(new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshNormalMaterial()))
renderer.render(scene, camera)
document.body.dataset.screen = 'yard'
