// A vegetable bed: rows of lettuce and seedlings, a tipped clay pot, a trowel and a row marker.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, frond, lump, paper, plant, solo, stream, tint } from '../kit.ts'
import { fade, plank } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

export const salad=clearView(plant('salad',.75,`
  float near=1.-smoothstep(.02,.08,fwidth(t)*6.),rib=abs(fract(t*6.-side*1.7)-.5);
  c*=(.62+.55*t)*(.8+.45*speckle(vUv*vec2(9.,13.)));
  c=mix(c,vec3(.62,.68,.34),(1.-.6*t)*max(smoothstep(.13,.03,side),.45*near*smoothstep(.12,.02,rib)*(1.-side)));`,{vertexColors:true,roughness:.42}))
// A butterhead lettuce: ruffled outer leaves flop open and the inner ones fold over the heart.
export const lettuce=(()=>{
  const parts:T.BufferGeometry[]=[],heart=new T.Color('#d3dc8c'),tip=new T.Color('#5d9a2f'),n=17
  for(let i=0;i<n;i++){
    const k=i/(n-1),long=1.02-.42*k,g=frond(7,6,long,.95-.55*k,1.75-2.5*k,t=>long*(.1+.5*Math.sin(Math.PI*Math.min(1,.06+t*.84))**.8),
      (u,t)=>u*u*(.17+.12*k)*long+.085*Math.sin(u*8+i*2+t*7)*t*Math.abs(u)**1.5+.03*Math.sin(t*19+i)*t).translate(0,.02+.1*k,.05*(1-k)).rotateY(i*2.4)
    const uv=g.getAttribute('uv')
    parts.push(dyed(g,j=>tint.copy(heart).lerp(tip,fade(.05,.8,uv.getY(j)+.2*Math.abs(uv.getX(j)-.5))*(1-.6*k))))
  }
  return mergeGeometries(parts)
})()
// A radish a couple of weeks old, with its red shoulder just out of the soil.
export const radish=(()=>{
  const parts:T.BufferGeometry[]=[]
  const blush=tint.clone(),root=lump(2,3,.12).scale(.2,.2,.2).translate(0,.02,0);root.setAttribute('uv',new T.BufferAttribute(new Float32Array(root.getAttribute('position').count*2).fill(.9),2))
  parts.push(dyed(root,()=>blush.set('#c05a72')))
  for(let i=0;i<6;i++){
    const seed=i<2,long=seed?.55:.95+.08*i,g=frond(6,4,long,.2+.1*(i%3),seed?1.5:1.25,t=>t<.4?.022:seed?.17*Math.sin(Math.PI*Math.min(1,(t-.36)/.68))**.6:.2*Math.sin(Math.PI*((t-.4)/.6)**.8)*(1+.22*Math.sin(t*34)),(u,t)=>t<.4?0:u*u*.06+.02*Math.sin(t*20+u*3)).rotateY(seed?i*Math.PI:i*1.7+.8),uv=g.getAttribute('uv')
    parts.push(dyed(g,j=>uv.getY(j)<.36?blush.set('#c98a86'):blush.set(seed?'#7fae45':'#5f9636')))
  }
  return mergeGeometries(parts)
})()
// A row marker, printed on the front and weathered all over.
export function marker(){
  const r=stream(62)
  const print=paper(256,384,g=>{
    g.fillStyle='#33481f';g.font='700 62px Georgia, serif';g.textAlign='center';g.fillText('Lettuce',128,84)
    for(let i=0;i<34;i++){const a=i*2.4,d=68*Math.sqrt(1-i/34);g.fillStyle=i%3?'#6a9440':'#8fb55c';g.globalAlpha=.9;g.beginPath();g.ellipse(128+d*Math.cos(a),200+.86*d*Math.sin(a),30,22,a,0,7);g.fill();g.strokeStyle='#3d5a24';g.lineWidth=1.5;g.stroke()}
    g.globalCompositeOperation='destination-out';g.fillStyle='#000'
    for(let i=0;i<420;i++){g.globalAlpha=.25+.5*r();g.beginPath();g.ellipse(r()*256,r()*384,1+2*r(),4+22*r()**2,0,0,7);g.fill()}
  })
  const stake=new T.Shape();stake.moveTo(-.5,2.55);stake.quadraticCurveTo(0,2.75,.5,2.55);stake.lineTo(.5,.5);stake.lineTo(0,-.4);stake.lineTo(-.5,.5)
  const sign=new T.Group()
  const grain=clearView(plank.clone());grain.color.setRGB(1.75,1.6,1.35)
  const board=new T.ExtrudeGeometry(stake,{depth:.09,bevelSize:.03,bevelThickness:.03,bevelSegments:2}),uv=board.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.42+.31,uv.getY(i)*.33)
  solo(sign,board,grain)
  const ink=solo(sign,new T.PlaneGeometry(1,1.5),clearView(new T.MeshStandardMaterial({map:print,transparent:true,roughness:.8,depthWrite:false})),0,1.75,.126);ink.castShadow=false
  return sign
}
export function garden(scene:T.Object3D){
  const r=stream(61),heads=new Field(lettuce,salad),young=new Field(radish,salad)
  // Crops follow the ledges, the way a hillside is planted.
  const row=(d:number,gap:number,from:number,to:number,add:(x:number,y:number,z:number,a:number)=>void,size:number)=>{
    for(let deg=from;deg<to;deg+=gap/d*57.3){
      const p=polar('g',deg+3*(r()-.5),d+.08*(r()-.5))
      if(note('g','crop',p.x,p.z,size*.6,p.y+size))add(p.x,p.y,p.z,p.a)
    }
  }
  const plantHead=(size:number)=>(x:number,y:number,z:number)=>{const k=size*(.8+.4*r());heads.add(x,y-.02,z,k,k,k,.16*(r()-.5),r()*6.3,.16*(r()-.5),r()<.5?'#ffffff':'#e2edc4')}
  const plantYoung=(size:number)=>(x:number,y:number,z:number)=>{const k=size*(.7+.55*r());young.add(x,y-.15*k,z,k,k,k,.2*(r()-.5),r()*6.3,.2*(r()-.5),r()<.6?'#ffffff':'#e9e4b8')}
  row(6.05,1.12,20,340,plantHead(.6),.6);row(3.3,1.02,60,300,plantHead(.55),.55)
  row(7.4,.72,20,340,plantYoung(.5),.42);row(4.72,.62,60,300,plantYoung(.44),.4);row(8.75,1.35,115,250,plantHead(.62),.6)
  heads.build(scene);young.build(scene)

  const pot=scan('pot',{color:'#ffcfa6'}),at=polar('g',262,9.5)
  const m=solo(scene,pot.geometry,pot.material,at.x,.78,at.z);m.scale.setScalar(.6);m.rotation.set(1.34,.75,0,'YXZ')
  note('g','pot',at.x+.9,at.z+1,2,3.4)

  const tool=scan('trowel',{metalness:.35,roughness:.5}),dig=polar('g',152,6.7)
  const t=solo(scene,tool.geometry,tool.material,dig.x,dig.y+1.9,dig.z);t.scale.setScalar(.85);t.rotation.set(-1.15,2.5,0,'YXZ')
  note('g','trowel',dig.x,dig.z,.6,dig.y+5)

  const s=polar('g',206,6.75),sign=marker();sign.position.set(s.x,s.y-.1,s.z);sign.rotation.set(-.16,.25,.06);scene.add(sign)
  note('g','label',s.x,s.z,.5,s.y+2.5)
}
