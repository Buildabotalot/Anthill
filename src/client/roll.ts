import { rollTicks } from '../sim/mini.ts'

// The ant model starts at its feet. Rotate around the thorax instead and
// raise the pivot as the legs sweep past the ground.
export function rollPose(elapsed:number,scale:number){
  if(elapsed<0||elapsed>=rollTicks)return {angle:0,x:0,y:0}
  const t=elapsed/rollTicks
  const angle=2*Math.PI*t*t*(3-2*t)
  const sin=Math.sin(angle),pivot=.46*scale
  return {angle,x:pivot*sin,y:pivot*(1-Math.cos(angle))+.38*scale*sin*sin}
}
