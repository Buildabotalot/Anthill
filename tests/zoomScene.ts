import { newWorld } from '../src/sim/world.ts'
import { renderer } from '../src/client/arena.ts'
import { flyIn,renderMap } from '../src/client/map.ts'
import { sight } from '../src/client/grip.ts'
import { drawYard } from '../src/client/yard.ts'
import { lobby } from '../src/client/stage.ts'

const s=newWorld(1,2,8,0),seats=[1,0]
s.intro=0
drawYard(s,.4,'0',0,true)
lobby(2)
for(let i=0;i<10;i++)renderMap(s,seats,1+i*.4,'0')
const gl=renderer.getContext() as WebGL2RenderingContext
const created:Record<string,number>={}
for(const name of ['bufferData','createVertexArray','compileShader','createTexture'] as const){
  const fn=gl[name]
  Object.defineProperty(gl,name,{value:(...args:unknown[])=>{
    created[name]=(created[name]??0)+1
    return Reflect.apply(fn,gl,args)
  }})
}
const start=sight.reach
flyIn(s)
for(let i=0;i<120;i++)renderMap(s,seats,5+i/60,'0')
Object.assign(window,{zoomTrace:{start,end:sight.reach,created}})
