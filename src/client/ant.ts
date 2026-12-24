import * as T from 'three'
import { ball, Batch, tube, pebble } from './art.ts'

const shell=['#b93318','#266299','#da8b15','#392442']
const amber=['#f26b36','#60b4e8','#ffc244','#784192']
const root=new T.Object3D(),joint=new T.Object3D(),matrix=new T.Matrix4()
const up=new T.Vector3(0,1,0),dir=new T.Vector3()
type Point=[number,number,number]
// Local +z points forward. Each leg is a coxa, femur, tibia and short tarsus.
export function ant(b:Batch,id:string,x:number,y:number,z:number,angle:number,k:number,walk:number,gear='',hero=false,time=0,roll=0){
  const c=shell[+id]??'#67412a', edge=amber[+id]??'#946344', dark='#351716'
  const scout=gear==='runner',soldier=gear==='helmet',w=scout?.8:1
  const close=hero||k>.6
  root.position.set(x,y,z);root.rotation.set(0,angle,roll)
  root.scale.setScalar(hero?k*1.5:k);root.updateMatrix()
  const part=(geo:T.BufferGeometry,tint:string,x:number,y:number,z:number,w:number,h=w,d=w,rx=0,ry=0,rz=0)=>
    b.add(geo,tint,x,y,z,w,h,d,rx,ry,rz,root.matrix)
  function link(a:Point,d:Point,r:number,tint=c){
    dir.set(d[0]-a[0],d[1]-a[1],d[2]-a[2])
    const len=dir.length()
    joint.position.set((a[0]+d[0])/2,(a[1]+d[1])/2,(a[2]+d[2])/2)
    joint.quaternion.setFromUnitVectors(up,dir.normalize())
    joint.scale.set(r,len,r);joint.updateMatrix()
    matrix.multiplyMatrices(root.matrix,joint.matrix)
    b.add(tube,tint,0,0,0,1,1,1,0,0,0,matrix)
  }
  const lift=.022*Math.sin(walk*2),head=soldier?1.34:1
  part(ball,c,0,.46+lift,-.72,.358*w,.314*w,.51,-.19)
  for(let j=0;j<3;j++){
    const r=[.29,.32,.26][j]*w
    part(ball,j<2&&id==='0'?edge:dark,0,.49+lift-j*.026,-.95+j*.21,r,.96*r,.04,-.15)
  }
  part(ball,dark,0,.4+lift,-.245,.135,.11,.215)
  part(ball,c,0,.405+lift,.09,.214*w,.217,.345)
  part(ball,c,0,.46+lift,.585,.307*head,.264*head,.335)
  for(const sign of [-1,1]){
    if(id==='1')part(ball,'#aad2d6',sign*.143,.735+lift,-.74,.051,.029,.069)
    if(id==='2')part(ball,dark,sign*.112,.746+lift,-.69,.15,.026,.03,0,sign*.6)
    part(ball,'#120e0b',sign*.251*head,.534+lift,.69,.072,.09,.121,0,.15*sign)
    const jaw=.12+Math.sin(time*5)*.044
    const tip:Point=[sign*jaw,.327+lift,.96+(head-1)*.5]
    link([sign*.17,.41+lift,.79],tip,.054*head,dark)
    link(tip,[sign*.014,.36+lift,tip[2]+.075],.031*head,dark)
    const sweep=.12*Math.sin(time*3+sign)
    const bend:Point=[sign*(.32+sweep),.89+lift,.93]
    link([sign*.127,.63+lift,.771],bend,.021,c)
    link(bend,[sign*(.59+sweep),.78+.14*Math.cos(time*4+sign),1.25],.014,dark)
    for(let i=-1;i<=1;i++){
      const phase=walk+((i===0)===(sign>0)?Math.PI:0)
      const step=.22*Math.cos(phase)
      const knee:Point=[sign*(scout?.68:.54),.49+.078*Math.sin(phase),i*.48+.06+step*.4]
      const foot:Point=[sign*(scout?.99:.82),.032+.155*Math.max(0,Math.sin(phase)),i*.72+.03+step]
      link([sign*.13,.35+lift,i*.17+.05],knee,.044,c)
      link(knee,foot,.028,dark)
      if(close){
        part(ball,dark,...knee,.054)
        link(foot,[foot[0]+sign*.11,foot[1],foot[2]+i*.09],.018,dark)
      }
    }
    if(close)for(let j=0;j<9;j++){
      const a=.34+j*.24
      const base:Point=[sign*.32*w*Math.sin(a),.61+lift,-.72+.46*Math.cos(a)]
      link(base,[base[0]*1.14,base[1]+.052,base[2]-.02],.0045,edge)
    }
  }
  if(gear==='leaf'){
    part(pebble,'#88b638',0,1.03,.69,.49,.71,.065,-.5,.62,.25)
    link([0,.41,.98],[-.22,1.56,.37],.022,'#cee767')
  }
  if(gear==='bark')for(let j=0;j<3;j++)
    part(pebble,j%2?'#603824':'#925a30',0,.59,-.18+j*.17,.38,.135,.25,-.35)
  if(hero){
    for(let i=0;i<3;i++)link([-.16,.689,.52+i*.045],[.04,.72,.6+i*.045],.011,'#e8ba85')
    part(ball,edge,0,.625,.08,.13,.028,.13)
  }
}
