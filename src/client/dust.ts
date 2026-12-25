// Draws what scuff.ts kicks up: grains, soft dust that's lit like the ground, and rings that stop where the water does.
import * as T from 'three'
import { heaped, pieces } from './detail.ts'
import { shore } from './hills/grounds.ts'
import { lump } from './kit.ts'
import { grains, puffs, rings, room } from './scuff.ts'
import { matte, pool, speckle } from './terrain.ts'
import { hills } from '../sim/board.ts'

const colors=new Map<string,T.Color>(),shade=(c:string)=>{let k=colors.get(c);if(!k)colors.set(c,k=new T.Color(c));return k}
export function dust(scene:T.Scene,sun:T.Vector3){
  const many=(g:T.BufferGeometry,m:T.Material,n:number,order:number)=>{
    const mesh=new T.InstancedMesh(g,m,n)
    mesh.setColorAt(0,shade('#ffffff'));mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false;mesh.renderOrder=order;mesh.count=0;scene.add(mesh)
    return mesh
  }
  const dry=new T.MeshStandardMaterial({roughness:.95});dry.onBeforeCompile=s=>{matte(s,.08)}
  const bits=many(lump(0,5,.7),dry,room.grains,0)
  bits.receiveShadow=true

  const soft=new T.MeshLambertMaterial({transparent:true,depthWrite:false})
  soft.onBeforeCompile=s=>{
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec4 puff;varying vec4 vPuff;varying vec2 vOn;varying float vHigh;')
      // It always faces you, and takes its light from above like the ground does.
      .replace('#include <defaultnormal_vertex>','vec3 transformedNormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
      .replace('#include <project_vertex>',`
        vec3 mid=instanceMatrix[3].xyz;float size=length(instanceMatrix[0].xyz);
        vec3 seen=mid+(vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x)*position.x+vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y)*position.y)*size;
        vPuff=puff;vOn=position.xy;vHigh=seen.y-puff.y;
        vec4 mvPosition=viewMatrix*vec4(seen,1.);gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(mid,1.);')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec4 vPuff;varying vec2 vOn;varying float vHigh;${speckle}`)
      .replace('#include <opaque_fragment>','outgoingLight*=1.3;\n#include <opaque_fragment>')
      .replace('#include <map_fragment>',`
        vec2 q=vOn*1.6+vPuff.z;float wisp=.6*speckle(q+vPuff.w)+.4*speckle(q*2.3-vPuff.w);
        // It thins out toward its edge, where it meets the ground, and right in front of your eyes.
        diffuseColor.a*=vPuff.x*smoothstep(1.,.1,length(vOn)+.9*(wisp-.42))*smoothstep(0.,.06,vHigh)*smoothstep(.4,1.,vViewPosition.z);`)
  }
  const clouds=many(new T.PlaneGeometry(2,2),soft,room.puffs,3),puff=new T.InstancedBufferAttribute(new Float32Array(room.puffs*4),4)
  puff.setUsage(T.DynamicDrawUsage);clouds.geometry.setAttribute('puff',puff);clouds.receiveShadow=true

  const {x,z}=hills.b,flat=new T.Vector2(sun.x,sun.z).normalize()
  const waves=many(new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,premultipliedAlpha:true,depthWrite:false,uniforms:{pool,pieces,sun:{value:flat}},
    vertexShader:`attribute vec4 puff;varying vec4 vPuff;varying vec2 vOn,vSpot;
      void main(){vec4 at=instanceMatrix*vec4(position,1.);vPuff=puff;vOn=position.xz;vSpot=at.xz-vec2(${x.toFixed(3)},${z.toFixed(3)});gl_Position=projectionMatrix*viewMatrix*at;}`,
    fragmentShader:`varying vec4 vPuff;varying vec2 vOn,vSpot;uniform sampler2D pool;uniform vec2 sun;${heaped}${shore}
      void main(){
        float deep=shore(pool,vSpot);if(deep<0.)discard;
        // A few waves close together, running outward. The side that leans to the sun is bright and the other dark.
        float d=length(vOn),behind=(vPuff.y-d)*vPuff.z,wave=behind<0.||d>1.?0.:sin(behind*6.283)*exp(-behind*1.1)*smoothstep(0.,.12,behind);
        float lean=wave*dot(vOn/max(d,.001),sun),a=vPuff.x*smoothstep(0.,.12,deep)*smoothstep(1.,.75,d);
        gl_FragColor=vec4(vec3(1.,.97,.88)*a*(max(0.,lean)*.85+abs(wave)*.17),a*max(0.,-lean)*.55);
      }`
  }),room.rings,0),wave=new T.InstancedBufferAttribute(new Float32Array(room.rings*4),4)
  wave.setUsage(T.DynamicDrawUsage);waves.geometry.setAttribute('puff',wave)

  const at=new T.Object3D()
  const send=(mesh:T.InstancedMesh,n:number,...more:T.BufferAttribute[])=>{
    if(n)for(const a of [mesh.instanceMatrix,...more]){a.clearUpdateRanges();a.addUpdateRange(0,n*a.itemSize);a.needsUpdate=true}
    mesh.count=n
  }
  return ()=>{
    grains.forEach((g,i)=>{
      const left=(g.life+(g.down?0:1)-g.age)/.3
      at.position.set(g.x,g.y,g.z);at.rotation.set(g.turn,g.turn*1.7,g.turn*.6);at.scale.setScalar(g.size*Math.max(0,Math.min(1,left)));at.updateMatrix()
      bits.setMatrixAt(i,at.matrix);bits.setColorAt(i,shade(g.color))
    })
    send(bits,grains.length,bits.instanceColor!)
    at.rotation.set(0,0,0)
    puffs.forEach((p,i)=>{
      const u=p.age/p.life
      at.position.set(p.x,p.y,p.z);at.scale.setScalar(p.size);at.updateMatrix()
      clouds.setMatrixAt(i,at.matrix);clouds.setColorAt(i,shade(p.color));puff.setXYZW(i,p.haze*Math.min(1,u*9)*(1-u)**1.4,p.low,p.seed,p.age*.5)
    })
    send(clouds,puffs.length,clouds.instanceColor!,puff)
    rings.forEach((w,i)=>{
      const u=w.age/w.life
      at.position.set(w.x,w.y+.004,w.z);at.scale.setScalar(w.reach);at.updateMatrix()
      waves.setMatrixAt(i,at.matrix);wave.setXYZW(i,w.force*Math.min(1,u*8)*(1-u)**1.5,1-(1-u)**1.6,w.reach/.07,0)
    })
    send(waves,rings.length,wave)
  }
}
