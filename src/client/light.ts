import * as T from 'three'
import { sight } from './grip.ts'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
// Behind the yard is a real garden with low sun coming through the trees, as far out of focus as a macro lens would throw it.
const backdrop=await new T.TextureLoader().loadAsync('/textures/park/color.jpg')
backdrop.mapping=T.EquirectangularReflectionMapping;backdrop.colorSpace=T.SRGBColorSpace
const hasSky=import.meta.env.VITE_SKY==='true'
const sky=hasSky?await new HDRLoader().loadAsync('/light/garden.hdr'):null
if(sky)sky.mapping=T.EquirectangularReflectionMapping
// A real garden photo lights everything, so shells catch believable reflections. Both photos turn until their sun is where ours is.
export const look=(s:T.Scene,haze=.05)=>{
  s.fog=new T.FogExp2('#75803c',haze*.5)
  s.background=backdrop;s.backgroundIntensity=.95
  if(sky)s.environment=sky
  s.environmentIntensity=.72
  s.traverse(o=>{
    if(o instanceof T.HemisphereLight)o.intensity=.6
    if(o instanceof T.DirectionalLight){
      o.intensity=5.2;o.color.set('#ffd092')
      s.backgroundRotation.y=s.environmentRotation.y=.63-Math.atan2(o.position.z,o.position.x)+.3
    }
  })
}
// One shadow map covers the whole yard from above. Down at ant height it closes in on what you can see, so shadows stay sharp.
export function sunFollows(scene:T.Scene,sun:T.DirectionalLight){
  const from=sun.position.clone().normalize(),ahead=new T.Vector3(),c=sun.shadow.camera
  const {bias,normalBias}=sun.shadow
  const right=new T.Vector3(0,1,0).cross(from).normalize(),up=from.clone().cross(right)
  // The map has no fog. Fog too thin to see keeps the shaders that are already loaded, so opening the map doesn't stall.
  const clear=new T.FogExp2('#75803c',0)
  scene.add(sun.target)
  scene.onBeforeRender=()=>{
    scene.fog??=clear
    const half=sight.shade,fine=Math.min(1,half/12)**2
    ahead.copy(sight.at)
    // Smaller shadow pixels need less of a gap between a thing and its shadow.
    sun.shadow.bias=bias*fine;sun.shadow.normalBias=normalBias*fine
    // Move in whole shadow pixels, or edges crawl as you walk.
    const step=2*half/sun.shadow.mapSize.x,x=ahead.dot(right),y=ahead.dot(up)
    ahead.addScaledVector(right,Math.round(x/step)*step-x).addScaledVector(up,Math.round(y/step)*step-y)
    sun.target.position.copy(ahead);sun.position.copy(ahead).addScaledVector(from,60)
    sun.updateMatrixWorld();sun.target.updateMatrixWorld()
    if(c.right!==half){c.left=c.bottom=-half;c.right=c.top=half;c.near=1;c.far=130;c.updateProjectionMatrix()}
  }
}
