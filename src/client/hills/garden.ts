// A vegetable bed: rows of lettuce and seedlings, a tipped clay pot, a trowel and a row marker.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clearView, dyed, Field, paper, plant, sheet, solo, stony, stream, tint } from '../kit.ts'
import { fade } from '../terrain.ts'
import { note, polar } from './place.ts'
import { scan } from './scans.ts'

export const salad=clearView(plant('salad',.7,'c*=.8+.35*t;',{vertexColors:true,roughness:.5}))
export const lettuce=(()=>{
  const parts:T.BufferGeometry[]=[],heart=new T.Color('#c3cf7a'),tip=new T.Color('#4f8a2a')
  for(let i=0;i<15;i++){
    const k=i/14,open=1.15-.95*k,long=1-.45*k,g=sheet(5,4,(u,t)=>{
      const w=(.12+.46*Math.sin(Math.PI*Math.min(1,.1+t*.82)))*long,frill=.09*Math.sin(u*6+i*2+t*5)*t*Math.abs(u)
      const a=open*(1-.35*t),y=t*long
      return [u*w,y*Math.cos(a)+u*u*.16*long+frill,y*Math.sin(a)*1.05+.03+frill]
    }).rotateY(i*2.4)
    const uv=g.getAttribute('uv')
    parts.push(dyed(g,j=>tint.copy(heart).lerp(tip,fade(.1,.75,uv.getY(j))*(1-.45*k))))
  }
  return mergeGeometries(parts)
})()
export function garden(scene:T.Object3D){
  const r=stream(61),heads=new Field(lettuce,salad),young=['sprig','seedling'].map(n=>{const s=scan(n,{alphaTest:.45,side:T.DoubleSide,color:'#cfe8b0'});return new Field(s.geometry,s.material)})
  // Crops follow the ledges, the way a hillside is planted.
  const row=(d:number,gap:number,from:number,to:number,add:(x:number,y:number,z:number,a:number)=>void,size:number)=>{
    for(let deg=from;deg<to;deg+=gap/d*57.3){
      const p=polar('g',deg+3*(r()-.5),d+.08*(r()-.5))
      if(note('g','crop',p.x,p.z,size*.6,p.y+size))add(p.x,p.y,p.z,p.a)
    }
  }
  const plantHead=(size:number)=>(x:number,y:number,z:number)=>{const k=size*(.8+.4*r());heads.add(x,y-.02,z,k,k,k,.12*(r()-.5),r()*6.3,.12*(r()-.5),r()<.5?'#ffffff':'#e6f0d0')}
  const plantYoung=(size:number)=>(x:number,y:number,z:number)=>{const k=size*(.75+.5*r());young[r()<.5?0:1].add(x,y-.04,z,k,k*1.5,k,0,r()*6.3,0,'#ffffff')}
  row(6.05,1.12,20,340,plantHead(.62),.6);row(3.3,1.02,60,300,plantHead(.55),.55)
  row(7.45,.8,20,340,plantYoung(.2),.35);row(4.75,.75,60,300,plantYoung(.18),.32);row(8.7,1.3,115,250,plantHead(.6),.6)
  heads.build(scene);young.forEach(f=>f.build(scene))

  const pot=scan('pot'),at=polar('g',262,9.5)
  const m=solo(scene,pot.geometry,pot.material,at.x,.78,at.z);m.scale.setScalar(.6);m.rotation.set(1.34,.75,0,'YXZ')
  note('g','pot',at.x+.9,at.z+1,2,3.4)

  const tool=scan('trowel',{metalness:.35,roughness:.5}),dig=polar('g',152,6.7)
  const t=solo(scene,tool.geometry,tool.material,dig.x,dig.y+1.9,dig.z);t.scale.setScalar(.85);t.rotation.set(-1.15,2.5,0,'YXZ')
  note('g','trowel',dig.x,dig.z,.6,dig.y+5)

  const face=paper(256,512,g=>{
    g.fillStyle='#e9e2cd';g.fillRect(0,0,256,512)
    g.fillStyle='#38502a';g.font='700 62px Georgia, serif';g.textAlign='center';g.fillText('Lettuce',128,96)
    g.fillStyle='#6f9c3f';for(let i=0;i<11;i++){const a=i*2.4;g.beginPath();g.ellipse(128+34*Math.cos(a),190+26*Math.sin(a),44,30,a,0,7);g.globalAlpha=.55;g.fill()}
    g.globalAlpha=.25;g.fillStyle='#5b412a';for(let i=0;i<160;i++){g.beginPath();g.arc(r()*256,512-300*r()**2,1+4*r(),0,7);g.fill()}
  })
  const stake=new T.Shape();stake.moveTo(-.5,2.6);stake.lineTo(.5,2.6);stake.lineTo(.5,.5);stake.lineTo(0,-.4);stake.lineTo(-.5,.5)
  const board=new T.ExtrudeGeometry(stake,{depth:.09,bevelSize:.02,bevelThickness:.02,bevelSegments:1}),uv=board.getAttribute('uv'),q=board.getAttribute('position')
  const front=board.getAttribute('normal')
  // Only the front is printed.
  for(let i=0;i<uv.count;i++)uv.setXY(i,front.getZ(i)>.5?q.getX(i)+.5:.02,(q.getY(i)+.4)/3)
  const wood=clearView(stony('stake',5,.3,.85,1.1,.002,{map:face,roughness:.7})),s=polar('g',206,6.75)
  solo(scene,board,wood,s.x,s.y-.1,s.z).rotation.set(-.16,.25,.06)
  note('g','label',s.x,s.z,.5,s.y+2.5)
}
