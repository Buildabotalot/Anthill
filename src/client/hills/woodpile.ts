// Firewood stacked up every ledge, with the sawn ends facing out.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, paper, pick, sheet, solo, stony, stream, tint, tube } from '../kit.ts'
import { heaped, pieces, tufted } from '../detail.ts'
import { matte, noise, pine, speckle } from '../terrain.ts'
import { clear, note, polar } from './place.ts'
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
export const trunks=[1,2,3].map(s=>{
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
// Up close a cut end shows finer rings, pores in rows, rays toward the middle and the scratches of the saw.
export const sawn=new T.MeshStandardMaterial({map:rings,bumpMap:rings,bumpScale:1.5,roughness:.9})
sawn.customProgramCacheKey=()=>'sawn'
sawn.onBeforeCompile=s=>{
  s.uniforms.pieces=pieces
  matte(s,.3)
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+speckle+heaped)
    .replace('#include <map_fragment>',`#include <map_fragment>
      vec2 q=vMapUv-vec2(.485,.488),qx=dFdx(vMapUv),qy=dFdy(vMapUv);float pixel=length(fwidth(vMapUv)),d=length(q)*(1.+.05*speckle(normalize(q+.0001)*1.6+3.)),turned=atan(q.x,q.y),near=1.-smoothstep(.0015,.005,pixel),nearer=1.-smoothstep(.0004,.0014,pixel);
      if(near>0.){
        float ring=fract(d*62.+.5*speckle(q*9.)),late=smoothstep(.45,.95,ring)*(1.-smoothstep(.95,1.,ring));
        float ray=speckle(vec2(turned*70.,d*9.)),scratch=speckle(vec2(q.x*30.+q.y*8.,q.y*420.-q.x*60.));
        vec4 pore=heaped(q*170.,0.,qx*170.,qy*170.);
        diffuseColor.rgb*=mix(1.,(1.14-.34*late)*(.84+.32*ray)*(.86+.28*scratch)*(1.-.45*nearer*step(pore.w,.35)*smoothstep(.2,.6,pore.z)*(1.-late)),near);
      }`)
}
// Moss creeps over whatever faces the sky and stays damp. In a duel everything is bigger, by size.
export function mossy(m:T.MeshStandardMaterial,size=1){
  m.customProgramCacheKey=()=>'mossy log'+size
  m.onBeforeCompile=s=>{
    s.uniforms.pieces=pieces
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+speckle+heaped+tufted)
      .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
        vec3 here=vWhere/${size.toFixed(1)};vec4 brush;float seen;vec2 lie=here.xz+here.y*vec2(.3,.7);vec3 green=tufted(lie,dFdx(lie),dFdy(lie),length(fwidth(here)),brush,seen);
        float sky=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),tuft=speckle(here.xz*1.1+here.y)+.35*(speckle(here.xz*9.+here.y*7.)-.5);
        float moss=smoothstep(.55,.62,tuft+.12*seen*(brush.z-.5))*smoothstep(.15,.6,sky+.3*(speckle(here.xz*21.)-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb*1.25,green*.85,moss*.95);
        normal=normalize(normal+(viewMatrix*vec4(brush.x,0.,brush.y,0.)).xyz*.7*moss*seen);`)
  }
  return m
}
// Shelf fungus: a ridged half disc with a pale rim.
export const shelf=(()=>{
  const at=(top:boolean)=>sheet(7,16,(u,t)=>{const a=u*1.62,k=t*(1+.07*Math.sin(a*5));return [k*Math.sin(a),top?.3*(1-t**2.2)+.03*Math.sin(t*20):-.05*(1-t),k*Math.cos(a)*.82]}),bands=[tint.clone().set('#5d3a22'),tint.clone().set('#a8743f'),tint.clone().set('#7a4d2b'),tint.clone().set('#e6d3ad')]
  return mergeGeometries([at(true),at(false)].map((g,i)=>{const uv=g.getAttribute('uv');return dyed(g,j=>i?tint.set('#d9c6a0'):bands[Math.min(3,Math.floor(uv.getY(j)*4))])}))
})()
// A chip split along the grain: thick at one end, thin at the other, with torn ends.
export const splinter=(()=>{
  const g=new T.BoxGeometry(1,.16,.5,9,1,6),p=g.getAttribute('position')
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i),end=Math.abs(x)>.49?.22*(noise(z*17+x*5,3)-.3):0
    p.setXYZ(i,x-Math.sign(x)*end,y*(.75+.5*x)*(.7+.6*noise(x*4,z*9))+.05*Math.sin(x*2.6),z*(.8+.35*noise(x*3+9,2)))
  }
  g.computeVertexNormals()
  return g
})()
export const shelfMat=clearView(stony('shelf',6,1,.8,1.15,.01,{vertexColors:true,side:T.DoubleSide,roughness:.75}))
export const chipMat=clearView(stony('chip',5,1,.8,1.2,.006,{},`
    float fiber=.6*speckle(vec2(vSpot.x*.9,vSpot.z*9.+vSpot.y*7.))+.4*speckle(vec2(vSpot.x*2.4,vSpot.z*31.+vSpot.y*17.));
    diffuseColor.rgb*=.55+.9*fiber;shape+=fiber*.8;`))
export function woodpile(scene:T.Object3D){
  const r=stream(505),skin=clearView(mossy(pine.clone())),cut=clearView(sawn)
  const barks=trunks.map(t=>new Field(t.bark,skin)),ends=trunks.map(t=>new Field(t.ends,cut))
  const log=(x:number,y:number,z:number,k:number,len:number,pitch:number,yaw:number,gray=r())=>{
    const i=Math.floor(r()*3)
    barks[i].add(x,y,z,k,len,k,pitch,yaw,0,pick(r,['#ffffff','#d9c4b0','#b7a08a']))
    ends[i].add(x,y,z,k,len,k,pitch,yaw,0,gray<.3?'#c9bba6':gray<.65?'#fff2dd':'#e8cfa8')
  }
  const drips:{x:number;y:number;z:number;k:number;a:number}[]=[]
  // Each course lies on its side, sunk into the slope and tipped up a little at the sawn end.
  for(const [d,y,size] of [[7.7,.36,.46],[7.12,1.02,.36],[5.2,1.42,.42],[4.62,2.1,.36],[2.42,2.76,.36],[1.98,3.3,.27]]){
    for(let deg=0;deg<360;){
      const k=size*(.72+.45*r()),step=2.05*k/d*57.3
      deg+=step/2
      const p=polar('w',deg,d-.1+.25*r())
      if(!(d<2.6&&Math.abs(deg-180)>155)&&note('w','log',p.x,p.z,k,y+k)){
        const len=1.5+.5*r(),tip=1.2+.12*(r()-.5),yaw=p.a+.16*(r()-.5)
        if(r()<.13)drips.push({x:p.x,y,z:p.z,k,a:yaw})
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
  // On the lying logs: fungus on the shaded side, and sap running from the cut ends.
  const shelves=new Field(shelf,shelfMat)
  const sap=new Field(new T.SphereGeometry(1,16,12),clearView(new T.MeshPhysicalMaterial({color:'#d97a12',emissive:'#7a3203',emissiveIntensity:.5,roughness:.08,clearcoat:1})))
  const side=polar('w',-62,8.9),yaw=side.a+Math.PI/2+.05,out=side.a+Math.PI
  for(const [u,y,k] of [[-1.7,.95,.42],[-1.35,.62,.3],[-1.95,.55,.26],[.5,.9,.36],[.85,.6,.24],[1.6,1,.3]]){
    const x=side.x+Math.sin(yaw)*u+Math.sin(out)*.74,z=side.z+Math.cos(yaw)*u+Math.cos(out)*.74
    if(note('w','fungus',x,z,k,y+k*.4))shelves.add(x,y,z,k,k,k,.12*(r()-.5),out,.1*(r()-.5),r()<.5?'#ffffff':'#e8d2b8')
  }
  for(const {x,y,z,k,a} of drips){
    const at=(r()-.5)*k,px=x+.03*Math.sin(a)+at*Math.cos(a),pz=z+.03*Math.cos(a)-at*Math.sin(a),long=k*(.28+.3*r())
    sap.add(px,y-.2*k,pz,.03+.02*r(),long,.028,.2,a,0,'#ffffff');sap.add(px,y-.2*k-long*.86,pz,.05+.02*r(),.075,.05,0,a,0,'#ffffff')
  }
  shelves.build(scene);sap.build(scene)
  // Chips from the axe lie thickest around the foot of the pile.
  const chips=new Field(splinter,chipMat)
  for(let i=0;i<260;i++){
    const deg=360*r(),d=r()<.6?7.9+2.6*r()**2:pick(r,[2.6+1.2*r(),5.4+1.3*r()]),p=polar('w',deg,d),k=.07+.2*r()**1.5
    if(clear(p.x,p.z)>k)chips.add(p.x,p.y+.03,p.z,k,k,k*(.6+.8*r()),.35*(r()-.5),r()*6.3,.35*(r()-.5),pick(r,['#c9995f','#dcb47c','#a87443','#7d5735']))
  }
  chips.build(scene)
  const branch=scan('branch'),b=polar('w',8,9.2),o=solo(scene,branch.geometry,branch.material,b.x,.02,b.z)
  o.scale.setScalar(.2);o.rotation.y=1.35
  note('w','branch',b.x,b.z,.8,1.6)
}
