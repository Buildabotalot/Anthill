// A ring of colored dust around every spot, trodden into the ground, that says whose it is.
import * as T from 'three'
import { ids, spots } from '../sim/board.ts'
import { ground, scale } from '../sim/walk.ts'
import { heaped, pieces } from './detail.ts'

const around=96,rows=4,middle=.86,half=.066
const dust=new T.MeshStandardMaterial({vertexColors:true,roughness:.95,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,envMapIntensity:.6})
dust.onBeforeCompile=s=>{
  s.uniforms.pieces=pieces
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 across;attribute float style;varying float vAcross,vStyle;varying vec2 vLie;')
    .replace('#include <begin_vertex>','#include <begin_vertex>\nvAcross=across.x;vLie=across.yz;vStyle=style;')
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying float vAcross,vStyle;varying vec2 vLie;${heaped}
      // The same patterns as the rings from above (lines.ts), poured in dust. Says how much is missing here, from 0 to 1.
      float along(float turn,float n,float part){return smoothstep(-.03,.03,(abs(fract(turn*n)-.5)-part)*9./n);}
      float missing(float turn){
        if(vStyle>4.5)return along(turn,3.,.4);
        if(vStyle>3.5)return min(along(turn,8.,.25),along(turn+.0625,8.,.05));
        if(vStyle>2.5)return 1.-smoothstep(.12,.3,abs(vAcross));
        if(vStyle>1.5)return along(turn,20.,.2);
        return vStyle>.5?along(turn,9.,.28):0.;
      }`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      // Thick in the middle, thin and ragged at the edges, and scuffed where feet have crossed it.
      vec2 at=vLie,dx=dFdx(at),dy=dFdy(at);vec4 g=heaped(at,0.,dx,dy);
      float close=1.-smoothstep(.3,.7,length(abs(dx)+abs(dy)));
      float thick=1.-abs(vAcross)+.55*(swept(vLie/22.).z-.5)+.4*(swept(vLie/8.).z-.5)-1.6*missing(vLie.x/480.);
      float grain=step(g.w,thick*1.5-.1)*step(.1,g.z),powder=.9*smoothstep(.3,.75,thick);
      diffuseColor.a=mix(smoothstep(.1,.45,thick),max(grain,powder),close);
      diffuseColor.rgb*=.8*mix(1.,mix(.72,(.7+.5*g.z)*(.8+.4*fract(g.w*13.)),grain),close);`)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+(viewMatrix*vec4(g.y,0.,g.x,0.)).xyz*.6*grain*close);')
    // Enough of its own color to read in the shade.
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*.16;')
}
export function rims(scene:T.Object3D){
  const each=(around+1)*(rows+1),place=new Float32Array(ids.length*each*3),across=new Float32Array(ids.length*each*3),index:number[]=[]
  ids.forEach((id,k)=>{
    for(let i=0;i<=around;i++)for(let j=0,up=0,far=0;j<=rows;j++){
      const n=k*each+i*(rows+1)+j,a=i/around*2*Math.PI,v=j/rows*2-1,r=middle+v*half,x=spots[id].x+r*Math.sin(a),z=spots[id].z+r*Math.cos(a)
      const y=ground(x*scale,z*scale)/scale+.014
      // Grains are laid out along the slope, 480 of them around, so they don't stretch and there's no seam.
      if(j)far+=Math.hypot(2*half/rows,y-up)
      up=y;place.set([x,y,z],n*3);across.set([v,i/around*480,(far-half)/.01126+k*32],n*3)
      if(i<around&&j<rows)index.push(n,n+1,n+rows+1,n+1,n+rows+2,n+rows+1)
    }
  })
  const g=new T.BufferGeometry(),paint=new T.BufferAttribute(new Float32Array(place.length),3),kind=new T.BufferAttribute(new Float32Array(ids.length*each),1),tint=new T.Color(),was:Record<string,string>={}
  g.setAttribute('position',new T.BufferAttribute(place,3));g.setAttribute('across',new T.BufferAttribute(across,3));g.setAttribute('color',paint);g.setAttribute('style',kind)
  g.setIndex(index);g.computeVertexNormals()
  const mesh=new T.Mesh(g,dust);mesh.receiveShadow=true;scene.add(mesh)
  // Paints one ring, only when its spot changes hands. Without a color the rings are put away, as they are from above.
  return (id:string,color:string,style:number)=>{
    mesh.visible=!!color
    if(!color||was[id]===color)return
    was[id]=color;tint.set(color)
    const from=ids.indexOf(id)*each
    for(let n=from;n<from+each;n++){paint.setXYZ(n,tint.r,tint.g,tint.b);kind.setX(n,style)}
    paint.needsUpdate=kind.needsUpdate=true
  }
}
