// Swing above an obstructing slope while preserving the lens-to-ant distance.
import { ground, scale } from '../sim/walk.ts'

export function followEye(x:number,y:number,z:number,yaw:number,party:boolean){
  const dx=Math.sin(yaw),dz=Math.cos(yaw),h=y+.22
  const back=party?2.8:2.18,rise=party?.82:.56
  const distance=Math.hypot(back,rise)
  let pitch=Math.atan2(rise,back)
  for(let i=1;i<=32;i++){
    const d=distance*i/32
    // On a vertical wall the last unobstructed direction can be straight up.
    while(pitch<1.56){
      const step=d*Math.cos(pitch)
      const top=ground((x+dx*step)*scale,(z+dz*step)*scale)/scale
      if(h+d*Math.sin(pitch)>top+.12+.2*i/32)break
      pitch=Math.min(1.56,pitch+.018)
    }
  }
  const reach=distance*Math.cos(pitch)
  return {x:x+dx*reach,y:h+distance*Math.sin(pitch),z:z+dz*reach,ahead:(party?.12:1.02)*reach/back}
}
