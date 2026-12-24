// Firewood stacked up every ledge, with the sawn ends facing out.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, Field, paper, pick, solo, stream, tube } from '../kit.ts'
import { noise, pine } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

const rings=paper(512,512,g=>{
  const c=stream(12),loop=(k:number,wob:number)=>{
    g.beginPath()
    for(let i=0;i<=90;i++){const a=i/90*6.283,d=k*(1+wob*(noise(Math.cos(a)*1.6+k*.004,Math.sin(a)*1.6+5)-.5));g.lineTo(248+d*Math.cos(a)+8*k/256,262+d*Math.sin(a)-6*k/256)}
  }
  g.fillStyle='#3a2819';g.fillRect(0,0,512,512)
  const wood=g.createRadialGradient(248,262,4,256,256,252)
  for(const [o,k] of [[0,'#a8713f'],[.35,'#c8945a'],[.7,'#dcb47c'],[.93,'#e3c08c'],[1,'#8b6a45']] as const)wood.addColorStop(o,k)
  g.fillStyle=wood;loop(250,.03);g.fill()
  for(let k=5;k<246;k+=4+7*c()){g.strokeStyle='#7a4c28';g.globalAlpha=.25+.4*c();g.lineWidth=.8+1.8*c()**2;loop(k,.08);g.stroke()}
  for(let i=0;i<90;i++){g.strokeStyle=c()<.5?'#f3deb4':'#6b4526';g.globalAlpha=.05+.12*c();g.lineWidth=1+c();const y=c()*512;g.beginPath();g.moveTo(0,y);g.lineTo(512,y+20);g.stroke()}
  g.globalAlpha=1;g.fillStyle='#2b1a0e'
  for(let i=0;i<7;i++){const a=i*.9+c(),from=i%3?60+80*c():0,to=150+90*c(),w=1+3*c();g.beginPath();g.moveTo(248+from*Math.cos(a),262+from*Math.sin(a));g.lineTo(248+to*Math.cos(a)-w*Math.sin(a),262+to*Math.sin(a)+w*Math.cos(a));g.lineTo(248+to*Math.cos(a)+w*Math.sin(a),262+to*Math.sin(a)-w*Math.cos(a));g.fill()}
})
// A log is one unit long and one across the radius, lying along y. Its bark is lumpy and its ends are flat.
const shape=(a:number,s:number)=>1-.1*noise(Math.cos(a)*1.5+s*7,Math.sin(a)*1.5+s*3)-.05*noise(a*5+s,s)
const trunks=[1,2,3].map(s=>{
  const g=tube(5,18,t=>[0,t,0,1]),p=g.getAttribute('position'),uv=g.getAttribute('uv')
  for(let i=0;i<p.count;i++){
    const a=Math.atan2(p.getZ(i),p.getX(i)),k=shape(a,s)*(1+.06*(noise(p.getY(i)*4+s,a*2)-.5))
    p.setXYZ(i,p.getX(i)*k,p.getY(i),p.getZ(i)*k);uv.setXY(i,uv.getX(i)*3.2,uv.getY(i)*2.4)
  }
  g.computeVertexNormals()
  const end=(top:boolean)=>{
    const e=new T.CircleGeometry(1,26).rotateX(top?-Math.PI/2:Math.PI/2),q=e.getAttribute('position')
    for(let i=0;i<q.count;i++){const a=Math.atan2(q.getZ(i),q.getX(i)),k=shape(a,s)*.985;q.setXYZ(i,q.getX(i)*k,top?1:0,q.getZ(i)*k)}
    return e
  }
  return {bark:g,ends:mergeGeometries([end(true),end(false)])}
})
export function woodpile(scene:T.Object3D){
  const r=stream(505),skin=clearView(pine.clone()),cut=clearView(new T.MeshStandardMaterial({map:rings,bumpMap:rings,bumpScale:1.5,roughness:.9}))
  const barks=trunks.map(t=>new Field(t.bark,skin)),ends=trunks.map(t=>new Field(t.ends,cut))
  const log=(x:number,y:number,z:number,k:number,len:number,pitch:number,yaw:number,gray=r())=>{
    const i=Math.floor(r()*3)
    barks[i].add(x,y,z,k,len,k,pitch,yaw,0,pick(r,['#ffffff','#d9c4b0','#b7a08a']))
    ends[i].add(x,y,z,k,len,k,pitch,yaw,0,gray<.3?'#c9bba6':gray<.65?'#fff2dd':'#e8cfa8')
  }
  // Each course lies on its side, sunk into the slope and tipped up a little at the sawn end.
  for(const [d,y,size] of [[7.7,.36,.46],[7.12,1.02,.36],[5.2,1.42,.42],[4.62,2.1,.36],[2.42,2.76,.36],[1.98,3.3,.27]]){
    for(let deg=0;deg<360;){
      const k=size*(.72+.45*r()),step=2.05*k/d*57.3
      deg+=step/2
      const p=polar('w',deg,d-.1+.25*r())
      if(!(d<2.6&&Math.abs(deg-180)>155)&&note('w','log',p.x,p.z,k,y+k)){
        const len=1.5+.5*r(),tip=1.2+.12*(r()-.5),yaw=p.a+.16*(r()-.5)
        log(p.x-Math.sin(yaw)*len*Math.sin(tip),y+.05*(r()-.5)-len*Math.cos(tip),p.z-Math.cos(yaw)*len*Math.sin(tip),k,len,tip,yaw)
      }
      deg+=step/2
    }
  }
  // Longer ones lie on the lawn, and two rounds wait to be split.
  const lay=(deg:number,d:number,y:number,k:number,len:number,turn:number)=>{
    const p=polar('w',deg,d),yaw=p.a+Math.PI/2+turn
    log(p.x-Math.sin(yaw)*len/2,y,p.z-Math.cos(yaw)*len/2,k,len,Math.PI/2,yaw)
    for(const u of [-.4,0,.4])note('w','long log',p.x+Math.sin(yaw)*len*u,p.z+Math.cos(yaw)*len*u,k,y+k)
  }
  lay(-62,8.9,.74,.78,5.2,.05);lay(-63,10.4,.68,.72,4.6,-.06);lay(-62,9.65,1.98,.7,4.4,.1)
  for(const [deg,d,k,h] of [[38,9.3,1.15,.95],[27,10.3,.85,1.3],[-28,9.4,1,.8]]){
    const p=polar('w',deg,d);if(note('w','round',p.x,p.z,k,h))log(p.x,0,p.z,k,h,0,r()*6,.5)
  }
  for(const f of [...barks,...ends])f.build(scene)
  const branch=scan('branch'),b=polar('w',8,9.2),o=solo(scene,branch.geometry,branch.material,b.x,.02,b.z)
  o.scale.setScalar(.2);o.rotation.y=1.35
  note('w','branch',b.x,b.z,.8,1.6)
}
