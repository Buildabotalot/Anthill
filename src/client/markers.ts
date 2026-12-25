// Ground cues for the walking player. Eligibility always comes from the rules.
import * as T from 'three'
import { spots } from '../sim/board.ts'
import { ground, scale, type Champion } from '../sim/walk.ts'
import { yardScene } from './yard.ts'

const dots=new T.InstancedMesh(new T.SphereGeometry(1,6,4),
  new T.MeshBasicMaterial({color:'#fff69d',transparent:true,opacity:.8,toneMapped:false}),1200)
dots.frustumCulled=false
dots.count=0
yardScene.add(dots)
const matrix=new T.Matrix4()

// The trail leads to the best spot, or to the nearest one if there's no best.
export function guideTrail(a:Champion,legal:string[],time:number,best=''){
  dots.count=0
  if(!legal.length)return ''
  const x=a.x/scale,z=a.z/scale
  const dist=(i:string)=>Math.hypot(x-spots[i].x,z-spots[i].z)
  const nearest=legal.includes(best)?best:legal.reduce((near,i)=>dist(i)<dist(near)?i:near)
  function mark(px:number,pz:number,size:number){
    const h=ground(px*scale,pz*scale)/scale
    matrix.makeScale(size,size*.65,size).setPosition(px,h+.07,pz)
    dots.setMatrixAt(dots.count++,matrix)
  }
  for(const id of legal){
    const p=spots[id]
    if(dist(id)>16)continue
    for(let j=0;j<24;j++){
      const t=j*Math.PI/12
      mark(p.x+Math.sin(t)*.87,p.z+Math.cos(t)*.87,.047+.013*Math.cos(3*time-j))
    }
  }
  const p=spots[nearest],d=dist(nearest)
  for(let k=.45+(time*.54)%.23;k<Math.min(11,d-.82);k+=.23){
    mark(x+(p.x-x)*k/d,z+(p.z-z)*k/d,.036)
  }
  dots.instanceMatrix.needsUpdate=true
  return nearest
}

// Keep both labels legible by stopping the arrow short of each post.
export function orderArrow(from:string,to:string,camera:T.Camera){
  if(!spots[from]||!spots[to]||from===to)return ''
  function center(id:string){
    const p=spots[id]
    const v=new T.Vector3(p.x,p.y+.13,p.z).project(camera)
    return new T.Vector2((1+v.x)*innerWidth/2,(1-v.y)*innerHeight/2)
  }
  const start=center(from),end=center(to),dir=end.clone().sub(start)
  const pad=innerWidth*.018
  if(dir.length()<pad*2.5)return ''
  dir.normalize()
  start.addScaledVector(dir,pad)
  end.addScaledVector(dir,-pad)
  return `<svg width="100%" height="100%" aria-hidden="true"><defs>
    <marker id="point" markerWidth="4" markerHeight="4" refX="3" refY="2" orient="auto">
    <path d="M0 0 L4 2 L0 4 Z" fill="white"/></marker></defs>
    <line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke="white"
    stroke-width="3" marker-end="url(#point)"/></svg>`
}
