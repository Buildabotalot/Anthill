import * as T from 'three'
import type { Arena } from '../../sim/mini.ts'
import { altitude,type Foam } from '../../sim/minigames/bubble.ts'
import { cleared } from '../terrain.ts'
import { solo,stony } from '../kit.ts'

function create(scene:T.Scene){
  const jade=stony('soap',1.35,.3,.66,1.2,.012,{color:'#4d988a',roughness:.35})
  solo(scene,new T.CylinderGeometry(8,7.7,.72,72),jade,0,-.36)
  solo(scene,new T.TorusGeometry(8,.12,10,80).rotateX(Math.PI/2),new T.MeshStandardMaterial({color:'#ffd280'}))
  const film=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec3 n;
      void main(){n=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 n;
      void main(){
        vec3 v=normalize(n);
        float edge=pow(1.-abs(v.z),1.3);
        float glint=pow(max(0.,dot(v,normalize(vec3(-.4,.6,.56)))),37.);
        vec3 rainbow=.7+.3*cos(vec3(0.,2.,4.)+v.y*7.+edge*3.);
        gl_FragColor=vec4(rainbow+glint,.15+edge+glint);
      }`
  })
  const sphere=new T.SphereGeometry(.72,24,16)
  const spot=new T.CircleGeometry(.56,24).rotateX(-Math.PI/2)
  const shade=new T.MeshBasicMaterial({color:'#23545e',transparent:true,opacity:.64})
  const bubbles=Array.from({length:28},()=>{
    const ball=solo(scene,sphere,film)
    ball.castShadow=false
    return {ball,shadow:solo(scene,spot,shade)}
  })
  return (state:Arena)=>{
    const s=state as Foam
    cleared.value.set(9,1)
    bubbles.forEach(({ball,shadow},i)=>{
      const b=s.bubbles[i]
      ball.visible=shadow.visible=!!b
      if(!b)return
      ball.position.set(b.x,altitude(s,b),b.y)
      shadow.position.set(b.x,.022,b.y)
    })
  }
}
export default {create,wins:'Most bubbles wins',verb:'Jump',move:'Run',fixed:true,distance:21,at:.7,elevation:.7,levels:[0],backdropZ:-5}
