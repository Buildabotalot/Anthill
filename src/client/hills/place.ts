// Where things may stand.
import * as T from 'three'
import { hills, links, spots } from '../../sim/board.ts'
import { props } from '../../sim/walk.ts'
import { depth, floor, trail, width } from '../terrain.ts'

// Links between two spots on the same foot ledge are drawn around the hill, not straight through it.
const angle=(p:{x:number;z:number},h:{x:number;z:number})=>Math.atan2(p.x-h.x,p.z-h.z),wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const rings=links.map(([i,j])=>[spots[i],spots[j]]).filter(([a,b])=>a.hill===b.hill&&a.level==='foot'&&b.level==='foot')
  .map(([a,b])=>{const h=hills[a.hill],from=angle(a,h);return {h,r:Math.hypot(a.x-h.x,a.z-h.z),from,turn:wrap(angle(b,h)-from)}})
// How far a point is from the nearest path or spot.
export function clear(x:number,z:number){
  let d=trail(x,z)
  for(const {h,r,from,turn} of rings)if(wrap(angle({x,z},h)-from)*Math.sign(turn)>=0&&Math.abs(wrap(angle({x,z},h)-from))<=Math.abs(turn))d=Math.min(d,Math.abs(Math.hypot(x-h.x,z-h.z)-r)-.31)
  return d
}
// The map looks down from here. roof() is how tall something can be before it hides a path or a spot.
// Big things on a hill also have to clear the spots when the map zooms in on that hill, which roofs[1] adds.
const eye=new T.Vector3(0,50,25),cell=4
const roofs=[0,1].map(()=>new Float32Array(width*cell*depth*cell).fill(99))
const slot=(x:number,z:number)=>Math.floor((z+depth/2)*cell)*width*cell+Math.floor((x+width/2)*cell)
{
  const guard=(x:number,z:number,from=eye,maps=roofs)=>{
    const y=floor(x,z)
    for(let k=0;k<7;k+=.2){
      const u=k/(from.y-y),i=slot(x+(from.x-x)*u,z+(from.z-z)*u)
      for(const m of maps)if(i>=0&&i<m.length)m[i]=Math.min(m[i],y+k)
    }
  }
  for(const [i,j] of links){
    const a=spots[i],b=spots[j],d=Math.hypot(b.x-a.x,b.z-a.z),half=a.hill===b.hill?.22:.5
    for(let k=0;k<=d;k+=.2)for(let s=-half;s<=half;s+=.2)guard(a.x+(b.x-a.x)*k/d+s*(b.z-a.z)/d,a.z+(b.z-a.z)*k/d-s*(b.x-a.x)/d)
  }
  for(const {h,r,from,turn} of rings)for(let k=0;k<=1;k+=.02)for(let d=-.3;d<=.3;d+=.15)guard(h.x+(r+d)*Math.sin(from+turn*k),h.z+(r+d)*Math.cos(from+turn*k))
  for(const p of Object.values(spots))for(let x=-1.2;x<=1.2;x+=.2)for(let z=-1.2;z<=1.2;z+=.2)if(x*x+z*z<1.45){
    const h=hills[p.hill]
    guard(p.x+x,p.z+z);guard(p.x+x,p.z+z,new T.Vector3(h.x,17,h.z+13),[roofs[1]])
  }
}
export const roof=(x:number,z:number,big=0)=>Math.abs(x)<width/2&&Math.abs(z)<depth/2?roofs[big][slot(x,z)]:99
export const inHill=(x:number,z:number,gap=0)=>covered(x,z)||Object.values(hills).some(h=>Math.hypot(x-h.x,z-h.z)<7.9+gap)
export const inProp=(x:number,z:number,gap=0)=>props.some(p=>Math.hypot(x-p.x,z-p.z)<p.r+gap)
export const outside=(x:number,z:number)=>Math.max(Math.abs(x)/28.5,Math.abs(z)/21.5)
// The picnic cloth and the sandbox reach past their hills, so no grass grows there.
export const covered=(x:number,z:number)=>Math.abs(x-hills.p.x)<8.9&&Math.abs(z-hills.p.z)<8.9||x>hills.s.x-1&&z>hills.s.z-1&&x<28.4&&z<21.4

export const earthTones=['#5b412a','#7a583a','#4a3423','#8f6d4a','#6b4b30'],sandTones=['#cdb58a','#b89c6f','#e2d0aa','#93805f','#d6c3a2']
export const barkTones=['#6b4a30','#83603f','#59402b','#97765a'],deadTones=['#855527','#a07035','#6a4221','#ab803e','#78411d']
export const stoneTones=['#8f8a80','#a89c8a','#76716b','#b5a58c','#8b7d70']

// Angles run in degrees from the side facing the map's camera, counterclockwise: 0 south, 90 east, 180 north.
export function polar(id:string,deg:number,d:number){
  const h=hills[id],a=deg*Math.PI/180,x=h.x+d*Math.sin(a),z=h.z+d*Math.cos(a)
  return {x,z,y:floor(x,z),a}
}
// Anything taller than an ant keeps 1.4 from spots and .8 from paths, and hides neither from the map.
export function fits(x:number,z:number,r:number,top:number){
  const y=floor(x,z)
  if(top-y>.3&&clear(x,z)-r<.5)return false
  for(let j=0;j<8;j++)if(top>roof(x+r*Math.sin(j*.785),z+r*Math.cos(j*.785),1))return false
  return top<=roof(x,z,1)
}
// Every big thing is listed, so docs and checks can say what an ant would bump into.
export const placed:{hill:string;kind:string;x:number;z:number;r:number;h:number}[]=[]
export function note(hill:string,kind:string,x:number,z:number,r:number,top:number){
  const ok=fits(x,z,r,top)
  if(ok)placed.push({hill,kind,x,z,r,h:top})
  return ok
}
