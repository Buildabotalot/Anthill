// A race track somebody chalked on a paving stone. The numbers along it are the score a snail has when its head gets there.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Arena } from '../../sim/mini.ts'
import { color } from '../art.ts'
import { heaped,pieces } from '../detail.ts'
import { paper,sheet,solo,stony,stream } from '../kit.ts'
import { bumpy,cleared,noise,speckle } from '../terrain.ts'

const near=6.3,far=-7.9,half=13.1,deep=4.4,round=.28
// Where a snail's nose is. A hundred takes a perfect poke every time.
const nose=(score:number)=>-6.52+.175*score,finish=nose(100)
const pitch=2.65,W=2560,k=W/2/(half+round),middle=(near+far)/2

// Letters as somebody would draw them, in a box one high. A ~ rounds off the corners.
const glyphs:Record<string,string>={
  S:'~.55,.12 .3,0 .05,.18 .15,.42 .42,.55 .56,.8 .3,1 0,.86',T:'0,0 .62,.02|.31,0 .3,1',A:'0,1 .3,0 .62,1|.12,.64 .5,.62',R:'0,1 .02,0|~0,.02 .5,.02 .55,.3 .4,.5 .04,.52|.25,.52 .58,1',
  F:'.02,1 0,0 .54,.02|0,.48 .44,.47',I:'.04,0 0,1',N:'0,1 .02,0 .55,1 .57,0',H:'0,0 .02,1|.56,0 .55,1|0,.5 .56,.49',
  0:'~.3,0 .02,.2 0,.7 .28,1 .56,.75 .56,.25 .3,0',2:'~.03,.22 .25,0 .52,.14 .5,.42 .2,.76 0,1|0,1 .58,.98',4:'.42,1 .42,0 0,.68 .6,.66',6:'~.48,.03 .12,.3 .02,.72 .28,1 .54,.76 .4,.5 .04,.68',8:'~.3,.48 .06,.26 .3,0 .52,.24 .28,.5 .02,.76 .28,1 .56,.76 .3,.48',
}
const track=paper(W,Math.round(2*k*((near-far)/2+round)),()=>{})
function chalk(tones:string[]){
  const g=(track.image as HTMLCanvasElement).getContext('2d')!,r=stream(7),n=tones.length
  g.setTransform(1,0,0,1,0,0);g.fillStyle='#000';g.fillRect(0,0,g.canvas.width,g.canvas.height)
  g.setTransform(k,0,0,k,W/2,g.canvas.height/2-k*middle);g.lineCap='round';g.lineJoin='round'
  // The hand goes over a line a few times and never quite in the same place.
  const stroke=(points:number[][],tone='#fff',w=.13,again=3,curved=false)=>{
    g.strokeStyle=tone
    for(let i=0;i<again;i++){
      const [a,b]=[(r()-.5)*.07,(r()-.5)*.07],p=points.map(([x,y])=>[x+a+(r()-.5)*.03,y+b+(r()-.5)*.03])
      g.globalAlpha=.5+.3*r();g.lineWidth=w*(.6+.6*r());g.beginPath();g.moveTo(p[0][0],p[0][1])
      if(curved){for(let j=1;j<p.length-1;j++)g.quadraticCurveTo(p[j][0],p[j][1],j===p.length-2?p[j+1][0]:(p[j][0]+p[j+1][0])/2,j===p.length-2?p[j+1][1]:(p[j][1]+p[j+1][1])/2)}
      else for(const [x,y] of p.slice(1))g.lineTo(x,y)
      g.stroke()
    }
    g.globalAlpha=1
  }
  const long=(x:number,y:number,X:number,Y:number,tone?:string,w?:number,again?:number)=>{
    const m=Math.ceil(Math.hypot(X-x,Y-y)/1.5),s=r()*90;stroke(Array.from({length:m+1},(_,i)=>[x+(X-x)*i/m+(y===Y?0:.08*(noise(i*.5,s)-.5)),y+(Y-y)*i/m+(y===Y?.1*(noise(i*.5,s)-.5):0)]),tone,w,again)
  }
  const write=(word:string,x:number,y:number,h:number)=>{
    const step=.82*h;x-=step*word.length/2-.12*h
    for(const c of word){
      for(const part of glyphs[c].split('|'))stroke(part.replace('~','').split(' ').map(q=>{const [u,v]=q.split(',').map(Number);return [x+u*h+(1-v)*.06*h,y+v*h]}),'#fff',.12,3,part[0]==='~')
      x+=(c==='I'?.4:.82)*h
    }
  }
  // Filled in with the flat side of the stick.
  const scribble=(x:number,y:number,w:number,h:number,tone:string,dense:number)=>{
    const m=Math.ceil(w/dense);stroke(Array.from({length:m*2},(_,i)=>[x+w*(i>>1)/m+(i%2)*dense*.5+(r()-.5)*.05,(i>>1)%2===i%2?y+(r()-.5)*.08:y+h+(r()-.5)*.08]),tone,dense*1.05,2)
  }
  const top=-n/2*pitch,bottom=n/2*pitch
  // A box in each colony's color. It's left empty, or an ant would vanish against its own color.
  tones.forEach((tone,i)=>{
    const y=top+i*pitch+.3,Y=y+pitch-.6
    long(-12.5,y,-7,y,tone,.2,4);long(-12.5,Y,-7,Y,tone,.2,4);long(-12.5,y,-12.5,Y,tone,.2,4);long(-7,y,-7,Y,tone,.2,4)
  })
  for(let i=0;i<=n;i++)long(-12.7,top+i*pitch,12.75,top+i*pitch)
  long(nose(0),top-.25,nose(0),bottom+.25,'#fff',.2,4)
  write('START',nose(0)-1.25,top-1.5,.92)
  for(const score of [20,40,60,80]){
    for(let i=0;i<n;i++)for(let j=0;j<4;j++)long(nose(score),top+(i+(j+.28)/4)*pitch,nose(score),top+(i+(j+.72)/4)*pitch,'#fff',.08,2)
    write(String(score),nose(score),top-1.3,.72)
  }
  long(finish,top-.25,finish,bottom+.25,'#fff',.2,4)
  const rows=n*3,cell=pitch/3
  for(let j=0;j<rows;j++)for(let i=0;i<2;i++)if((i+j)%2===0){
    g.globalAlpha=.75;g.fillStyle='#fff';g.fillRect(finish+.08+i*cell,top+j*cell+.04,cell-.05,cell-.08);scribble(finish+.14+i*cell,top+j*cell+.1,cell-.2,cell-.2,'#fff',.15)
  }
  write('FINISH',finish+.1,top-1.5,.86)
  track.needsUpdate=true
}
function paving(){
  const m=new T.MeshStandardMaterial({map:track,roughness:.9})
  m.customProgramCacheKey=()=>'chalked stone'
  m.onBeforeCompile=s=>{
    s.uniforms.pieces=pieces
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=position;')
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec3 vAt;float high,gloss;${speckle}${bumpy}${heaped}`)
    .replace('#include <map_fragment>',`
      vec2 p=vAt.xz+vAt.y*vec2(.37,.83);const mat2 turn=mat2(.8,.6,-.6,.8);
      float px=length(fwidth(vAt)),blot=swept(p*.33).z,fine=swept(turn*p*1.9).z,grit=swept(p*9.).z,sand=swept(turn*p*31.).z*(1.-smoothstep(.02,.05,px));
      float down=smoothstep(${(deep/2-.1).toFixed(2)},${(deep/2-.5).toFixed(2)},vAt.y),foot=smoothstep(.2,-1.6,vAt.y+1.3*(fine-.5));
      // Fine sandstone, in faint layers that weathered at different speeds.
      float bed=swept(vec2(p.x*.12+.5*blot,p.y*.8+.35*fine)).z;
      vec3 c=mix(vec3(.150,.158,.165),vec3(.255,.255,.245),.55*blot+.45*bed);c=mix(c,vec3(.27,.215,.155),.5*smoothstep(.55,.85,swept(turn*p*.21+30.).z));
      c*=.72+.3*grit+.26*fine+.3*(sand-.3);
      // Pits where rain sat, and here and there a grain that sparkles.
      float pit=smoothstep(.74,.86,.68*swept(p*2.1+50.).z+.3*swept(turn*p*5.3).z);c*=1.-.5*pit;
      // Two hairline cracks run in from the edges.
      float a=p.y+2.1+.9*(swept(p*.4+70.).z-.5)+.14*(swept(p*2.3).z-.5)-.18*p.x,b=p.x-8.6-.5*p.y+1.1*(swept(p*.45+20.).z-.5)+.12*(swept(p*2.9).z-.5);
      float crack=max((1.-smoothstep(.015,.05+px*.7,abs(a)))*smoothstep(-3.5,-8.,p.x),(1.-smoothstep(.015,.05+px*.7,abs(b)))*smoothstep(1.8,4.6,p.y));
      c*=1.-.62*crack;
      // Chalk sticks to the high grains and skips the low ones.
      vec4 drawn=texture2D(map,vec2(vAt.x,-vAt.z)/vec2(${(2*(half+round)).toFixed(2)},${(near-far+2*round).toFixed(2)})+.5);
      float laid=max(drawn.r,max(drawn.g,drawn.b)),dust=smoothstep(.0,.55,laid-.62*(1.-(.52*grit+.3*sand+.3*fine))-.35*pit-.5*crack)*(1.-down);
      c=mix(c,drawn.rgb/max(laid,.001)*vec3(.80,.78,.73)*(.82+.25*grit),.9*dust);
      // Lichen, then moss and soil toward the ground.
      float crust=smoothstep(.66,.72,swept(p*.62+90.).z+.22*(fine-.5))*(1.-dust)*max(down,smoothstep(1.7,.2,min(${half.toFixed(1)}-abs(vAt.x),${((near-far)/2).toFixed(2)}-abs(vAt.z))));
      c=mix(c,mix(vec3(.30,.31,.20),vec3(.34,.27,.09),step(.5,swept(p*.2+4.).z))*(.6+.7*grit),.7*crust);
      float green=smoothstep(.45,.8,foot+.6*(blot-.4));c=mix(c,vec3(.075,.105,.022)*(.5+1.1*grit),.85*green*down);
      c=mix(c,vec3(.13,.078,.038)*(.6+.8*grit),smoothstep(-1.1,-2.,vAt.y+.8*fine));
      high=.035*blot+.022*fine+.014*grit+.006*sand-.03*pit-.012*crack+.012*dust+.05*down*(bed+fine)+.05*green*grit;gloss=.93-.12*pit;
      diffuseColor.rgb=c;`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gloss;')
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpy(-vViewPosition,normal,high,1.);')
  }
  return m
}
const painted=(g:T.BufferGeometry,tone:(i:number,c:T.Color)=>void)=>{
  const n=g.getAttribute('position').count,a=new Float32Array(n*3),c=new T.Color()
  for(let i=0;i<n;i++){tone(i,c);c.toArray(a,i*3)}
  g.setAttribute('color',new T.BufferAttribute(a,3));return g
}
// A tube that widens as it winds around, like the real thing.
const coil=(()=>{
  const turns=3.6*2*Math.PI,grow=.13,dark=new T.Color('#5a2c17'),light=new T.Color('#dba561'),lip=new T.Color('#f0dcae')
  const g=sheet(300,28,(u,t)=>{
    const a=t*turns,size=Math.exp(grow*(a-turns)),r=.375*size,tube=.325*size*(1+.012*Math.sin(a*26)),v=u*Math.PI
    // The mouth of the shell is at the front, low down over the foot.
    const out=r+tube*Math.cos(v)*.98,z=.30*(1-size)+tube*Math.sin(v)*1.12,at=a-turns-1.9
    return [out*Math.cos(at),.80+out*Math.sin(at),z]
  }),uv=g.getAttribute('uv')
  return painted(g,(i,c)=>{
    const v=uv.getX(i)*2-1,t=uv.getY(i),a=t*turns
    const stripe=Math.max(0,1-Math.abs(Math.abs(v)-.42)/.13)+Math.max(0,1-Math.abs(v)/.1),line=noise(a*5,3)
    c.copy(light).multiplyScalar(.72+.45*line).lerp(dark,Math.min(1,stripe*1.5)*(.5+.5*noise(a*2.2,9))).lerp(lip,Math.max(0,t-.985)*60)
  })
})()
const foot=painted(sheet(56,24,(u,t)=>{
  // Flat below, thin at the tail and lifted at the head.
  const x=-1.02+2.3*t,front=Math.max(0,(t-.62)/.38),v=(u*.5+.5)*Math.PI*2,end=Math.sqrt(Math.max(0,1-((t-.5)*2)**8))
  const w=(.13+.33*Math.sin(Math.min(1,t*1.25)*Math.PI*.62)-.17*front)*end,h=(.07+.17*Math.sin(Math.min(1,t*1.6)*Math.PI/2)+.05*front)*end,lift=.34*front**1.6
  const c=Math.cos(v),s=Math.sin(v)
  return [x,Math.max(0,lift*(s<0?.75:1)+h+h*(s<0?1:1.05)*s),w*c*(s<0&&front<.35?1.12:1)]
}),(i,c)=>{c.set('#a59a63')})
{const p=foot.getAttribute('position'),a=foot.getAttribute('color'),c=new T.Color(),low=new T.Color('#d3c48c'),high=new T.Color('#7d7244')
  for(let i=0;i<p.count;i++){c.copy(low).lerp(high,Math.min(1,p.getY(i)/.42));a.setXYZ(i,c.r,c.g,c.b)}}
const shine=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,side:T.DoubleSide})
const skin=stony('snail skin',13,1,.6,1.35,.02,{color:'#ffffff',vertexColors:true,roughness:.3,side:T.DoubleSide})
const horn=stony('snail horn',13,1,.6,1.35,.01,{color:'#a59a63',roughness:.3})
function slime(){
  const m=new T.MeshStandardMaterial({transparent:true,depthWrite:false,roughness:.12,envMapIntensity:1.6})
  m.customProgramCacheKey=()=>'slime'
  m.onBeforeCompile=s=>{
    s.uniforms.pieces=pieces
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>','#include <begin_vertex>\nvAt=vec3((modelMatrix*vec4(position,1.)).xz,uv.y*2.-1.);')
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vAt;float ripple;'+bumpy+heaped)
    .replace('#include <color_fragment>',`#include <color_fragment>
      // Thicker at the sides, with ragged edges and ripples from the foot.
      float rag=swept(vAt.xy*1.4).z,side=abs(vAt.z)+.3*(rag-.5);ripple=swept(vec2(vAt.x*5.,vAt.y*1.3)).z;
      diffuseColor.a=(1.-smoothstep(.72,.86,side))*(.34+.3*smoothstep(.4,.75,side)+.22*(ripple-.4));`)
    .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=bumpy(-vViewPosition,normal,.03*ripple,1.);')
  }
  return m
}
function create(scene:T.Scene){
  solo(scene,new RoundedBoxGeometry(2*(half+round),deep,near-far+2*round,5,round),paving(),0,-deep/2,middle)
  // What's left of the chalk.
  const stick=solo(scene,new T.LatheGeometry([[0,-1.1],[.2,-1.09],[.3,-1.02],[.33,-.8],[.36,.9],[.33,1],[.18,1.13],[0,1.16]].map(q=>new T.Vector2(q[0],q[1])),28),stony('chalk',5,1,.86,1.1,.02,{color:'#efeade',roughness:1}),-11.6,.35,-7.05)
  stick.rotation.set(Math.PI/2,0,-1.35)
  const sphere=new T.SphereGeometry(1,24,16),stem=new T.CylinderGeometry(.03,.06,.67,10),short=new T.CylinderGeometry(.018,.03,.2,8),strip=new T.PlaneGeometry(1,.86).rotateX(-Math.PI/2)
  const riders=Array.from({length:4},()=>{
    const root=new T.Group(),body=new T.Group()
    scene.add(root);root.add(body)
    solo(root,coil,shine,0,-.04).scale.setScalar(1.1);solo(body,foot,skin)
    const glow=new T.MeshBasicMaterial()
    for(const side of [-1,1]){
      const stalk=solo(body,stem,horn,1.1,.87,side*.2)
      stalk.rotation.set(side*.43,0,-.34)
      solo(body,sphere,glow,1.22,1.2,side*.34).scale.setScalar(.123)
      solo(body,short,horn,1.3,.42,side*.12).rotation.set(side*.5,0,-1.3)
    }
    const trail=solo(scene,strip,slime());trail.castShadow=false
    return {root,body,glow,trail}
  })
  let drawn=''
  return (s:Arena)=>{
    cleared.value.set(14,1)
    const lanes=s.ants.map(p=>p.id).join()
    if(drawn!==lanes){drawn=lanes;chalk(s.ants.map(p=>color(p.id)))}
    riders.forEach(({root,body,glow,trail},i)=>{
      const p=s.ants[i]
      root.visible=trail.visible=!!p
      if(!p)return
      root.position.set(p.x+2.23,0,p.y)
      body.scale.x=p.stun?.4:Math.min(1,.45+(20-p.cooldown)*.055)+p.hop*.013
      body.scale.x=Math.max(.4,body.scale.x)
      glow.color.set(p.cooldown?'#33251d':'#eeff25')
      // It begins where the snail's tail was at the start.
      trail.position.set((p.x-6.4)/2,.018,p.y)
      trail.scale.x=p.x+10.9
      ;(trail.material as T.MeshStandardMaterial).color.set(color(p.id))
    })
  }
}
function status(s:Arena,id:string,ended:boolean){
  if(ended)return ''
  const p=s.ants.find(a=>a.id===id)!
  return p.stun?'Hiding':p.cooldown?'Wait':'Poke!'
}
export default {create,status,wins:'Furthest snail wins',verb:'Poke',fixed:true,distance:23,at:0,elevation:.7,levels:[0],backdropZ:-5}
