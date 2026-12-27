import * as T from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { ant3 } from './follow.ts'
import { sight } from './grip.ts'
import { bird } from './zoom.ts'
import { hills } from '../sim/board.ts'
import { props, scale, stems } from '../sim/walk.ts'
import { bare, bark, bridges, fade, floor, lawn, lush, noise, speckle, trail } from './terrain.ts'
import { blade, bud, clods, clover, daisy, dyed, far, Field, girth, grains, grassMat, greenMat, hero, lane, leafMat, leaves, paper, parting, petalMat, pick, type Rand, solo, soilMat, spoon, stalk, stemMat, stoneMat, stones, stony, stream, tint, trio, tube, twigMat, twigs, sheet } from './kit.ts'
import { barkTones, covered, deadTones, earthTones, inHill, inProp, outside, roof, sandTones, stoneTones } from './hills/place.ts'
import { dress } from './hills/index.ts'
import { heaped, pieces } from './detail.ts'

const green=new T.Color('#4d8a22'),olive=new T.Color('#7f8f2e'),straw=new T.Color('#c4a865'),shoot=new T.Color()
function tuft(f:Field,r:Rand,x:number,y:number,z:number,n:number,h:number,w:number,wet:number,cap:(x:number,z:number)=>number=()=>99){
  for(let i=0;i<n;i++){
    const a=r()*6.283,out=Math.sqrt(r())*w*1.5,lean=.04+.3*r(),curl=.25+1.25*r()*r()+.2*r()
    const bx=x+Math.sin(a)*out,bz=z+Math.cos(a)*out,tilt=lean+curl/2
    let tall=h*(.45+.7*r())
    // Shorten a blade until it can't hide anything from the map's camera.
    for(let k=0;k<7&&(tall*Math.cos(tilt)>cap(bx+Math.sin(a)*tall*Math.sin(tilt),bz+Math.cos(a)*tall*Math.sin(tilt))||tall*.55>cap(bx,bz));k++)tall*=.7
    if(tall<.16)continue
    if(r()<.075)shoot.copy(straw).multiplyScalar(.7+.5*r())
    else shoot.copy(olive).lerp(green,Math.min(1,Math.max(0,wet*1.5-.3+.5*(r()-.5)))).multiplyScalar(.75+.55*r())
    f.add(bx,y-.03,bz,w*(.6+.7*r())*Math.min(1,.5+tall*.5),tall,tall,lean,a,(r()-.5)*.25,shoot,curl,r()*6.3)
  }
}
// ---- The yard ----
export function wildYard(scene:T.Object3D){
  const r=stream(321),tall=new Field(blade,grassMat,true,13),edge=new Field(far,grassMat,false,26),low=new Field(far,grassMat,false,26)
  for(let x=-50;x<50;x+=.62)for(let z=-37;z<24;z+=.62){
    const px=x+.6*r(),pz=z+.6*r(),out=outside(px,pz),wet=lush(px,pz)
    if(inHill(px,pz,.1)||inProp(px,pz,.12)||r()<bare(px,pz)*.92)continue
    if(out>1){
      if(r()<.55)tuft(edge,r,px,0,pz,3,2.2+2.6*wet+Math.min(1.6,(out-1)*5),.16,wet)
    }else if(r()<.25+1.1*wet)tuft(tall,r,px,0,pz,2+Math.floor(r()*4),.7+3.6*wet*r(),.06+.055*r(),wet,roof)
  }
  // Moss shoots, and the dry thatch that lies under every lawn.
  for(let i=0;i<9500;i++){
    const x=(r()-.5)*58,z=(r()-.5)*44,wet=lush(x,z),d=trail(x,z)
    if(d<.08*r()||inHill(x,z,.05)||inProp(x,z)||r()<bare(x,z)*.7)continue
    if(r()<.3)low.add(x,.012,z,.012+.02*r(),.3+.7*r()**2,.3,1.52,r()*6.3,r()*3,shoot.copy(straw).multiplyScalar(.35+.55*r()),.1+.3*r(),0)
    else{
      const h=Math.min(.1+.34*r()*r(),roof(x,z));if(h>.07)low.add(x,-.01,z,.012+.02*r(),h,h,.1+.7*r(),r()*6.3,0,shoot.copy(olive).lerp(green,wet).multiplyScalar(.6+.5*r()),.3+r(),r()*6)
    }
  }
  for(const f of [tall,edge,low])f.build(scene)
}
// Loose soil, roots and twigs that ants have dug out and carried up. Paths and spots stay clear.
function rubble(scene:T.Object3D){
  const r=stream(809),fine=trio(grains.slice(1),soilMat,false,20),lumps=trio(clods.slice(1),soilMat,true,20),wood=trio(twigs,twigMat)
  const dead=trio(leaves,leafMat),sprigs=new Field(blade,grassMat,true,40)
  // How much loose soil each hill has, and its color.
  const loose:Record<string,[number,string[]]>={g:[.8,['#3f2c1d','#4f3826','#33231a','#604630']],c:[.4,['#2f2119','#4a3423','#5d4228','#3a2a1d']],p:[.03,earthTones],w:[.3,['#c79a63','#8f6843','#6b4a30','#dbb27a']],b:[.05,earthTones],s:[.8,['#94784f','#836a46','#a58a60','#6f5a3e','#9a7f58']]}
  for(const [id,h] of Object.entries(hills)){
    const sand=id==='s',[amount,tones]=loose[id],natural=amount>.2,wild=id==='g'||id==='c'
    const at=(d:number,a=r()*6.283)=>{
      const x=h.x+d*Math.sin(a),z=h.z+d*Math.cos(a)
      return {x,z,y:floor(x,z),clear:inProp(x,z,.1)?-1:trail(x,z),a}
    }
    const drop=(d:number,size:number,big=false)=>{
      const p=at(d)
      if(p.clear<size*1.5&&(big||r()<.8||p.clear< -.3))return
      const s=size*(p.clear<.1?.5:1),turn=[r()*6.3,r()*6.3,r()*6.3] as const
      ;(big&&size>.062?lumps:fine).add(r,p.x,p.y+s*(big?.08:.25),p.z,s,s*(.55+.35*r()),s*(.75+.5*r()),...turn,pick(r,tones))
    }
    for(let i=0;i<1000*amount;i++)drop(8.3*Math.sqrt(r()),.012+.035*r()**2)
    // Steep faces carry the most, and crumbs pile up where a face meets a ledge.
    for(const [d,spread,n] of [[1.9,1,90],[4.7,1.1,150],[7.35,1,190],[2.5,.25,70],[5.4,.3,110],[8,.55,220]] as const)
      for(let i=0;i<n*amount;i++)drop(d+(r()-.5)*spread,(sand?.02:.03)+(sand?.05:.11)*r()**2.6,true)
    // Broken rims.
    for(const [d,n] of [[1.33,50],[4.12,130],[6.82,200]] as const)
      for(let i=0;i<n*amount;i++)drop(d+(r()-.5)*.13,(sand?.02:.03)+(sand?.03:.055)*r(),true)
    if(wild)for(let i=0;i<26;i++){
      const p=at(pick(r,[1.9,4.7,7.3])+(r()-.5)*.8)
      if(p.clear>.4)wood.add(r,p.x,p.y-.08,p.z,.012+.012*r(),.35+.5*r(),.012+.012*r(),.9+.8*r(),p.a+(r()-.5)*2,0,'#a98660')
    }
    if(natural)for(let i=0;i<9;i++){
      const p=at(pick(r,[4.7,7.4,8.2])+(r()-.5)*.6),len=.7+1.1*r()
      if(p.clear>len*.55)wood.add(r,p.x,p.y+.06,p.z,.025+.025*r(),len,.03+.02*r(),1.45+.2*r(),p.a+1.57+(r()-.5),0,pick(r,barkTones))
    }
    if(natural)for(let i=0;i<5;i++){
      const p=at(pick(r,[4.7,7.3])+(r()-.5)*.5)
      if(p.clear>.5)dead.add(r,p.x,p.y+.05,p.z,.38,.3,.4+.25*r(),.62,p.a,(r()-.5)*.5,pick(r,deadTones))
    }
    for(let i=0;i<90;i++){
      const p=at((wild?7.3:7.95)+1.1*r())
      if(p.clear>.25&&!covered(p.x,p.z))tuft(sprigs,r,p.x,p.y,p.z,3,.5+1*r(),.06+.03*r(),.7,roof)
    }
    burrow(scene,h,sand,r,fine,lumps,natural?tones:earthTones)
  }
  for(const f of [fine,lumps,wood,dead,sprigs])f.build(scene)
}
// The way in, dug into the face just under the crown. A raised lip of earth curls into a round shaft.
// The shader follows your view down it, and works out where sunlight still gets in past the lip.
const sunny=new T.Vector3(45,29,8).normalize()
const shaft=new T.ShaderMaterial({
  uniforms:{lit:{value:new T.Color()},sunny:{value:sunny}},
  vertexShader:`varying vec3 vAt,vEye,vSun;uniform vec3 sunny;void main(){mat4 back=inverse(modelMatrix);vAt=position;vEye=(back*vec4(cameraPosition,1.)).xyz;vSun=normalize((back*vec4(sunny,0.)).xyz);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 vAt,vEye,vSun;uniform vec3 lit;${speckle}${heaped}
    void main(){
      vec3 d=normalize(vAt-vEye);
      float a=dot(d.xy,d.xy),b=dot(vAt.xy,d.xy),r=length(vAt.xy),k=(-b+sqrt(max(0.,b*b-a*(r*r-1.))))/max(a,.0001);
      vec3 hit=vAt+d*k;
      // Packed soil with grit in it, and grooves left by jaws.
      vec2 on=vec2(atan(hit.x,hit.y)*1.,hit.z);float pixel=length(fwidth(vAt))*2.;
      vec4 g=heaped(on*vec2(17.,14.),.3),f=heaped(on*vec2(52.,45.),.3);
      float grit=.5+.5*speckle(on*vec2(5.,3.))+.35*(speckle(on*vec2(13.,8.))-.5);
      grit*=mix(1.,(.5+.8*g.z)*(.8+.4*g.w),1.-smoothstep(.03,.09,pixel))*mix(1.,.7+.5*f.z,1.-smoothstep(.01,.03,pixel));
      // Daylight fades with depth. The floor sees more of the sky than the roof does.
      vec3 light=vec3(.62,.70,.80)*exp(hit.z*1.15)*(.62-.38*hit.y);
      vec2 way=hit.xy-vSun.xy*hit.z/max(vSun.z,.001);
      float ray=vSun.z>0.?smoothstep(.95,.8,length(way)+.12*speckle(on*6.))*max(0.,dot(-normalize(vec3(hit.xy,0.)),vSun)+.25*(g.x+g.y)):0.;
      light+=vec3(5.2,3.7,2.)*ray+vec3(.5,.33,.17)*exp(hit.z*2.4);
      gl_FragColor=vec4(lit*grit*light,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
})
// The lip: earth piled around the mouth by many jaws, rolling over into the dark.
const lip=sheet(26,110,(u,t)=>{
  const a=u*Math.PI,wob=(k:number,s:number)=>noise(Math.cos(a)*k+s,Math.sin(a)*k+s)-.5
  const roll=t*Math.PI*1.12,wide=.27+.2*wob(2.2,4),rough=fade(.86,.6,t),d=1.2-wide*Math.cos(Math.PI-roll)*1.15+.14*wob(1.5,9)+.05*rough*wob(9,t*5),high=(.17+.2*wob(2.6,1))*Math.sin(roll)+.07*rough*(wob(11,t*7)+wob(23,t*15))
  return [d*Math.sin(a),d*Math.cos(a),t>.92?-.35*(t-.92)/.08-.05:high-.03]
})
const lipMat=stony('lip',5,1,.62,1.3,.02,{color:'#ffffff'},`
  // Pellets of soil, each carried out by an ant, with dust between them.
  float pixel=length(fwidth(vSpot))/5.;vec2 at=vSpot.xy/5.+.1*vSpot.z;vec4 g=heaped(at/.075,.55),f=heaped(at/.026,.5);
  float near=1.-smoothstep(.015,.045,pixel),nearer=1.-smoothstep(.005,.014,pixel),loose=step(g.w,.62);
  vec3 own=mix(vec3(.72,.68,.64),vec3(1.4,1.26,1.08),fract(g.w*9.));
  diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.7+.6*f.w)*(.5+.8*f.z),own*(.55+.7*g.z),loose),near)*mix(1.,.78+.35*f.z,nearer*loose);
  shape+=(loose*g.z*.55+(1.-loose)*f.z*.3)*near;`,heaped)
function burrow(scene:T.Object3D,h:{x:number;z:number},sand:boolean,r:Rand,fine:ReturnType<typeof trio>,lumps:ReturnType<typeof trio>,tones:string[]){
  const y=3.1,z=h.z+1.885,tilt=-Math.PI/2+Math.atan2(1.4,1.13)
  const m=shaft.clone();m.uniforms.pieces=pieces;m.uniforms.lit.value.set(sand?'#b08d5c':'#6d4e34')
  const hole=new T.Mesh(new T.CircleGeometry(1.1,40),m)
  hole.position.set(h.x,y+.035,z+.045);hole.rotation.x=tilt;hole.scale.set(.42,.34,.42);scene.add(hole)
  const mat=lipMat.clone();mat.color.set(sand?'#b8945f':'#5d4632');mat.onBeforeCompile=lipMat.onBeforeCompile;mat.customProgramCacheKey=lipMat.customProgramCacheKey
  const edge=solo(scene,lip,mat,h.x,y+.02,z+.03);edge.rotation.x=tilt;edge.scale.set(.42,.34,.42);mat.side=T.DoubleSide
  const on=(u:number,v:number)=>new T.Vector3(u,v,0).applyEuler(hole.rotation).add(hole.position)
  for(let i=0;i<90;i++){
    const a=r()*6.283,k=1.42+.5*r()**1.5,p=on(Math.cos(a)*.42*k,Math.sin(a)*.34*k),s=.018+.045*r()**2
    ;(s>.045?lumps:fine).add(r,p.x,p.y,p.z,s,s*.8,s,r()*6,r()*6,0,pick(r,tones))
  }
  // Fresh spoil fans out below the mouth.
  for(let i=0;i<120;i++){
    const d=2.15+1.2*r()**1.5,x=h.x+(r()-.5)*(d-1.3)*.9,s=.015+.035*r()**2
    ;fine.add(r,x,floor(x,h.z+d)+s*.3,h.z+d,s,s*.8,s,r()*6,r()*6,0,pick(r,tones))
  }
}
function flowers(scene:T.Object3D){
  const r=stream(77),stems_=new Field(stalk,stemMat),heads=new Field(daisy,petalMat),buds=new Field(bud,petalMat),base=new Field(spoon,greenMat)
  for(const s of stems){
    const x=s.x/scale,z=s.z/scale,y=s.h/scale,size=.56+.16*r()
    let open=!inProp(x,z,size)
    for(let j=0;j<8;j++)if(y>roof(x+Math.sin(j*.785)*size,z+Math.cos(j*.785)*size))open=false
    stems_.add(x,0,z,1,y,1,0,r()*6.3,0,'#6c8c3a')
    if(open)heads.add(x,y-.03,z,size,size,size,.12+.3*r(),1.1+(r()-.5)*1.5,0,'#ffffff')
    else buds.add(x,y-.05,z,.8,.8,.8,.2*r(),r()*6.3,0,'#ffffff')
    for(let j=0,n=5+Math.floor(r()*4);j<n;j++){
      const k=.55+.45*r(),a=j*6.283/n+r()*.5
      base.add(x+.05*Math.sin(a),.01,z+.05*Math.cos(a),k*1.1,k,k,1.3+.2*r(),a,0,pick(r,['#4f7a2c','#5f8a35','#446b28']))
    }
  }
  for(const f of [stems_,heads,buds,base])f.build(scene)
}
// Clover in loose colonies, fallen leaves, twigs and pebbles in the lawn.
function litter(scene:T.Object3D){
  const r=stream(1234),patch=new Field(clover,greenMat),wood=trio(twigs,twigMat),dead=trio(leaves,leafMat),rocks=trio(stones,stoneMat),fine=trio(grains,soilMat,false)
  const free=(x:number,z:number,gap:number)=>!inHill(x,z,gap)&&!inProp(x,z,gap)&&trail(x,z)>gap
  for(let i=0;i<46;i++){
    const x=(r()-.5)*70,z=-15+(r()-.5)*42
    for(let j=0;j<46;j++){
      const a=r()*6.283,d=2.1*Math.sqrt(r()),px=x+d*Math.sin(a),pz=z+d*Math.cos(a),h=.18+.5*r()*(1-d/3)
      if(!free(px,pz,.12)||h>roof(px,pz))continue
      const w=.13+.1*r()
      patch.add(px,-.02,pz,w,h,w,.12*r(),r()*6.3,.1*(r()-.5),pick(r,['#3f7527','#4c8430','#5b9138','#38691f']))
    }
  }
  for(let i=0;i<150;i++){
    const x=(r()-.5)*84,z=-7+(r()-.5)*56,out=outside(x,z)>1,k=(out?1.2:.55)+(out?1.2:.6)*r()
    if(free(x,z,k*.5)&&k*.3<roof(x,z-k*.4)&&Math.hypot(x+8,z+6)>4)dead.add(r,x,.05+(out?.9*r():.02),z,k,k*.8,k,(r()-.5)*.35,r()*6.3,(r()-.5)*.35,pick(r,deadTones))
  }
  for(let i=0;i<130;i++){
    const x=(r()-.5)*66,z=(r()-.5)*46,len=.5+1.8*r()**2,a=r()*6.283
    if(free(x+Math.sin(a)*len/2,z+Math.cos(a)*len/2,len*.52))wood.add(r,x,.03,z,.018+.03*r(),len,.018+.03*r(),1.5+.05*r(),a,0,pick(r,barkTones))
  }
  for(let i=0;i<90;i++){
    const x=(r()-.5)*70,z=(r()-.5)*46,k=.05+.2*r()**3+(outside(x,z)>1?.5*r():0)
    if(free(x,z,k+.12)&&k<roof(x,z)&&Math.hypot(x+9.5,z+4.8)>2)rocks.add(r,x,k*.2,z,k,k*.68,k*(.8+.4*r()),r()*.5,r()*6.3,r()*.5,pick(r,stoneTones))
  }
  // Grit thrown to the sides of the paths.
  for(let i=0;i<6500;i++){
    const x=(r()-.5)*56,z=(r()-.5)*42,d=trail(x,z)
    if(d>-.05&&d<.45*r()+.05&&!inHill(x,z)&&!inProp(x,z)){const k=.012+.05*r()**3;fine.add(r,x,k*.3,z,k,k*.7,k,r()*6,r()*6,0,pick(r,[...earthTones,'#a08a6c']))}
  }
  for(const f of [patch,wood,dead,rocks,fine])f.build(scene)
}
// Things people drop beside the paths: sunflower seeds, bits of cookie and bottle caps. All of them can be pushed.
const closed=(g:T.BufferGeometry)=>{g.deleteAttribute('uv');g.deleteAttribute('normal');return mergeVertices(g,1e-4)}
const seed=(()=>{
  const g=closed(new T.SphereGeometry(1,22,16)),at=g.getAttribute('position')
  for(let i=0;i<at.count;i++){
    const z=at.getZ(i),taper=1-.32*(z+1)
    at.setXYZ(i,at.getX(i)*.46*taper,at.getY(i)*.27*taper,z)
  }
  g.computeVertexNormals()
  const dark=new T.Color('#26211d'),pale=new T.Color('#d8cbb2')
  return dyed(g,i=>tint.copy(dark).lerp(pale,fade(.35,.75,Math.sin(at.getX(i)/(1-.32*(at.getZ(i)+1)+.02)*17+1.2))*fade(1,.8,Math.abs(at.getZ(i)))))
})()
const crimped=(()=>{
  const n=126,rows:Array<[number,number]>=[[0,.36],[.55,.36],[.84,.35],[.95,.29],[1,.18],[1.05,.04],[1.03,0]],g=new T.PlaneGeometry(1,1,n,rows.length-1),at=g.getAttribute('position')
  for(let j=0;j<rows.length;j++)for(let i=0;i<=n;i++){
    const a=i/n*Math.PI*2,[r,y]=rows[j],wave=1+.045*fade(3,5.5,j)*Math.cos(21*a)
    at.setXYZ(j*(n+1)+i,r*wave*Math.sin(a),y,r*wave*Math.cos(a))
  }
  const whole=closed(g);whole.computeVertexNormals();return whole
})()
function dropped(scene:T.Object3D){
  const r=stream(4711),seeds=new Field(seed,stony('seed',5,.4,.8,1.15,.006,{vertexColors:true,roughness:.55})),bits=trio(clods,soilMat)
  const caps=new Field(crimped,stony('bottle cap',3,1,.82,1.12,.003,{roughness:.36,metalness:.45,side:T.DoubleSide}))
  // Beside a path, never on it.
  const beside=(gap:number,tall:number,act:(x:number,z:number)=>void)=>{
    for(let i=0;i<400;i++){
      const x=(r()-.5)*54,z=(r()-.5)*40,d=trail(x,z)
      if(d>gap&&d<gap+.8&&!inHill(x,z,gap)&&!inProp(x,z,gap)&&tall<roof(x,z)){act(x,z);return}
    }
  }
  const around=(x:number,z:number,wide:number,size:number,act:(x:number,z:number)=>void)=>{
    const a=r()*6.283,d=wide*Math.sqrt(r()),px=x+d*Math.sin(a),pz=z+d*Math.cos(a)
    if(trail(px,pz)>size&&!inHill(px,pz,size)&&!inProp(px,pz,size))act(px,pz)
  }
  for(let i=0;i<16;i++)beside(.25,.1,(x,z)=>{
    for(let j=0,n=3+Math.floor(r()*6);j<n;j++)around(x,z,.8,.18,(x,z)=>{const k=.15+.05*r();seeds.add(x,k*.25,z,k,k,k,.1*(r()-.5),r()*6.3,0,pick(r,['#ffffff','#e9dfd0','#d9d2c6']))})
  })
  for(let i=0;i<14;i++)beside(.2,.12,(x,z)=>{
    for(let j=0,n=5+Math.floor(r()*8);j<n;j++)around(x,z,.7,.08,(x,z)=>{const k=.03+.1*r()**2;bits.add(r,x,k*.45,z,k,k*.8,k*(.8+.4*r()),r()*6,r()*6,0,pick(r,['#b98046','#c99457','#9d6733','#4a2a18']))})
  })
  // No colony's color, or they'd look like pieces from above.
  for(let i=0;i<9;i++)beside(.7,.25,(x,z)=>{
    const k=.4,over=r()<.35
    caps.add(x,over?k*.36+.02:.01,z,k,k,k,over?Math.PI:0,r()*6.3,0,pick(r,['#e6dcc6','#1f6f4a','#33302f','#b4b7b8']))
  })
  for(const f of [seeds,bits,caps])f.build(scene)
}
// Twigs laid side by side over a ditch, bound along both edges with dry grass. Their tops are level with the ground.
function crossing(scene:T.Object3D){
  const r=stream(42),logs=trio(twigs.map(g=>g.clone().translate(0,-.5,0)),twigMat),cords=new Field(tube(1,5,t=>[0,t,0,1]),stemMat)
  for(const [a,b] of bridges){
    const d=b.clone().sub(a),len=d.length(),yaw=Math.atan2(d.x,d.y)
    let tops:{x:number;z:number;s:number}[]=[]
    for(let s=.08;s<len;){
      const k=.026+.022*r(),long=.98+.4*r(),u=s/len,off=(r()-.5)*.14
      logs.add(r,a.x+d.x*u+Math.cos(yaw)*off,-k+.004,a.y+d.y*u-Math.sin(yaw)*off,k,long,k,Math.PI/2,yaw+Math.PI/2+(r()-.5)*.1,0,pick(r,barkTones))
      tops.push({x:a.x+d.x*u,z:a.y+d.y*u,s:k});s+=k*1.9+.006
    }
    for(const side of [-.36,.36])tops.forEach((p,i)=>{
      const x=p.x+Math.cos(yaw)*side,z=p.z-Math.sin(yaw)*side
      // One turn over each twig and a crossed one between.
      cords.add(x-Math.sin(yaw)*p.s*1.1,-.012,z-Math.cos(yaw)*p.s*1.1,.011,p.s*2.3,.011,Math.PI/2,yaw+(i%2?.5:-.5),0,'#c9b176')
    })
  }
  logs.build(scene);cords.build(scene)
}

// ---- The can, the bucket and the stump ----
const tin=stony('tin',3,.4,.75,1.1,.002,{color:'#cfd2d3',metalness:.95,roughness:.34})
function can(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  const label=paper(2048,1024,g=>{
    const c=stream(3),berry=(bx:number,by:number,k:number)=>{
      for(let i=0;i<26;i++){
        const a=i*2.4,d=Math.sqrt(i/26)*k
        g.fillStyle=pick(c,['#3b1140','#4d1550','#2b0c33']);g.beginPath();g.arc(bx+d*Math.cos(a),by+d*1.1*Math.sin(a),k*.27,0,7);g.fill()
        g.fillStyle='#c9a0cf';g.beginPath();g.arc(bx+d*Math.cos(a)-k*.08,by+d*1.1*Math.sin(a)-k*.1,k*.06,0,7);g.fill()
      }
      g.fillStyle='#5e8f32'
      for(let i=-2;i<3;i++){g.beginPath();g.ellipse(bx+i*k*.3,by-k*1.2,k*.13,k*.42,i*.5,0,7);g.fill()}
    }
    const back=g.createLinearGradient(0,0,0,1024);back.addColorStop(0,'#c81d2a');back.addColorStop(1,'#8d0f1f')
    g.fillStyle=back;g.fillRect(0,0,2048,1024)
    g.fillStyle='#f6e7c6';g.beginPath();g.moveTo(0,690)
    for(let i=0;i<=2048;i+=16)g.lineTo(i,690+46*Math.sin(i/2048*Math.PI*4))
    for(let i=2048;i>=0;i-=16)g.lineTo(i,800+46*Math.sin(i/2048*Math.PI*4+.5))
    g.fill()
    for(const side of [0,1024]){
      g.save();g.translate(side+430,430);g.rotate(-.12)
      g.textAlign='center';g.lineJoin='round';g.fillStyle='#fff3d6';g.strokeStyle='#5d0a18';g.lineWidth=26
      g.font='italic 700 190px Georgia, serif'
      for(const [word,y] of [['Bramble',-40],['Fizz',130]] as const){g.strokeText(word,0,y);g.fillText(word,0,y)}
      g.restore()
      berry(side+850,430,78);berry(side+930,560,58)
      g.fillStyle='#5d0a18';g.font='600 40px Georgia, serif';g.textAlign='center';g.fillText('blackberry soda',side+430,752+46*Math.sin((side+430)/2048*Math.PI*4+.25))
    }
    g.fillStyle='#fff';g.fillRect(1900,120,110,190);g.fillStyle='#111'
    for(let i=0;i<30;i++)g.fillRect(1908+i*3.2,130,1+2*c(),165)
    // Scuffs, then splashed mud around the bottom.
    for(let i=0;i<260;i++){
      g.strokeStyle=c()<.6?'#d8cfc8':'#5d1018';g.globalAlpha=.1+.35*c();g.lineWidth=.6+1.8*c()
      const sx=c()*2048,sy=c()*1024;g.beginPath();g.moveTo(sx,sy);g.lineTo(sx+(c()-.5)*130,sy+(c()-.5)*60);g.stroke()
    }
    for(let i=0;i<1500;i++){
      g.globalAlpha=.05+.3*c();g.fillStyle=pick(c,['#4a3522','#6b5136','#3a2a1b'])
      g.beginPath();g.ellipse(c()*2048,1024-230*c()**3,1+4*c()**3,1+4*c()**3,0,0,7);g.fill()
    }
  })
  // Dents press in. None push out, so the can never grows past its size in walk.ts.
  const dents=[[-.5,.62,.3,.95,.24],[.45,.35,.42,.6,.2],[2.4,.55,.34,1.2,.22],[-2.3,.25,.4,.7,.2],[1.5,.78,.3,.45,.13]]
  const wall=sheet(90,120,(u,t)=>{
    const y=t*h*.955,a=u*Math.PI
    let d=r-.28*y/h-(t<.03?.12*(1-t/.03)**2:0)-(t>.93?.12*fade(.93,1,t):0)
    for(const [at,up,wide,tall,deep] of dents){
      const across=Math.atan2(Math.sin(a-at),Math.cos(a-at))/wide,q=across*across+((t-up)*h/tall)**2
      d-=deep*Math.exp(-q)*(1+.25*Math.cos(6*Math.sqrt(q)+across*2))
    }
    return [d*Math.cos(a),y,-d*Math.sin(a)]
  })
  const skin=stony('label',4,.4,.88,1.08,.0015,{map:label,metalness:.55,roughness:.36})
  solo(scene,wall,skin,x,0,z).rotation.y=-.2
  const top=r-.28,line=(p:number[][])=>new T.LatheGeometry(p.map(q=>new T.Vector2(...q as [number,number])),72)
  const lid=line([[top-.125,h*.955],[top-.09,h*.97],[top-.1,h+.02],[top-.07,h+.065],[top-.11,h+.075],[top-.14,h+.03],[top-.17,h-.05],[top-.25,h-.05],[top-.28,h],[0,h]])
  const tab=new T.Shape();tab.absellipse(0,0,.19,.33,0,6.284,false,0)
  const eyelet=new T.Path();eyelet.absellipse(0,.13,.1,.12,0,6.284,true,0);tab.holes.push(eyelet)
  const pull=new T.ExtrudeGeometry(tab,{depth:.03,bevelSize:.02,bevelThickness:.015,bevelSegments:2,curveSegments:18}).rotateX(-Math.PI/2-.06).translate(0,h+.03,.02)
  const rivet=new T.SphereGeometry(.06,12,6).scale(1,.6,1).translate(0,h+.06,.2)
  const rim=new T.TorusGeometry(.31,.018,6,30).rotateX(Math.PI/2).scale(1,1,.82).translate(0,h+.005,.55)
  const metal=mergeGeometries([lid,pull,rivet,rim].map(g=>g.index?g.toNonIndexed():g))
  solo(scene,metal,tin,x,0,z).rotation.y=.5
  const mouth=solo(scene,new T.CircleGeometry(.3,30).rotateX(-Math.PI/2).scale(1,1,.82).translate(0,h+.006,.55),new T.MeshStandardMaterial({color:'#120a0a',roughness:.3}),x,0,z)
  mouth.rotation.y=.5;mouth.castShadow=false
}
function bucket(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  // Left upside down by the sandbox, so its wide lip sits on the ground.
  const p=[[r-.06,0],[r,.05],[r,.26],[r-.04,.32],[r-.13,.33],[r-.14,.62],[r-.07,.66],[r-.07,.76],[r-.15,.8]]
  for(let i=1;i<=10;i++)p.push([r-.15-.13*i/10,.8+(h-.95)*i/10])
  p.push([r-.33,h-.04],[r-.42,h],[r-.52,h+.004],[r-.56,h-.04],[r-.66,h-.04],[r-.7,h],[.3,h],[.27,h+.03],[0,h+.03])
  const plastic=stony('plastic',5,1,.86,1.06,.003,{color:'#1f6fb8',roughness:.42},`
    float dust=smoothstep(.3,1.,speckle3(vSpot*.2))*.35+.6*smoothstep(5.,0.,vSpot.y);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.33,.2),dust*.6);`)
  solo(scene,new T.LatheGeometry(p.map(q=>new T.Vector2(q[0],q[1])),96),plastic,x,0,z)
  const arc=(k:number,thick:number,span:number)=>{
    const g=new T.TorusGeometry(k,thick,10,60,span),v=g.getAttribute('position')
    g.rotateZ((Math.PI-span)/2)
    for(let i=0;i<v.count;i++){const s=v.getY(i)/k;v.setY(i,v.getY(i));v.setZ(i,v.getZ(i)-(.42*(1-fade(0,.75,s))+thick))}
    return g.rotateX(Math.PI/2)
  }
  const wire=solo(scene,arc(r+.13,.032,Math.PI),tin,x,0,z),grip=solo(scene,arc(r+.13,.1,.62),new T.MeshStandardMaterial({color:'#e9e4d6',roughness:.5}),x,0,z)
  wire.rotation.y=grip.rotation.y=2.5
  for(const s of [-1,1])solo(scene,new T.CylinderGeometry(.09,.11,.3,16).rotateZ(Math.PI/2),plastic,x+s*Math.cos(2.5)*(r-.03),.45,z-s*Math.sin(2.5)*(r-.03)).rotation.y=2.5
}
function stump(scene:T.Object3D,{x,z,r,h}:typeof props[0]){
  const edge=(a:number,y:number)=>{
    const c=Math.cos(a),s=Math.sin(a),plates=Math.abs(noise(c*9+20,s*9+y*.35+20)-.5)*2,fine=noise(c*26+40,s*26+y*1.4)
    return r-.28*y/h-.02-.17*(1-Math.min(1,plates*3.2))-.05*fine+.16*(1-y/h)**7*noise(c*2+5,s*2)
  }
  const wall=sheet(44,260,(u,t)=>{const a=u*Math.PI,d=edge(a,t*h);return [d*Math.cos(a),t*h,-d*Math.sin(a)]}),uv=wall.getAttribute('uv')
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*Math.round(2*r)*Math.PI*.955,uv.getY(i)*h)
  const skin=bark.clone();skin.color.set('#ab8a68')
  solo(scene,wall,skin,x,0,z)
  const face=paper(1024,1024,g=>{
    const c=stream(8),path=(k:number,wob:number)=>{
      g.beginPath()
      for(let i=0;i<=120;i++){
        const a=i/120*6.283,d=k*(1+wob*(noise(Math.cos(a)*1.6+k*.002,Math.sin(a)*1.6+5)-.5))
        g.lineTo(490+d*Math.cos(a)+(512-490)*k/512,530+d*Math.sin(a)-(530-512)*k/512)
      }
    }
    g.fillStyle='#3a2819';g.fillRect(0,0,1024,1024)
    const wood=g.createRadialGradient(490,530,10,512,512,500)
    for(const [o,k] of [[0,'#8a5a32'],[.4,'#a8763f'],[.62,'#c79a5f'],[.93,'#c9a873'],[1,'#8b6a45']] as const)wood.addColorStop(o,k)
    g.fillStyle=wood;path(492,.05);g.fill()
    for(let k=7;k<488;k+=4+9*c()){g.strokeStyle='#5a371c';g.globalAlpha=.25+.5*c();g.lineWidth=.8+2.6*c()**2;path(k,.1);g.stroke()}
    // Saw marks run straight across, then the wood dried, split and went gray.
    for(let i=0;i<230;i++){g.strokeStyle=c()<.5?'#f0d9ac':'#4b2f1a';g.globalAlpha=.05+.12*c();g.lineWidth=1+2*c();const y=c()*1024;g.beginPath();g.moveTo(0,y);g.quadraticCurveTo(512,y+46,1024,y+18);g.stroke()}
    g.fillStyle='#8f8a7c';for(let i=0;i<90;i++){g.globalAlpha=.03+.07*c();g.beginPath();g.ellipse(c()*1024,c()*1024,30+120*c(),20+60*c(),c()*3,0,7);g.fill()}
    g.globalAlpha=1;g.fillStyle='#1d120a'
    for(let i=0;i<15;i++){
      const a=i*.419+c()*.3,from=i%4?150+220*c():8,to=300+180*c(),wide=2+(i%4?5:9)*c()
      g.beginPath();g.moveTo(490+from*Math.cos(a),530+from*Math.sin(a))
      for(const s of [1,-1])for(let k=0;k<=8;k++){
        const u=s>0?k/8:1-k/8,d=from+(to-from)*u,w=s*wide*(i%4?u:1-u)+(noise(u*9+i,i)-.5)*9
        g.lineTo(490+d*Math.cos(a)-w*Math.sin(a),530+d*Math.sin(a)+w*Math.cos(a))
      }
      g.fill()
    }
  })
  const top=new T.CircleGeometry(1,130).rotateX(-Math.PI/2),v=top.getAttribute('position'),k=top.getAttribute('uv')
  for(let i=0;i<v.count;i++){
    const a=Math.atan2(-v.getZ(i),v.getX(i)),d=Math.hypot(v.getX(i),v.getZ(i))*(edge(a,h)+.012)
    v.setXYZ(i,d*Math.cos(a),h,-d*Math.sin(a));k.setXY(i,.5+d*Math.cos(a)/r/1.84,.5+d*Math.sin(a)/r/1.84)
  }
  solo(scene,top,new T.MeshStandardMaterial({map:face,bumpMap:face,bumpScale:3,roughness:.88}),x,0,z)
}
export function furnish(scene:T.Object3D){
  rubble(scene);flowers(scene);litter(scene);dropped(scene);crossing(scene);dress(scene)
  // Solid things that belong to a hill are drawn by that hill.
  const draw:Record<string,typeof can>={can,bucket,stump}
  for(const p of props)draw[p.kind]?.(scene,p)
}
// Draw everything once while the page loads, even what the camera can't see, so nothing stalls the first time it comes into view.
export function warmUp(scene:T.Scene,camera:T.Camera,renderer:T.WebGLRenderer){
  const hidden:T.Object3D[]=[]
  scene.traverse(o=>{if(o.frustumCulled){o.frustumCulled=false;hidden.push(o)}})
  // The default shadow material takes its settings from the last caster.
  // Culling that caster on zoom can pick a different program for the next
  // mesh. Give the yard a stable depth pass for each layout before warm-up.
  if(renderer.shadowMap.enabled){
    const variants=new Map<string,T.MeshDepthMaterial>()
    scene.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.castShadow||o.customDepthMaterial||Array.isArray(o.material))return
      const m=o.material
      if(m.alphaTest||m.alphaToCoverage||m.alphaMap||m.displacementMap||m.clippingPlanes)return
      const key=[m.shadowSide??m.side,!!m.map,o instanceof T.InstancedMesh,o instanceof T.InstancedMesh&&!!o.instanceColor].join()
      let depth=variants.get(key)
      if(!depth){
        depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
        variants.set(key,depth)
      }
      o.customDepthMaterial=depth
    })
  }
  // Hand over every shader before waiting for the first, so they're made side by side.
  const check=renderer.debug.checkShaderErrors
  renderer.debug.checkShaderErrors=false
  renderer.compile(scene,camera)
  renderer.debug.checkShaderErrors=check
  renderer.render(scene,camera)
  for(const o of hidden)o.frustumCulled=true
}
// Your ant is always this far ahead of the walking camera, so the grass in between can lie down.
export function partGrass(scene:T.Scene){
  const update=scene.onBeforeRender,ahead=new T.Vector3()
  scene.onBeforeRender=(...a)=>{
    update.apply(scene,a)
    const camera=a[2],{x,y,z}=sight.overhead?bird:ant3
    // Only the last stretch of the line to the lens is low enough for grass to be in the way.
    ahead.copy(camera.position).setY(0).sub(hero.value.set(x,0,z)).clampLength(0,2.6)
    lane.value.set(x+ahead.x,z+ahead.z,x,z-.4)
    hero.value.y=y+.25
    // The closer you are, the less has to move out of the way.
    girth.value=sight.overhead?Math.min(1,.12+sight.reach/4):1
    parting.value=sight.overhead?1-fade(2.5,5,camera.position.y-y):1-fade(9,14,camera.position.y-y)
  }
  scene.onAfterRender=()=>{parting.value=0}
}

// ---- Behind the duels and the lobby ----
export function thicket(parent:T.Object3D,clear=false){
  const g=new T.Group(),r=stream(321),place=g.updateMatrixWorld
  // Duels stretch this group upward. Undo that, so petals keep their shape.
  g.updateMatrixWorld=function(force){g.scale.y=1/parent.scale.y;place.call(g,force)}
  parent.add(g);g.add(lawn(90,90,false,clear))
  const tall=new Field(blade,grassMat),stems_=new Field(stalk,stemMat),heads=new Field(daisy,petalMat),patch=new Field(clover,greenMat),dead=trio(leaves,leafMat)
  for(let i=0;i<620;i++){
    const x=(r()-.5)*52,z=-4.6-17*r()
    if(Math.hypot(x,z)<9.6)continue
    tuft(tall,r,x,0,z,3,6+5*r(),.34+.2*r(),.35+.5*r())
    if(i%22===0){
      const y=5+2.6*r(),k=1.5+.5*r()
      stems_.add(x,0,z,2.4,y,2.4,0,r()*6,0,'#6c8c3a');heads.add(x,y-.05,z,k,k,k,.35+.3*r(),(r()-.5)*1.4,0,'#ffffff')
    }
  }
  for(let i=0;i<420;i++){
    const x=(r()-.5)*40,z=9-20*r(),w=.4+.3*r()
    if((z<-1||x>4)&&noise(x*.3+9,z*.3)>.55)patch.add(x,-.02,z,w,.4+.8*r(),w,.1,r()*6,0,pick(r,['#3f7527','#4c8430','#5b9138']))
  }
  for(let i=0;i<30;i++)dead.add(r,(r()-.5)*36,.1,-1-13*r(),1.6,1.4,1.6+1.2*r(),(r()-.5)*.3,r()*6,(r()-.5)*.3,pick(r,deadTones))
  for(const f of [tall,stems_,heads,patch,dead])f.build(g)
}
