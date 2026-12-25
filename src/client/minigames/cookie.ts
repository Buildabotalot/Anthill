// One baked cookie. What it looks like is painted once, and every piece carries its own part of that picture down.
import * as T from 'three'
import { renderer } from '../arena.ts'
import { smudges } from '../contact.ts'
import { heaped, pieces } from '../detail.ts'
import { lump, pick, stony, stream, tint } from '../kit.ts'
import { bumpy, cleared, matte, speckle } from '../terrain.ts'
import type { Arena } from '../../sim/mini.ts'
import { random } from '../../sim/random.ts'
import { pattern } from '../../sim/minigames/cookie.ts'
import { HEX, cuts } from '../../sim/minigames/fracture.ts'

const wide=18,warning=20,sixth=Math.PI/3,soil=-3.98
const corner=(k:number)=>[Math.sin(k*sixth)*HEX,Math.cos(k*sixth)*HEX]
// Which of a tile's six edges are the edge of the cookie.
const outside=pattern.map(t=>Array.from({length:6},(_,k)=>{
  const a=(k+.5)*sixth,x=t.x+Math.sin(a)*HEX*Math.sqrt(3),z=t.y+Math.cos(a)*HEX*Math.sqrt(3)
  return !pattern.some(o=>Math.hypot(o.x-x,o.y-z)<.1)
}))
const crust=pattern.flatMap((t,i)=>outside[i].flatMap((edge,k)=>{
  const [a,b]=corner(k),[c,d]=corner(k+1)
  return edge?[new T.Vector4(t.x+a,t.y+b,t.x+c,t.y+d)]:[]
}))
// Chocolate falls where it likes, big and small, never on top of another.
const chips:{x:number;z:number;r:number;tile:number}[]=[]
{
  const r=stream(23)
  for(let n=0;n<900&&chips.length<44;n++){
    const a=r()*6.3,d=7.7*Math.sqrt(r()),x=d*Math.sin(a),z=d*Math.cos(a),size=.17+.36*r()**1.6
    let tile=0
    pattern.forEach((t,i)=>{if(Math.hypot(t.x-x,t.y-z)<Math.hypot(pattern[tile].x-x,pattern[tile].y-z))tile=i})
    if(Math.hypot(pattern[tile].x-x,pattern[tile].y-z)>.7||chips.some(c=>Math.hypot(c.x-x,c.z-z)<c.r+size+.3))continue
    chips.push({x,z,r:size,tile})
  }
}

// The top of the whole cookie from straight above: its color, and in alpha how high it stands.
function bake(){
  const target=new T.WebGLRenderTarget(2048,2048,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,depthBuffer:false})
  target.texture.anisotropy=8
  const paint=new T.ShaderMaterial({
    uniforms:{crust:{value:crust},chips:{value:chips.map(c=>new T.Vector4(c.x,c.z,c.r,c.x*7+c.z*3))}},
    vertexShader:'varying vec2 at;void main(){at=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`varying vec2 at;uniform vec4 crust[${crust.length}],chips[${chips.length}];${speckle}
      float drift(vec2 p){return .5*speckle(p)+.27*speckle(p*2.1+7.)+.15*speckle(p*4.3+3.)+.08*speckle(p*9.1);}
      // How far it is to the line between two plates of dough, a number that's the plate's own, and how far to its middle.
      vec3 plates(vec2 p){
        vec2 i=floor(p),f=fract(p);float a=9.,b=9.,own=0.;
        for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
          vec2 c=vec2(x,y),o=vec2(speck(i+c),speck(i+c+31.));float d=length(c+o-f);
          if(d<a){b=a;a=d;own=o.x;}else b=min(b,d);
        }
        return vec3(b-a,own,a);}
      void main(){
        vec2 p=at*${(wide/2).toFixed(1)};
        float rim=99.,chip=99.;
        for(int i=0;i<${crust.length};i++){vec2 a=crust[i].xy,b=crust[i].zw-a;rim=min(rim,length(p-a-b*clamp(dot(p-a,b)/dot(b,b),0.,1.)));}
        for(int i=0;i<${chips.length};i++){vec2 o=p-chips[i].xy;chip=min(chip,length(o)-chips[i].z*(.96+.07*sin(3.*atan(o.y,o.x)+chips[i].w)));}
        vec2 bent=p+.55*vec2(drift(p*1.3),drift(p*1.3+40.));
        float lumps=drift(p*.9),fine=drift(p*3.7);
        // It rose, set on top and split. Some of the splits are deep, and most of them stop halfway.
        vec3 big=plates(bent*.56),small=plates(bent*1.9+9.),pit=plates(p*6.),speck_=plates(p*13.+5.);
        float deep=smoothstep(.15,.02,big.x+.16*(drift(p*5.)-.5))*smoothstep(.27,.55,speckle(p*.55+11.)+.3*(fine-.5));
        float thin=smoothstep(.13,.03,small.x+.2*(drift(p*7.)-.5))*smoothstep(.5,.74,speckle(p*.8+5.)+.25*(fine-.5));
        float rough=smoothstep(.45,.72,drift(p*1.7+15.)+.35*max(deep,thin)),pore=smoothstep(.3,.1,pit.z)*step(.93,pit.y+.33*rough)+.6*smoothstep(.36,.1,speck_.z)*step(.93,speck_.y+.4*rough);
        float round=smoothstep(.95,.0,rim);
        float high=-.06+.19*(lumps-.5)+.05*(fine-.5)+.035*(big.y-.5)-.1*deep-.025*thin-.022*pore+.02*rough*(drift(p*11.)-.5)-.17*round*round;
        // Dough swells up around a chip and leaves a dark gap beside it.
        float gap=smoothstep(.055,.0,abs(chip-.005)),swell=smoothstep(.3,.04,chip);
        high+=.035*swell*(1.-gap)-.05*gap;
        // Golden where it's thick, brown at the edge and on the tops of the plates, pale inside a split.
        float toast=clamp(smoothstep(2.1,.1,rim+1.3*(drift(p*1.1+20.)-.5))+.6*smoothstep(.48,.7,lumps)+.4*(fine-.5),0.,1.);
        vec3 c=mix(vec3(.52,.235,.066),vec3(.19,.057,.011),toast);
        c*=.82+.3*big.y*.6+.34*(drift(p*2.4+60.)-.3);
        c=mix(c,vec3(.55,.29,.10),.45*max(deep,thin*.6));
        c*=(1.-.68*deep*deep)*(1.-.4*thin)*(1.-.55*pore)*(.8+.4*drift(p*14.));
        // Butter and melted chocolate soak in around the chips.
        c=mix(c,vec3(.075,.026,.009),.55*smoothstep(.13,.0,chip+.09*(fine-.5)));c*=1.-.6*gap;
        gl_FragColor=vec4(c,high);
      }`
  })
  const scene=new T.Scene(),sheet=new T.Mesh(new T.PlaneGeometry(2,2),paint);sheet.frustumCulled=false;scene.add(sheet)
  renderer.setRenderTarget(target);renderer.render(scene,new T.Camera());renderer.setRenderTarget(null)
  paint.dispose()
  return target.texture
}

// ---- The pieces ----
// A sixth of a tile. position is where its corners sit while the cookie is whole and broken is Rapier's own shape.
const steps=7,rows=3
const wedges=cuts.map((cut,part)=>{
  const whole=[[.18,-.13],corner(part),corner(part+1)],loose=[0,1,2].map(i=>[cut.vertices[3*i],cut.vertices[3*i+2]])
  const data:Record<string,number[]>={position:[],broken:[],normal:[],spot:[],edge:[],face:[]}
  // How far each side is from the corner across from it.
  const tall=[0,1,2].map(i=>{
    const [a,b]=whole[(i+1)%3],[c,d]=whole[(i+2)%3],[x,z]=whole[i]
    return Math.abs((c-a)*(z-b)-(d-b)*(x-a))/Math.hypot(c-a,d-b)
  })
  const put=(w:number[],y:number,n:number[],face:number,edge:number[])=>{
    const at=(p:number[][],i:number)=>w[0]*p[0][i]+w[1]*p[1][i]+w[2]*p[2][i]
    const x=at(whole,0),z=at(whole,1)
    data.position.push(x-cut.x,y,z-cut.z);data.broken.push(at(loose,0),y,at(loose,1))
    data.normal.push(...n);data.spot.push(x,z);data.edge.push(...edge);data.face.push(face)
  }
  for(const top of [true,false])for(let i=0;i<steps;i++)for(let j=0;j<steps-i;j++){
    const corners=[[i,j],[i+1,j],[i,j+1],...(i+j<steps-1?[[i+1,j],[i+1,j+1],[i,j+1]]:[])]
    for(let k=0;k<corners.length;k++){
      const [a,b]=corners[top?k:k-k%3+2-k%3],w=[1-(a+b)/steps,a/steps,b/steps]
      put(w,top?.224:-.224,[0,top?1:-1,0],top?0:3,w.map((v,q)=>v*tall[q]))
    }
  }
  for(let side=0;side<3;side++){
    const [a,b]=whole[side],[c,d]=whole[(side+1)%3],long=Math.hypot(c-a,d-b),n=[(b-d)/-long,0,(a-c)/long]
    for(let i=0;i<steps;i++)for(let j=0;j<rows;j++)for(const [u,v] of [[0,0],[0,1],[1,0],[1,0],[0,1],[1,1]]){
      const t=(i+u)/steps,w=[0,0,0];w[side]=1-t;w[(side+1)%3]=t
      put(w,.224-.448*(j+v)/rows,n,side===1?2:1,[t*long+side*3+part*5,0,0])
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,list] of Object.entries(data))g.setAttribute(name,new T.Float32BufferAttribute(list,list.length/data.face.length))
  return g
})
const shape=`
  attribute vec3 broken,edge;attribute vec2 spot;attribute float face;
  // Where the piece came from: its tile, how far it's turned and how far it has come apart. outer is 1 on the edge of the cookie.
  attribute vec4 rest;attribute float outer;
  uniform sampler2D baked;uniform highp sampler2DArray pieces;
  vec2 turned(vec2 v){float c=cos(rest.z),s=sin(rest.z);return vec2(v.x*c+v.y*s,v.y*c-v.x*s);}
  vec2 back(vec2 v){float c=cos(rest.z),s=sin(rest.z);return vec2(v.x*c-v.y*s,v.y*c+v.x*s);}
  vec2 lean(vec2 p){return (textureLod(pieces,vec3(p/32.,4.),0.).xy*255.-128.)/63.;}
  // Dough doesn't snap along a ruler. Neighbors wander the same way, so a whole cookie has no gaps.
  vec2 wander(vec2 p){return .06*lean(p*1.7)+.034*lean(p*5.3+9.);}
  vec3 placed(out vec2 here){
    here=rest.xy+turned(spot);vec2 off=wander(here);here+=off;
    vec3 p=mix(position,broken,min(1.,rest.w));p.xz+=back(off);
    float up=p.y/.224;
    // The outer tiles make a zigzag. Baking rounds its points off and fills its notches, by a tenth of an ant at most.
    vec2 q=abs(here);float side=max(q.y,.866*q.x+.5*q.y),from=length(here);
    float bake=(.5*(7.1-side)-.5*max(0.,from-8.))*smoothstep(6.3,6.95,side);
    vec2 grown=here*clamp(bake,-.13,.13)/from;here+=grown;p.xz+=back(grown);
    if(face<2.5)p.y+=max(0.,up)*textureLod(baked,here/${wide}.+.5,1.).a;
    // Inside, crumbs have come away. The edge of the cookie curls under.
    if(face>.5&&face<2.5)p.xz*=1.-(outer*(face-1.)>.5?.07*max(0.,-up):.11*(1.-up*up)*textureLod(pieces,vec3(edge.x*.09,p.y*.12,4.),0.).z);
    return p;}`
const shaped=(s:T.WebGLProgramParametersWithUniforms,baked:T.Texture)=>{
  Object.assign(s.uniforms,{baked:{value:baked},pieces})
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+shape)
    .replace('#include <begin_vertex>','vec2 here;vec3 transformed=placed(here);')
}
function dough(baked:T.Texture){
  const m=new T.MeshStandardMaterial({roughness:.9,envMapIntensity:.8})
  m.onBeforeCompile=s=>{
    shaped(s,baked);matte(s,.3)
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vRest,vEdge,vAcross,vAlong;varying vec4 vPiece;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vRest=vec3(here.x,transformed.y,here.y);vEdge=edge;vPiece=vec4(face,rest.w,outer,rest.x*7.+rest.y*3.);
        // Which way the cookie's own x and z point now, for its bumps.
        mat3 tip=normalMatrix*mat3(instanceMatrix);vec2 x_=back(vec2(1.,0.)),z_=back(vec2(0.,1.));
        vAcross=tip*vec3(x_.x,0.,x_.y);vAlong=tip*vec3(z_.x,0.,z_.y);`)
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
      varying vec3 vRest,vEdge,vAcross,vAlong;varying vec4 vPiece;uniform sampler2D baked;${speckle}${bumpy}${heaped}
      float shape=0.;vec2 slope=vec2(0.);`)
    .replace('#include <color_fragment>',`
      vec2 at=vRest.xz/${wide}.+.5;vec4 top=texture2D(baked,at);vec3 c=top.rgb;float open=min(1.,vPiece.y),held=2.-max(1.,vPiece.y);
      vec2 q=vec2(vEdge.x+vPiece.w,vRest.y),qx=dFdx(q),qy=dFdy(q);
      if(vPiece.x<.5){
        const float e=1.5/2048.;
        slope=(vec2(texture2D(baked,at+vec2(e,0.)).a,texture2D(baked,at+vec2(0.,e)).a)-top.a)/(e*${wide}.);
        // The cracks Rapier will break it along. They open from nothing in the last third of a second.
        float near=min(vEdge.x,min(vEdge.y,vEdge.z))+.05*(speckle(vRest.xz*9.)-.5)+.03*(speckle(vRest.xz*23.)-.5);
        float w=.085*open,gap=open>0.?smoothstep(w,w*.35,near)*held:0.,lip=open>0.?smoothstep(w*2.4,w,near)*(1.-gap)*(.4+.6*held):0.;
        c=mix(c,vec3(.62,.37,.15),.65*lip);c=mix(c,vec3(.03,.012,.005),gap);shape-=.05*gap;
      }else if(vPiece.x<2.5){
        float down=.5-vRest.y/.448,rough=speckle(q*vec2(5.,9.));
        if(vPiece.x>1.5&&vPiece.z>.5){
          // Baked right through at the edge.
          c=mix(c,vec3(.12,.042,.012),smoothstep(.2,1.,down))*(.7+.6*rough);shape+=.03*rough;
        }else{
          // Broken open: soft crumb full of air, a thin crust above and below, and chocolate that was cut through.
          vec4 air=heaped(q*vec2(6.,9.),0.,qx*vec2(6.,9.),qy*vec2(6.,9.)),grain=heaped(q*vec2(13.,17.)+5.,0.,qx*vec2(13.,17.),qy*vec2(13.,17.));
          float hole=smoothstep(.45,.85,air.z)*step(air.w,.4);
          c=mix(vec3(.68,.39,.15),vec3(.30,.13,.035),hole)*(.75+.35*grain.z)*(.75+.5*rough);shape+=.012*grain.z-.03*hole;
          c=mix(c,vec3(.21,.078,.02),max(smoothstep(.13,.03,down+.05*rough),smoothstep(.84,.97,down)));
          float melt=smoothstep(.76,.8,speckle(q*vec2(2.2,2.8)+3.)+.05*rough)*step(.1,down)*step(down,.93);
          c=mix(c,vec3(.045,.016,.007),melt);
        }
      }else c=vec3(.19,.07,.02)*(.6+.8*speckle(vRest.xz*4.))*(.8+.4*speckle(vRest.xz*21.));
      diffuseColor.rgb=c;`)
    .replace('#include <normal_fragment_maps>',`
      if(vPiece.x>.5&&vPiece.x<2.5)normal=normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      normal=normalize(normal-slope.x*vAcross-slope.y*vAlong);
      normal=bumpy(-vViewPosition,normal,shape,1.);`)
  }
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=s=>shaped(s,baked)
  return {m,depth}
}
// Rapier turns each cut by a whole sixth, the same way every time. See fracture.ts.
const turn=(s:Arena,i:number)=>Math.floor(random({seed:s.seed^Math.imul(i+1,7919)^s.tiles[i].breaks})*6)

const chocolate=stony('chocolate',5,1,.7,1.25,.02,{color:'#351c0e',roughness:.38})
const bits=9
export function cookieView(scene:T.Scene) {
  const {m,depth}=dough(bake()),n=pattern.length
  const add=<G extends T.InstancedMesh>(mesh:G)=>{
    mesh.castShadow=mesh.receiveShadow=true;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);return mesh
  }
  const parts=wedges.map(g=>{
    const rest=new T.InstancedBufferAttribute(new Float32Array(n*4),4),outer=new T.InstancedBufferAttribute(new Float32Array(n),1)
    g.setAttribute('rest',rest);g.setAttribute('outer',outer)
    const mesh=add(new T.InstancedMesh(g,m,n));mesh.customDepthMaterial=depth
    return {mesh,rest,outer}
  })
  const r=stream(77),lumps=[1,2,3].map(k=>lump(3,50+k,.42,3).scale(1,.42,1)),shapes=chips.map(()=>pick(r,[0,1,2]))
  const sweets=lumps.map((g,k)=>add(new T.InstancedMesh(g,chocolate,shapes.filter(q=>q===k).length)))
  // Where each chip lies in the dough, before anything has moved.
  const seats=chips.map(c=>new T.Matrix4().compose(new T.Vector3(c.x,.03+.04*r()-.36*c.r+.03,c.z),
    new T.Quaternion().setFromEuler(new T.Euler(.2*(r()-.5),r()*6,.2*(r()-.5))),new T.Vector3(c.r*(.95+.2*r()),c.r,c.r*(.9+.15*r()))))
  const crumbs=add(new T.InstancedMesh(lump(1,61,.6,2),stony('crumbs',3,1,.55,1.35,.02),n*bits))
  const tones=['#b9803c','#9c6227','#7b4617','#cd9a56','#3a1b0e'],own=Array.from({length:n*bits},()=>[r(),r(),r(),r(),r()])
  own.forEach((_,i)=>crumbs.setColorAt(i,tint.set(pick(r,tones))))
  const shade=smudges(scene,n*6,soil+.03)
  const pose=new T.Matrix4(),home=new T.Matrix4(),point=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0),unit=new T.Vector3(1,1,1),e=new T.Euler()
  const hide=new T.Matrix4().makeScale(0,0,0)
  return (s:Arena)=>{
    // Chunks come six at a time, in the order their tiles gave way.
    const loose=new Int16Array(n).fill(-1),chunks=s.chunks??[]
    s.tiles.map((_,i)=>i).filter(i=>s.tiles[i].breaks).sort((a,b)=>s.tiles[a].breaks-s.tiles[b].breaks||a-b)
      .slice(0,chunks.length/6).forEach((i,k)=>{loose[i]=k*6})
    let left=0,crumb=0
    shade.clear();sweets.forEach(g=>g.count=0)
    s.tiles.forEach((t,i)=>{
      const age=t.breaks?s.tick-t.breaks:-99,cut=t.breaks?turn(s,i):0,yaw=cut*sixth,first=loose[i]
      const open=first>=0?2:age>-warning?.25+.75*Math.min(1,1+age/warning):0
      const rising=t.restored?Math.max(0,1-(s.tick-t.restored)/9):0,c=Math.cos(yaw),n=Math.sin(yaw)
      if(first<0)left++
      const poses=cuts.map((w,k)=>{
        const x=t.x+w.x*c+w.z*n,z=t.y+w.z*c-w.x*n
        home.compose(point.set(x,-.229,z),q.setFromAxisAngle(up,yaw),unit)
        if(first>=0){
          const [,a,b,d,qx,qy,qz,qw]=chunks[first+k]
          pose.compose(point.set(a,b,d),q.set(qx,qy,qz,qw).normalize(),unit)
          shade.add(a,d,.72,.62*Math.min(1,Math.max(0,(-2.3-b)/1.2)))
        }else pose.copy(home).setPosition(x,-.229-1.4*rising*rising+(open?.035*Math.sin(age*1.9+k):0),z)
        const p=parts[k]
        p.mesh.setMatrixAt(i,pose);p.rest.setXYZW(i,t.x,t.y,yaw,open);p.outer.setX(i,+outside[i][(k+cut)%6])
        return pose.clone().multiply(home.invert())
      })
      chips.forEach((chip,j)=>{
        if(chip.tile!==i)return
        // A chip goes with the piece its middle is in.
        const x=chip.x-t.x,z=chip.z-t.y,a=x*c-z*n,b=z*c+x*n
        let k=0,best=-9
        cuts.forEach((_,w)=>{
          const [ax,az]=corner(w),[bx,bz]=corner(w+1),side=(px:number,pz:number,qx:number,qz:number)=>(qx-px)*(b-pz)-(qz-pz)*(a-px)
          const inside=Math.min(-side(.18,-.13,ax,az),-side(bx,bz,.18,-.13))
          if(inside>best){best=inside;k=w}
        })
        const g=sweets[shapes[j]]
        g.setMatrixAt(g.count++,pose.copy(poses[k]).multiply(seats[j]))
      })
      // Crumbs jump from the cracks, then fall with the piece and stay where they land.
      for(let j=0;j<bits;j++){
        const [a,b,d,f,h]=own[i*bits+j],since=age+warning*(.75-.6*d)
        if(since<0||!t.breaks){crumbs.setMatrixAt(crumb++,hide);continue}
        const fall=Math.max(0,age)/60,hop=Math.min(1,since/9),rise=1.5+3*f,land=(rise+Math.sqrt(rise*rise+64*(-soil-.04)))/32,time=Math.min(fall,land)
        const angle=a*6.28,reach=.15+.62*b+(1+2.2*h)*time,size=(.03+.06*f*f)*hop
        const y=age<0?.03+.16*Math.sin(Math.PI*hop):.04+rise*time-16*time*time
        q.setFromEuler(e.set(a*9+time*14,b*9,d*9+time*11))
        crumbs.setMatrixAt(crumb++,pose.compose(point.set(t.x+Math.sin(angle)*reach,y,t.y+Math.cos(angle)*reach),q,unit.setScalar(size)))
        unit.setScalar(1)
      }
    })
    for(const p of parts){p.mesh.instanceMatrix.needsUpdate=p.rest.needsUpdate=p.outer.needsUpdate=true}
    for(const g of [...sweets,crumbs])g.instanceMatrix.needsUpdate=true
    shade.flush()
    cleared.value.set(8.3*Math.sqrt(left/n),.9*Math.min(1,left/30))
  }
}

export default {create:cookieView,steer:true,verb:'Lunge',elevation:.87,distance:23,at:-.76,levels:[0]}
