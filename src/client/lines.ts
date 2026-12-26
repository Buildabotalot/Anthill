// Every species draws its ring its own way, so you can tell whose it is without seeing the color.
// All of them get a thin dark edge, which keeps a blue ring clear of the water and a red one off the picnic cloth.
import type { Species } from '../sim/species.ts'
import { speciesOf } from './art.ts'
import { renderer } from './arena.ts'

const styles:Record<Species,number>={fire:0,blue:1,honeypot:2,bullet:3,weaver:4,silver:5}
export const styleOf=(owner:string)=>styles[speciesOf(owner) as Species]??0
// Lines are measured in screen points, so they're as wide on a sharp screen as on a plain one.
export const point={get value(){return renderer.getPixelRatio()}}
// off is how far a pixel is from the middle of the line, turn how far round it is, from 0 to 1, round how long the ring is
// and pt one screen point, all in the same units. Gives the ink and the dark edge around it, from 0 to 1.
export const lines=`
  uniform float point;
  float gap(float at,float n,float round){return (fract(at*n)-.5)*round/n;}
  float dash(float along,float off,float part){return length(vec2(max(abs(along)-part,0.),off));}
  vec2 inked(float style,float off,float turn,float round,float pt){
    float thin=1.15*pt,d=abs(off)-1.3*pt;
    if(style>4.5){ // Silver: three long arcs.
      d=dash(gap(turn,3.,round),off,round*.128)-thin;
    }else if(style>3.5){ // Weaver: dash, dot, dash, dot, like a row of stitches.
      d=min(dash(gap(turn,8.,round),off,round*.03)-thin,length(vec2(gap(turn+.0625,8.,round),off))-max(1.5*pt,round*.0018));
    }else if(style>2.5){ // Bullet: two lines.
      d=abs(abs(off)-max(1.9*pt,round*.0045))-.8*pt;
    }else if(style>1.5){ // Honeypot: drops.
      d=length(vec2(gap(turn,20.,round),off))-max(1.75*pt,round*.0022);
    }else if(style>.5){ // Steel blue: dashes.
      d=dash(gap(turn,9.,round),off,round*.03)-thin;
    }
    return vec2(1.-smoothstep(-.5,.5,d/pt*point),1.-smoothstep(.2,2.4,d/pt));
  }`
