// A soda cap somebody dropped, rocking on a pebble. The flat top is what Rapier's ants stand on, so nothing on it is raised.
import * as T from 'three'
import { renderer } from '../arena.ts'
import { smudges } from '../contact.ts'
import { lump, paper, solo, stony } from '../kit.ts'
import { bumpy, cleared, speckle } from '../terrain.ts'
import { pivot, surface } from '../../sim/minigames/rock.ts'
import type { Arena } from '../../sim/mini.ts'

const wide=7.2,flat=18,teeth=21,red='#a5180f',cream='#e9d6a6'
// What the factory printed, before it was stamped into shape.
const ink=(g:CanvasRenderingContext2D)=>{
  g.setTransform(1024/wide,0,0,1024/wide,1024,1024)
  const disc=(r:number,tone:string)=>{g.fillStyle=tone;g.beginPath();g.arc(0,0,r,0,7);g.fill()}
  const star=(x:number,y:number,r:number)=>{
    g.beginPath()
    for(let i=0;i<10;i++){const a=i*Math.PI/5,k=i%2?r*.42:r;g.lineTo(x+k*Math.sin(a),y-k*Math.cos(a))}
    g.fill()
  }
  // Every colony stands out on cream, and red begins where the edge is close.
  disc(9,red);disc(6.05,cream);disc(3.02,red);disc(2.86,cream)
  g.fillStyle=red;star(0,.08,2.2)
  g.textAlign='center';g.textBaseline='middle';g.font='600 1.95px "Barlow Semi Condensed",sans-serif'
  // One word reads along the top and the other along the bottom.
  const arc=(word:string,r:number,step:number,under:boolean)=>[...word].forEach((c,i)=>{
    const a=(i-(word.length-1)/2)*step
    g.save();g.rotate(under?-a:a);g.translate(0,under?r:-r);g.fillText(c,0,.08);g.restore()
  })
  arc('ANT HILL',4.55,.25,false);arc('ROOT BEER',4.7,.29,true)
  star(-4.6,.1,.48);star(4.6,.1,.48)
}
const print=paper(2048,2048,ink)

// From the middle outward, over the shoulder and down the pleats to the cut edge.
function stamped(){
  const profile=[[0,0],[2.4,0],[4.6,0],[6,0],[6.72,0],[6.84,-.015],[6.93,-.055],[6.985,-.12],[7,-.21],[7.01,-.34],[7.03,-.5],[7.06,-.68],[7.1,-.86],[7.15,-1.04],[7.2,-1.2],[7.23,-1.32],[7.19,-1.36],[7.1,-1.33]]
  const round=teeth*14,position:number[]=[],pleat:number[]=[],uv:number[]=[],index:number[]=[]
  let along=0
  profile.forEach(([r,y],j)=>{
    if(j)along+=Math.hypot(r-profile[j-1][0],y-profile[j-1][1])
    for(let i=0;i<=round;i++){
      const a=i/round*Math.PI*2,fold=Math.abs(Math.cos(a*teeth/2))**5,deep=Math.max(0,Math.min(1,(-y-.3)/.95))
      // Sharp folds stand out between shallow hollows, and no two teeth were cut quite alike.
      const k=r+deep*(.27*fold-.09*(1-fold))+.02*deep*Math.sin(a*5+1),low=y+deep*.05*Math.sin(a*8+Math.sin(a*3))
      position.push(k*Math.sin(a),low,k*Math.cos(a));pleat.push(fold*deep)
      // Rolled out flat, the skirt is a ring around the top.
      uv.push(.5+along*Math.sin(a)/flat,.5+along*Math.cos(a)/flat)
      if(j&&i){const n=j*(round+1)+i,o=n-round-1;index.push(o-1,n-1,o,n-1,n,o)}
    }
  })
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));g.setAttribute('pleat',new T.Float32BufferAttribute(pleat,1));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  // Both ends of the seam are the same point, so they share a normal.
  const n=g.getAttribute('normal'),v=new T.Vector3(),w=new T.Vector3()
  for(let j=0;j<profile.length;j++){
    const a=j*(round+1),b=a+round
    v.fromBufferAttribute(n,a).add(w.fromBufferAttribute(n,b)).normalize();n.setXYZ(a,v.x,v.y,v.z);n.setXYZ(b,v.x,v.y,v.z)
  }
  return g
}
// All the wear is painted once, with the cap rolled out flat: its color and how far chips and rust stand up,
// then how rough it is, how much bare metal shows and where it's dented.
const sheets=[0,1].map(()=>{
  const t=new T.WebGLRenderTarget(2048,2048,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
  t.texture.anisotropy=8
  return t
})
function wear(shape:T.BufferGeometry){
  const paint=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{print:{value:print},sheet:{value:0}},
    vertexShader:'attribute float pleat;varying vec3 vTin;varying float vPleat;void main(){vTin=position;vPleat=pleat;gl_Position=vec4(uv*2.-1.,0.,1.);}',
    fragmentShader:`varying vec3 vTin;varying float vPleat;uniform sampler2D print;uniform int sheet;${speckle}
      float drift(vec2 p){return .5*speckle(p)+.27*speckle(p*2.1+7.)+.15*speckle(p*4.3+3.)+.08*speckle(p*9.1);}
      // Long thin lines, some of them broken off halfway.
      float scratch(vec2 p,float turn,float many){
        float c=cos(turn),s=sin(turn);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c);p.y+=.05*sin(p.x*.8+turn*9.);
        float line=speckle(vec2(p.x*.21+turn*7.,p.y*many));
        return smoothstep(.88,.99,line)*smoothstep(.45,.62,speckle(vec2(p.x*.6,p.y*1.7+turn*3.)));}
      void main(){
        vec2 p=vTin.xz;float out_=length(p),down=smoothstep(-.1,-.4,vTin.y),low=smoothstep(-.5,-1.34,vTin.y);
        // The skirt is unrolled. Its seam is at the back, which never faces the camera.
        vec2 q=vTin.y<-.12?vec2(atan(p.x,p.y)*7.,vTin.y*1.6+40.):p;
        vec3 paint=texture2D(print,p/${(2*wide).toFixed(1)}*vec2(1.,-1.)+.5).rgb;paint=mix(paint,vec3(.38,.012,.006),down);
        float blot=drift(q*1.3),fine=drift(q*5.),grain=drift(q*17.);
        // Paint goes first where the metal was bent: around the shoulder, along the folds and at the cut edge.
        float bend=max(smoothstep(.16,.0,abs(out_-6.95))*(1.-down*.6),max(smoothstep(.45,.95,vPleat),low*.75));
        float lines=max(max(scratch(p,.6,17.),scratch(p,2.1,23.)),max(scratch(p,1.25,12.),.8*scratch(p,2.9,31.)))*(1.-down);
        float chip=smoothstep(.71,.755,blot*.62+fine*.45+.05*grain);
        float bare=clamp(max(smoothstep(.52,.62,bend*.72+.55*(fine-.35)),max(lines,chip)),0.,1.);
        // Bare steel rusts, most of all in the pleats where the wet stays.
        float rust=smoothstep(.56,.72,.62*drift(q*2.2+31.)+.33*fine+.2*low+.16*bare*(1.-smoothstep(6.6,7.,out_)*(1.-down))+.05*grain);
        rust*=max(max(bare,low*.9),smoothstep(.68,.8,drift(q*.8+50.)+.12*fine));
        vec3 steel=vec3(.50,.47,.43)*(.8+.3*fine),oxide=mix(vec3(.17,.052,.014),vec3(.36,.13,.03),fine)*(.55+.9*grain);
        // Sun and feet have dulled what's left of the paint. Soil has settled into the scratches and against the folds.
        paint*=(.74+.42*blot)*(.9+.2*grain);paint=mix(paint,vec3(dot(paint,vec3(.35)))+paint*.25,.16+.2*smoothstep(.45,.7,drift(q*.7+9.)));
        vec3 c=mix(paint,steel,bare);c=mix(c,oxide,rust);
        float dust=.55*smoothstep(.5,.72,drift(q*1.1+70.)+.12*(grain-.5))*(1.-.5*down)+.35*low*(1.-vPleat);
        c=mix(c,vec3(.155,.095,.048)*(.7+.6*grain),dust*.62);
        c*=1.-.42*low*(1.-vPleat);
        float raised=(1.-smoothstep(6.6,6.8,out_)*(1.-down))*(.010*rust*(grain+fine)-.006*chip+.003*dust*grain),dent=.05*drift(p*.55+20.)*(1.-smoothstep(6.4,6.8,out_));
        // An opener once bent it, and left a crease.
        vec2 k=p-vec2(4.6,-3.1);float crease=length(k*vec2(.72,1.))-1.9;dent-=.05*smoothstep(.5,0.,abs(crease))*smoothstep(-.4,1.1,k.x);
        gl_FragColor=sheet==0?vec4(c,raised):vec4(mix(mix(.42,.34,bare),.93,max(rust,dust*.9))+.12*(grain-.5),bare*(1.-rust)*(1.-dust*.7),dent,1.);}`
  })
  const scene=new T.Scene(),cap=new T.Mesh(shape,paint);cap.frustumCulled=false;scene.add(cap)
  sheets.forEach((t,i)=>{paint.uniforms.sheet.value=i;renderer.setRenderTarget(t);renderer.render(scene,new T.Camera())})
  renderer.setRenderTarget(null);paint.dispose()
}
function tin(){
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,metalness:1,map:sheets[0].texture,roughnessMap:sheets[1].texture})
  m.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+bumpy)
    .replace('#include <map_fragment>',`
      vec4 face=texture2D(map,vMapUv),worn=texture2D(roughnessMap,vMapUv);diffuseColor.rgb=face.rgb;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=worn.r;')
    .replace('#include <metalnessmap_fragment>','float metalnessFactor=worn.g;')
    .replace('#include <normal_fragment_maps>',`
      // Raised edges as fine as a pixel would sparkle, so they flatten from afar.
      normal=bumpy(-vViewPosition,normal,worn.b+face.a*(1.-smoothstep(.0002,.0011,length(fwidth(vMapUv)))),1.);`)
  }
  return m
}
const pebble=stony('river',1.6,1,.62,1.3,.03,{color:'#6d6456',roughness:.72},`
  // Veins of quartz, and soil splashed up from below.
  float vein=smoothstep(.05,.0,abs(speckle3(vSpot*.9+4.)-.5));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.33,.28),.4*vein);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.058,.028)*(.6+spot),smoothstep(.9,-1.1,vSpot.y+1.2*speckle3(vSpot*2.)));`)

export function sumoView(scene:T.Scene) {
  const shape=stamped(),cap=solo(scene,shape,tin())
  wear(shape)
  // The lettering is drawn again once its font is here.
  void document.fonts.load('600 20px "Barlow Semi Condensed"').then(()=>{
    ink((print.image as HTMLCanvasElement).getContext('2d')!);print.needsUpdate=true;wear(shape)
  })
  // Half of it is under the soil.
  solo(scene,lump(5,12,.2).scale(1.9,1.85,1.75),pebble,0,-pivot-1.83,0)
  const foot=smudges(scene,1,-3.95)
  foot.add(0,0,3.2,.9);foot.flush()
  const up=new T.Vector3(0,1,0),normal=new T.Vector3(),turn=new T.Quaternion()
  return (s:Arena,camera:T.Camera)=>{
    cap.scale.set(s.radius/7,1,s.radius/7)
    const r=s.rock!
    cap.position.y=surface(r,0,0)
    // It tips as the rock says, and its lettering faces whoever is looking.
    cap.quaternion.setFromUnitVectors(up,normal.set(r.x,1,r.z).normalize())
      .multiply(turn.setFromAxisAngle(up,Math.atan2(camera.position.x,camera.position.z)))
    cleared.value.set(s.radius,.95)
  }
}

export default {create:sumoView,verb:'Dash',move:'Run',
  title:(s:Arena)=>s.round?.rest&&!s.round.winner?'All fell together, go again':undefined,
  elevation:.55,distance:20,at:.12,levels:[0]}
