import { species as catalog, speciesKeys } from '../sim/species.ts'
import * as T from 'three'
import type { Batch } from './art.ts'
import { random } from '../sim/random.ts'

// Ants built from code. Local +z points forward, y is up and the ground is y = 0.
// Each body part is one shape drawn with instancing, so a crowd costs the same draw calls as one ant.
type V=[number,number,number]
const {abs,cos,exp,floor:down,hypot,max,min,sin,sqrt}=Math,PI=Math.PI
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const clamp=(x:number,a=0,b=1)=>max(a,min(b,x))
const ramp=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
const bell=(x:number,w:number)=>exp(-x*x/(w*w))
const lerp=(a:V,b:V,t:number):V=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
const unit=([x,y,z]:V):V=>{const d=hypot(x,y,z)||1;return [x/d,y/d,z/d]}
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]

// ---- Species ----
// Every species has its own build as well as its own color, so its outline alone tells you which it is.
interface Species {
  key:string;name:string;color:string
  tint:string[]                    // in the order of Kind: head, thorax, abdomen, legs, jaws, antennae, joints, hairs
  shine:V;down:string;glow:string  // reflections, the fur that lights up at the edges, light coming through thin shell
  vivid:V;edge:V                   // body color and outline light as the ant gets small on screen
  size:number;head:V;chest:V       // overall size, then width, height and length of the head and thorax
  tail:[number,number,number,number];cock:number;sting:number // abdomen width, length, front and back curve; how high it is held; stinger
  leg:number;reach:number;tall:number;thick:number;feeler:number;jaw:number
  hair:V                           // standing hairs: how many, how long, how thick
}
const colonies:Species[]=[
  {key:'fire',...catalog.fire,
    tint:['#6a1f0b','#5c1a09','#4a1007','#4c1b0b','#140807','#561f0d','#6a361d','#e0b080'],shine:[.085,.06,.048],down:'#c79a74',glow:'#ff6a2c',vivid:[.34,.018,.01],edge:[1,.3,.12],
    size:1.06,head:[1.06,1.04,.98],chest:[1.1,1.06,.82],tail:[.285,.7,.68,.74],cock:.36,sting:.34,leg:.9,reach:.92,tall:-.03,thick:1.12,feeler:.82,jaw:1.1,hair:[1,1.45,1.5]},
  {key:'blue',...catalog.blue,
    tint:['#060e18','#060d17','#050c16','#0a0f16','#0a0b0e','#0c1219','#252b30','#aeb8b8'],shine:[.03,.12,.26],down:'#6d8ea6',glow:'#3a5a70',vivid:[.01,.08,.3],edge:[.25,.62,1],
    size:1,head:[.8,.88,1.12],chest:[.76,.88,1.3],tail:[.2,.95,.8,.7],cock:-.03,sting:0,leg:1.22,reach:1.2,tall:.09,thick:.78,feeler:1.3,jaw:.85,hair:[.06,.8,1]},
  {key:'honeypot',...catalog.honeypot,
    tint:['#a06a24','#93601f','#5a2f0e','#94662a','#3a1c0e','#9a6d33','#a87c44','#f2dcae'],shine:[.09,.08,.066],down:'#e8c890',glow:'#ff9a2c',vivid:[.56,.27,.055],edge:[1,.72,.26],
    size:1,head:[.9,.92,.88],chest:[.84,.86,.8],tail:[.5,1.02,.96,.52],cock:.2,sting:0,leg:.84,reach:1.02,tall:-.02,thick:.95,feeler:.86,jaw:.72,hair:[.6,1,1]},
  {key:'bullet',...catalog.bullet,
    tint:['#0b080d','#0a070c','#09060b','#0d080b','#160909','#120c10','#3a2420','#b99a78'],shine:[.066,.05,.094],down:'#8a7f80',glow:'#7a2a18',vivid:[.045,.018,.1],edge:[.68,.36,1],
    size:1.16,head:[1.24,1.12,1.04],chest:[1.2,1.14,1.02],tail:[.31,1,.72,.7],cock:-.12,sting:.3,leg:1.04,reach:1.08,tall:.05,thick:1.6,feeler:1,jaw:1.5,hair:[1,.75,1.2]},
  {key:'wild',name:'Wild ant',color:'#cdad80',
    tint:['#24170f','#20140c','#150d09','#2c1b10','#170c08','#38241a','#5a3e28','#c8a878'],shine:[.08,.074,.07],down:'#b09a7c',glow:'#a04a18',vivid:[.075,.045,.026],edge:[.7,.55,.4],
    size:1,head:[1,1,1],chest:[1,1,1],tail:[.272,.8,.74,.7],cock:-.1,sting:0,leg:1,reach:1,tall:0,thick:1,feeler:1,jaw:1,hair:[1,1,1]},
  {key:'weaver',...catalog.weaver,
    tint:['#5c6a18','#55631a','#3c5a16','#5e6a22','#4a2a10','#6a7030','#8a8a48','#dce6b0'],shine:[.08,.09,.06],down:'#c8d890',glow:'#a8e04a',vivid:[.2,.33,.035],edge:[.62,1,.28],
    size:1,head:[.9,.9,.86],chest:[.62,.8,1.16],tail:[.24,.6,.94,.56],cock:1.15,sting:0,leg:1.5,reach:1.48,tall:.2,thick:.66,feeler:1.75,jaw:.9,hair:[.15,.7,1]},
  {key:'silver',...catalog.silver,
    tint:['#4a4643','#4c4845','#3e3a38','#1c1512','#1a1210','#2a201b','#4a3a30','#f4f6f8'],shine:[.24,.25,.27],down:'#e8eef4',glow:'#8a8078',vivid:[.44,.46,.48],edge:[.86,.93,1],
    size:.98,head:[.94,1,.92],chest:[.86,1,.94],tail:[.27,.62,.86,.6],cock:.3,sting:0,leg:1.36,reach:1.02,tall:.46,thick:.8,feeler:1,jaw:.8,hair:[4,.42,1.1]}
]
// The six a player can pick, for menus. Wild ants belong to nobody.
export const species=speciesKeys.map(key=>({key,name:catalog[key].name,color:catalog[key].color}))
// Callers may still use the old numbers 0 to 4.
const byId=new Map(colonies.flatMap((c,i):[string,number][]=>i<5?[[c.key,i],[String(i),i]]:[[c.key,i]]))
const Kind={head:0,thorax:1,plate:2,leg:3,jaw:4,feeler:5,joint:6,hair:7,eye:8,leaf:9,bark:10}
// Kind, baked shade, how much light gets through, then two coordinates for patterns.
type Paint=[number,number?,number?,number?,number?]

// ---- Shapes ----
class Form {
  pos:number[]=[]; nor:number[]=[]; uv:number[]=[]; skin:number[]=[]; index:number[]=[]
  rng={seed:4127}
  r(){return random(this.rng)}
  // A skin over rings of points, closed at both ends. Returns its range of triangles, so hairs can grow on it.
  wrap(rings:V[][],paint:(p:V,n:V,i:number,j:number)=>Paint,normal?:(p:V)=>V){
    const base=this.pos.length/3,n=rings[0].length,m=rings.length,p=rings.flat(),tri:number[]=[]
    for(const r of [rings[0],rings[m-1]])p.push(r.reduce<V>((a,q)=>[a[0]+q[0]/n,a[1]+q[1]/n,a[2]+q[2]/n],[0,0,0]))
    for(let i=0;i<n;i++){
      const o=(i+1)%n
      for(let j=0;j<m-1;j++)tri.push(j*n+i,j*n+o,j*n+n+i,j*n+o,j*n+n+o,j*n+n+i)
      tri.push(m*n,o,i,m*n+1,(m-1)*n+i,(m-1)*n+o)
    }
    let volume=0
    const face=p.map(():V=>[0,0,0])
    for(let t=0;t<tri.length;t+=3){
      const [a,b,c]=[p[tri[t]],p[tri[t+1]],p[tri[t+2]]]
      const f=cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[c[0]-a[0],c[1]-a[1],c[2]-a[2]])
      volume+=f[0]*a[0]+f[1]*a[1]+f[2]*a[2]
      for(let k=0;k<3;k++){const v=face[tri[t+k]];v[0]+=f[0];v[1]+=f[1];v[2]+=f[2]}
    }
    const turn=volume<0,from=this.index.length
    p.forEach((q,v)=>{
      const f=unit(face[v]),o=normal?normal(q):turn?[-f[0],-f[1],-f[2]] as V:f
      const i=v<m*n?v%n:0,j=v<m*n?down(v/n):v===m*n?0:m-1
      const [kind,shade=1,thin=0,a=0,b=0]=paint(q,o,i,j)
      this.pos.push(...q);this.nor.push(...o);this.uv.push(a,b);this.skin.push(kind,shade,thin)
    })
    for(let t=0;t<tri.length;t+=3)this.index.push(base+tri[t],base+tri[t+(turn?2:1)],base+tri[t+(turn?1:2)])
    return [from,this.index.length]
  }
  // A round limb along a path.
  limb(path:V[],radius:number[],sides:number,paint:(p:V,n:V,i:number,j:number)=>Paint,flat=1,edge=0){
    let up:V=[0,1,0]
    return this.wrap(path.map((p,j)=>{
      const d=unit(path[min(j+1,path.length-1)].map((q,k)=>q-path[max(j-1,0)][k]) as V)
      const x=unit(cross(up,d));up=cross(d,x)
      return Array.from({length:sides},(_,i):V=>{
        const a=2*PI*i/sides,w=radius[j]*(1-edge*cos(4*a)),s=sin(a)*w*flat,c=cos(a)*w
        return [p[0]+x[0]*s+up[0]*c,p[1]+x[1]*s+up[1]*c,p[2]+x[2]*s+up[2]*c]
      })
    }),paint)
  }
  // A tapering hair, spine or claw that bends toward `bend`.
  spike(p:V,d:V,length:number,r:number,bend:V=[0,0,0],kind=Kind.hair,steps=2,sides=3){
    d=unit(d)
    const x=unit(cross(abs(d[1])<.9?[0,1,0]:[1,0,0],d)),y=cross(d,x),base=this.pos.length/3
    for(let j=0;j<=steps;j++){
      const t=j/steps,w=r*(1-t)**.7
      for(let i=0;i<(j<steps?sides:1);i++){
        const a=2*PI*i/sides,n:V=[x[0]*cos(a)+y[0]*sin(a),x[1]*cos(a)+y[1]*sin(a),x[2]*cos(a)+y[2]*sin(a)]
        for(let k=0;k<3;k++)this.pos.push(p[k]+d[k]*length*t+bend[k]*length*t*t+n[k]*w)
        this.nor.push(...(j<steps?n:d));this.uv.push(0,t);this.skin.push(kind,mix(.5,1,t),kind===Kind.hair?.6:.3)
        if(j===steps)break
        const a0=base+j*sides+i,a1=base+j*sides+(i+1)%sides
        if(j<steps-1)this.index.push(a0,a1,a0+sides,a1,a1+sides,a0+sides)
        else this.index.push(a0,a1,base+steps*sides)
      }
    }
  }
  // Hairs scattered over a skin. `grow` returns length and direction, or nothing to leave a bald patch.
  hairs([from,to]:number[],count:number,r:number,grow:(p:V,n:V)=>[number,V]|void,steps=2){
    const at=(v:number,a:number[]):V=>[a[v*3],a[v*3+1],a[v*3+2]],area=[0]
    for(let t=from;t<to;t+=3){
      const [a,b,c]=[0,1,2].map(k=>at(this.index[t+k],this.pos))
      area.push(area[area.length-1]+hypot(...cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[c[0]-a[0],c[1]-a[1],c[2]-a[2]])))
    }
    for(let h=0,tries=0;h<count&&tries<count*12;tries++){
      const want=this.r()*area[area.length-1]
      let lo=0,hi=area.length-1
      while(hi-lo>1){const m=(lo+hi)>>1;if(area[m]<=want)lo=m;else hi=m}
      const v=[0,1,2].map(k=>this.index[from+lo*3+k])
      let e=this.r(),g=this.r();if(e+g>1){e=1-e;g=1-g}
      const blend=(a:number[]):V=>{const [p,q,s]=v.map(i=>at(i,a));return [0,1,2].map(k=>p[k]+(q[k]-p[k])*e+(s[k]-p[k])*g) as V}
      const p=blend(this.pos),n=unit(blend(this.nor)),hair=grow(p,n)
      if(!hair)continue
      h++
      const [length,d]=hair
      this.spike([p[0]-n[0]*.003,p[1]-n[1]*.003,p[2]-n[2]*.003],d,length*(.7+.6*this.r()),r,[-n[0]*.15,-.12-n[1]*.1,-.2],Kind.hair,steps)
    }
  }
  done(){
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setAttribute('skin',new T.Float32BufferAttribute(this.skin,3))
    g.setIndex(this.index)
    return g
  }
}
// The body is modeled as fields, below zero inside. Soft unions melt lumps together, bells carve grooves.
type Field=(p:V)=>number
const egg=(p:V,c:V,r:V)=>{
  const x=p[0]-c[0],y=p[1]-c[1],z=p[2]-c[2]
  const a=hypot(x/r[0],y/r[1],z/r[2]),b=hypot(x/r[0]**2,y/r[1]**2,z/r[2]**2)
  return b?a*(a-1)/b:-min(...r)
}
const rod=(p:V,a:V,b:V,r:number)=>{
  const d=b.map((q,k)=>q-a[k]),t=clamp(d.reduce((s,q,k)=>s+q*(p[k]-a[k]),0)/d.reduce((s,q)=>s+q*q,0))
  return hypot(...d.map((q,k)=>p[k]-a[k]-q*t))-r
}
const melt=(a:number,b:number,k:number)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k/4}
const slope=(f:Field,e:number)=>([x,y,z]:V)=>unit([f([x+e,y,z])-f([x-e,y,z]),f([x,y+e,z])-f([x,y-e,z]),f([x,y,z+e])-f([x,y,z-e])])
function hit(f:Field,o:V,d:V,reach=.7):V{
  let a=0,b=reach
  for(let i=0;i<20;i++){const m=(a+b)/2;if(f([o[0]+d[0]*m,o[1]+d[1]*m,o[2]+d[2]*m])<0)a=m;else b=m}
  return [o[0]+d[0]*a,o[1]+d[1]*a,o[2]+d[2]*a]
}
// Rays from a spine out to the surface give clean, even rings.
function cast(f:Field,a:V,b:V,sides:number,rows:number,cap=.25){
  const front=unit([a[0]-b[0],a[1]-b[1],a[2]-b[2]]),up=cross(front,[1,0,0]),rings:V[][]=[]
  for(let j=1;j<rows;j++){
    const v=j/rows,e=PI*(v<cap?v/cap/2:v>1-cap?1-(1-v)/cap/2:.5),o=lerp(a,b,clamp((v-cap)/(1-2*cap)))
    rings.push(Array.from({length:sides},(_,i)=>{
      const t=2*PI*i/sides,s=sin(e)*cos(t)
      return hit(f,o,[sin(e)*sin(t),front[1]*cos(e)+up[1]*s,front[2]*cos(e)+up[2]*s])
    }))
  }
  return rings
}

// Head: jaws point to +z, the face looks up +y. major runs from 0 (worker) to 1 (soldier).
const bulk=(major:number)=>1+.45*major
const headField=(major:number):Field=>([X,y,z])=>{
  const x=abs(X),g=bulk(major)
  const a=.198*g*(1-.4*ramp(-.03,.21,z)-.1*ramp(-.08,-.27,z)),b=(y>0?.15*(1-.58*ramp(-.04,.2,z)):.115*(1-.45*ramp(.0,.2,z)))*(1+.32*major)
  const c=z<0?(.2+.04*ramp(.01,.15,x))*(1+.42*major*ramp(0,.12,x)):.21,n=z>0?2.9:2.5
  let d=(((x/a)**n+(abs(y)/b)**2.4+(abs(z)/c)**n)**.4-1)*.15
  if(y>0){
    // The shield above the jaws: a flat plate edged by a fine seam that runs between the antennae.
    const seam=z-.108-.55*max(0,x-.05),sock=hypot(x-socket[0],z-socket[1])
    d+=.007*bell(seam,.007)*ramp(.14,.1,x)-.005*ramp(0,.02,seam)*bell(x,.09)-.002*ramp(.01,.03,seam)*bell(x,.012)
    d+=.017*bell(sock,.018)-.006*bell(sock-.029,.01)
    d-=.005*bell(x-.046-.2*(.08-z),.011)*ramp(-.09,-.03,z)*ramp(.1,.06,z)
    d+=.004*bell(x,.009)*ramp(-.17,-.1,z)*ramp(.07,.0,z)
  }
  return d
}
const socket=[.07,.082]
const rings=new Map<string,V[][]>()
function shared(name:string,make:()=>V[][]){
  let r=rings.get(name)
  if(!r)rings.set(name,r=make())
  return r
}
const eyeAt=(major:number)=>hit(headField(major),[0,.066,-.055-.02*major],[1,0,0])
function head(q:number,major:number,[many,long,wide]:V){
  const f=new Form(),field=headField(major),grow=1+.3*major
  const body=f.wrap(shared('head'+major+q,()=>cast(field,[0,0,.05],[0,0,-.07],q?72:22,q?60:16,.36)),p=>[Kind.head,
    mix(.5,1,ramp(-.13,.03,p[1]))*(1-.6*bell(hypot(abs(p[0])-socket[0],p[2]-socket[1]),.02)*ramp(0,.08,p[1]))*mix(1,.4,ramp(.04,-.2,p[2])*ramp(.02,.12,p[1])*(1-.6*ramp(.05,.16,abs(p[0])))),.08+.12*ramp(.08,.2,p[2])],slope(field,q?.0035:.012))
  const e=eyeAt(major),w=q?26:8,h=q?14:5
  for(const s of [-1,1]){
    f.wrap(Array.from({length:h-1},(_,j)=>Array.from({length:w},(_,i):V=>{
      const t=PI*(j+1)/h,a=2*PI*i/w
      return [s*(e[0]-.009+.026*cos(t)),e[1]+.038*sin(t)*cos(a),e[2]+.049*sin(t)*sin(a)]
    })),(p,n,i,j)=>{const t=(j+1)/h*2.1,a=2*PI*i/w;return [Kind.eye,1,0,t*cos(a),t*sin(a)*1.25]})
    if(q)for(let i=0;i<2;i++) // mouth feelers
      f.limb([[s*.05,-.07,.17],[s*(.075+i*.02),-.115,.2],[s*(.07+i*.03),-.15,.235-i*.05]],[.007,.006,.003],5,()=>[Kind.feeler,.8,.4])
  }
  if(q&&many>.1)f.hairs(body,520,.0009,(p,n)=>n[1]>-.4?[.017,[n[0]*.3-p[0]*1.2,n[1]*.3,n[2]*.3+.9]]:undefined,1)
  f.hairs(body,(q?130:16)*many,(q?.0013:.005)*wide,(p,n)=>{
    if(n[1]>.1||p[2]<-.1||p[2]>.14)return [.058*grow*long,[n[0],n[1]+.15,n[2]+.25]]
  },q?2:1)
  return f.done()
}
// Jaw: hinged at the origin, teeth toward -x. It is the same above and below, so half a roll makes the other side.
function jaw(q:number){
  const f=new Form(),rows=q?64:13,sides=q?26:6,teeth=q?6:3
  const bend=(a:V,b:V,c:V,t:number)=>lerp(lerp(a,b,t),lerp(b,c,t),t)
  const body=f.wrap(Array.from({length:rows},(_,j)=>{
    const t=j/(rows-1),o=bend([.052,0,-.02],[.125,0,.15],[-.085,0,.255],t),i=bend([-.05,0,0],[-.03,0,.07],[-.1,0,.246],t)
    const s=clamp((t-.3)/.7)*teeth,bite=t>.3?(s%1)**1.6*(1-s%1>.12?1:(1-s%1)/.12)*mix(.022,.034,t):0
    const thick=mix(.046,.012,t**.8)
    return Array.from({length:sides},(_,k):V=>{
      const a=k/sides*2,w=a<=1?a:2-a,side=a<=1?1:-1,y=w<.28?sqrt(1-((.28-w)/.28)**2):1-.9*((w-.28)/.72)
      return [mix(o[0],i[0],w)-bite*w**5,side*thick*y,mix(o[2],i[2],w)+bite*.3*w**5]
    })
  }),(p,n,i,j)=>[Kind.jaw,mix(1.5,.6,ramp(.1,.9,j/rows)),.35,1-abs(1-i/sides*2),j/rows])
  if(q)f.hairs(body,26,.002,(p,n)=>n[0]>.1||p[2]<.12?[.035,[n[0]+.2,n[1],n[2]+.7]]:undefined)
  return f.done()
}
const thoraxField:Field=([X,y,z])=>{
  const x=abs(X),p:V=[x,y,z]
  let d=egg(p,[0,.548,.22],[.148,.128,.175])
  d=melt(d,egg(p,[0,.555,.04],[.112,.098,.14]),.045)
  d=melt(d,egg(p,[0,.478,-.17],[.108,.118,.18]),.05)
  d=melt(d,egg(p,[.052,.43,.04],[.08,.115,.27]),.05)
  d=melt(d,egg(p,[.085,.41,-.24],[.045,.05,.08]),.03)
  d=melt(d,rod(p,[0,.5,.34],[0,.515,.5],.048),.05)
  const top=ramp(.47,.53,y)
  d+=.017*bell(z-.105-(.56-y)*.35,.011)*ramp(.42,.5,y)+.03*bell(z+.068,.022)*top
  d+=.012*bell(z-.15+(y-.46)*1.3,.012)*(1-top)*ramp(.05,.1,x)+.01*bell(z+.075-(y-.46)*.5,.012)*(1-top)*ramp(.05,.09,x)
  d+=.008*bell(y-.44-.12*z,.009)*ramp(.07,.11,x)*ramp(.1,.02,z)*ramp(-.22,-.16,z)
  return d+.012*bell(hypot(y-.5,z+.19),.013)*ramp(.05,.09,x)
}
// Bullet ants wear a stepped shield: three thick plates with deep gaps, and a blunt horn on each shoulder.
const armorField:Field=([X,y,z])=>{
  const x=abs(X),p:V=[x,y,z]
  let d=thoraxField(p)
  d=melt(d,egg(p,[0,.6,.2],[.168,.095,.165]),.02)
  d=melt(d,egg(p,[0,.585,-.02],[.14,.085,.12]),.016)
  d=melt(d,egg(p,[0,.53,-.22],[.13,.09,.13]),.016)
  return melt(d,rod(p,[.1,.6,.26],[.185,.665,.3],.022),.05)
}
// The waist has one upright node: two on fire ants, a thick block on bullet ants, a long low one on weavers.
const waistField=(who:number):Field=>p=>{
  const d=rod(p,[0,.42,-.3],[0,.43,-.64],who===3?.042:.032)
  if(who===0)return melt(melt(d,egg(p,[0,.485,-.43],[.062,.085,.046]),.03),egg(p,[0,.47,-.555],[.078,.068,.05]),.02)
  if(who===3)return melt(d,egg(p,[0,.51,-.47],[.1,.15,.07]),.03)
  if(who===5)return melt(d,egg(p,[0,.44,-.46],[.05,.052,.09]),.03)
  return melt(d,egg(p,[0,.485,-.475],[.082,.115,.04]),.04)
}
const hips:V[]=[[.135,.315,-.2],[.15,.31,.05],[.14,.315,.27]]
function thorax(q:number,who:number,champion:boolean){
  const f=new Form(),field=who===3?armorField:thoraxField,[many,long,wide]=colonies[who].hair
  const body=f.wrap(shared('thorax'+(who===3)+q,()=>cast(field,[0,.5,.4],[0,.46,-.24],q?64:18,q?84:20,.14)),(p,n)=>
    [Kind.thorax,mix(.35,1,ramp(.3,.52,p[1]))*(1-.5*bell(p[2]+.068,.03))*(1-.35*bell(p[2]-.105-(.56-p[1])*.35,.018)),.1],slope(field,q?.0035:.012))
  const waist=waistField(who)
  const node=f.wrap(cast(waist,[0,.425,-.33],[0,.432,-.61],q?30:10,q?44:12,.1),p=>[Kind.thorax,mix(.4,1,ramp(.38,.5,p[1])),.3],slope(waist,.005))
  hips.forEach((h,i)=>{
    for(const s of [-1,1]){
      const from:V=[s*.07,.43,h[2]+[.05,.02,-.02][i]],to:V=[s*h[0],h[1],h[2]]
      f.limb([0,.2,.45,.7,.9,1].map(t=>lerp(from,to,t)),[.05,.06,.058,.046,.034,.02].map(r=>r*(i===2?1.1:1)),q?14:6,p=>[Kind.thorax,mix(.75,.4,ramp(.3,.42,p[1])),.2])
    }
  })
  if(champion)for(const s of [-1,1]){ // a champion's spines, on the shoulders and above the waist
    if(who!==3)f.spike([s*.1,.6,.29],[s*.9,.8,.35],.22,.026,[s*.1,.2,.2],Kind.thorax,q?7:2,q?10:4)
    if(who===0||who===3)f.spike([s*.055,.545,-.27],[s*.55,1,-.4],.31,.028,[s*.1,.35,0],Kind.thorax,q?7:2,q?10:4)
  }
  if(q&&many>.1)f.hairs(body,420,.0009,(p,n)=>n[1]>-.2?[.018,[n[0]*.3,n[1]*.3,n[2]*.3-.9]]:undefined,1)
  f.hairs(body,(q?60:12)*many,(q?.0019:.005)*wide,(p,n)=>n[1]>.35?[.062*long,[n[0],n[1],n[2]-.15]]:undefined,q?2:1)
  if(q)f.hairs(node,22*many,.0021,(p,n)=>p[1]>.48?[.05*long,[n[0],n[1]+.3,n[2]-.3]]:undefined)
  return f.done()
}
// Abdomen: overlapping plates, each one flaring over the next. It hangs from the origin toward -z.
function abdomen(q:number,who:number){
  const f=new Form(),sides=q?60:20,edges=[0,.33,.55,.74,.89,1],[size,long,front,blunt]=colonies[who].tail,{hair:[many,tall,wide],sting}=colonies[who]
  const steps=q?[0,.06,.18,.34,.5,.66,.8,.9,.96,.99,1]:[0,.3,.7,1]
  const rings:V[][]=[],where:number[]=[]
  for(let j=0;j<5;j++)for(const s of steps){
    if(!j&&!s)continue
    const t=mix(edges[j],edges[j+1],s),flare=.022*s**2.2-(s===0&&j?.004:0)
    if(t>=.998)continue
    const r=size*(sin(PI*t**front)**blunt+flare*(1-t*.5))
    rings.push(Array.from({length:sides},(_,i):V=>{
      const a=2*PI*i/sides,c=cos(a)
      return [r*sin(a)*1.02,(c>0?r*c:r*c*.86)+.05*sin(PI*t)-.1*t*t+.006,-long*t]
    }))
    where.push(j+s*.999)
  }
  const body=f.wrap(rings,(p,n,i,j)=>{
    const s=where[j]%1
    return [Kind.plate,(1-.5*bell(s,.07)*(where[j]>1?1:.4))*mix(.6,1,ramp(-.8,.2,n[1]))*mix(.4,1,ramp(0,.12,-p[2])),s>.95?.4:.1,cos(2*PI*i/sides),where[j]]
  })
  const last=(z:number)=>{let j=0;while(j<4&&-z/long>edges[j+1])j++;return (-z/long-edges[j])/(edges[j+1]-edges[j])}
  if(q&&many>.1)f.hairs(body,800,.001,(p,n)=>[.024,[n[0]*.22,n[1]*.22,n[2]*.22-1]],1)
  f.hairs(body,(q?230:30)*many,(q?.0015:.0055)*wide,(p,n)=>{
    const s=last(p[2]),row=s>.72&&s<.95
    if(row||f.r()<.2*many)return [(row?.09:.06)*tall,[n[0],n[1]+.1,n[2]-.75]]
  },q?2:1)
  if(sting)f.spike([0,-.09,-long+.03],[0,.05,-1],sting,.026,[0,.28,0],Kind.jaw,q?8:3,q?10:5)
  return f.done()
}
// Limbs run along +z with the outer side up +y.
const femurLength=.5,tibiaLength=.5,tarsusLength=.3,scapeLength=.36,whipLength=.52
function femur(q:number){
  const f=new Form(),t=q?[0,.03,.07,.1,.13,.2,.32,.46,.6,.74,.86,.94,.98,1]:[0,.09,.3,.7,1]
  const r=q?[.011,.02,.02,.012,.016,.026,.033,.032,.026,.021,.017,.018,.015,.009]:[.014,.018,.037,.027,.016]
  const body=f.limb(t.map(v=>[0,.022*sin(PI*v),v*femurLength]),r,q?14:6,(p,n,i,j)=>[t[j]<.05?Kind.joint:Kind.leg,mix(1.25,.8,ramp(.08,.4,t[j]))*mix(1,1.25,ramp(.8,.95,t[j]))*(1-.5*ramp(.95,1,t[j])),.3],.82,.07)
  if(q)f.hairs(body,110,.0011,(p,n)=>p[2]>.06?[.022,[n[0]*.45,n[1]*.45,.9]]:undefined,1)
  return f.done()
}
function tibia(q:number){
  const f=new Form(),t=q?[0,.02,.05,.1,.2,.4,.6,.8,.93,.98,1]:[0,.3,.8,1]
  const r=q?[.01,.017,.016,.0115,.0145,.0185,.019,.0175,.0165,.0145,.009]:[.017,.021,.02,.014]
  const body=f.limb(t.map(v=>[0,.014*sin(PI*v),v*tibiaLength]),r,q?12:5,(p,n,i,j)=>[t[j]<.04?Kind.joint:Kind.leg,mix(.55,1,ramp(0,.1,t[j]))*mix(1,1.3,ramp(.4,1,t[j])),.35],.85,.08)
  for(const s of q?[-1,1]:[1])f.spike([s*.008,-.012,tibiaLength*.97],[s*.35,-.75,.8],.075,.006,[0,0,.2],Kind.leg,q?3:1)
  if(q){
    for(let i=0;i<7;i++)f.spike([(i%2-.5)*.016,-.014,tibiaLength*(.4+i*.08)],[(i%2-.5)*.6,-.7,.8],.036,.0036,[0,0,.2],Kind.leg,2)
    f.hairs(body,150,.0011,(p,n)=>p[2]>.03?[.022,[n[0]*.5,n[1]*.5,.9]]:undefined,1)
  }
  return f.done()
}
function tarsus(q:number){
  const f=new Form(),path:V[]=[],r:number[]=[],cuts=[0,.46,.63,.76,.87,1]
  const sag=(v:number)=>-.03*sin(PI*min(1,v*1.05))
  for(let j=0;j<5;j++)for(const s of q?[0,.15,.75,1]:j%2?[]:[0,1]){
    const v=mix(cuts[j],cuts[j+1],s*.97);path.push([0,sag(v),v*tarsusLength]);r.push(q?[.007,.0085,.0108,.0075][down(s*3.2)]*(1-.15*v):.01)
  }
  const body=f.limb(path,r,q?9:4,()=>[Kind.leg,.95,.45])
  for(const s of [-1,1])f.spike([s*.004,.002,tarsusLength*.97],[s*.75,.35,1],.05,.0055,[0,-.8,.1],Kind.jaw,q?5:1)
  if(q){
    f.limb([[0,-.004,tarsusLength*.97],[0,-.008,tarsusLength*1.02],[0,-.006,tarsusLength*1.05]],[.006,.011,.004],7,()=>[Kind.joint,.9,.5])
    f.hairs(body,80,.001,(p,n)=>[.018,[n[0]*.8,n[1]*.6-.2,.9]],1)
  }
  return f.done()
}
function scape(q:number){
  const f=new Form(),t=q?[0,.025,.05,.08,.14,.4,.7,.92,.98,1]:[0,.2,1],r=q?[.01,.018,.015,.0085,.0105,.012,.0142,.0155,.013,.007]:[.013,.013,.017]
  const body=f.limb(t.map(v=>[0,.02*sin(PI*v),v*scapeLength]),r,q?10:5,(p,n,i,j)=>[t[j]<.06?Kind.joint:Kind.feeler,1,.35])
  if(q)f.hairs(body,120,.001,(p,n)=>p[2]>.03?[.018,[n[0]*.6,n[1]*.6,.85]]:undefined,1)
  return f.done()
}
// Eleven beads that droop toward the tip, the last three swelling into a club.
function whip(q:number){
  const f=new Form(),path:V[]=[],r:number[]=[],rows=q?[0,.12,.5,.88]:[0]
  for(let j=0;j<11;j++)for(const s of rows){
    const v=(j+s)/11
    path.push([0,-.13*v*v*whipLength,v*whipLength]);r.push((.0098+.0068*ramp(.6,.84,v)-.003*ramp(.94,1,v))*(q?[.72,.98,1.06,.98][rows.indexOf(s)]:1))
  }
  path.push([0,-.13*whipLength,whipLength]);r.push(.007)
  const body=f.limb(path,r,q?10:5,p=>[Kind.feeler,mix(.8,1.25,ramp(.55,.9,p[2]/whipLength)),.35])
  if(q)f.hairs(body,260,.0008,(p,n)=>[.012,[n[0]*.7,n[1]*.7,.75]],1)
  return f.done()
}
// A piece cut from a leaf, held on edge. x runs across the blade and y up from the jaws.
function leaf(q:number){
  const f=new Form(),rows=q?52:9,half=q?20:6
  f.wrap(Array.from({length:rows},(_,j)=>{
    const v=(j+.5)/rows,w=.36*sin(PI*v**.8)**.55*(1+.05*sin(v*17)+.025*sin(v*41+1)+.012*sin(v*97))
    return Array.from({length:half*2},(_,i):V=>{
      const top=i<half,u=(top?i/(half-1):(2*half-1-i)/(half-1))*2-1
      return [u*w,v*.86,.1*u*u+.14*(v-.3)**2+.03*sin(u*4+v*7)-.02*exp(-u*u*90)+(top?.004:-.004)]
    })
  }),(p,n,i,j)=>{const u=i<half?i/(half-1):(2*half-1-i)/(half-1);return [Kind.leaf,1,1,u*2-1,(j+.5)/rows]})
  return f.done()
}
// A curved slab of bark with a torn edge, sized by the caller.
function bark(q:number){
  const f=new Form(),rows=q?44:9,half=q?48:9,rng={seed:9},chip=Array.from({length:48},()=>random(rng)-.5)
  // Flat plates split by narrow furrows along the grain, with a few cracks across.
  const relief=(u:number,v:number)=>{
    const lane=u*6.2+.5*sin(v*2.3+1)+.22*sin(v*6+u*4),id=down(lane/PI)
    return min(1,1.9*abs(sin(lane)),.45+7*abs(sin(v*1.3+id*2.4)))
  }
  f.wrap(Array.from({length:rows},(_,j)=>{
    const v=j/(rows-1)*2-1
    return Array.from({length:half*2},(_,i):V=>{
      const top=i<half,u=(top?i:2*half-1-i)/(half-1)*2-1,a=u*(1.1+.06*sin(v*3.7+u)+.16*(chip[j>>2]+.3*chip[j])*abs(u)**6)
      const r=top?1.14+.16*relief(u,v)*(1-u**6)*(1-v**8)+.02*sin(v*7+u*5):1
      return [sin(a)*r,cos(a)*r,v*(1+.05*sin(u*4.2)+.16*(chip[(top?i:2*half-1-i)>>2]+.3*chip[top?i:2*half-1-i])*v**8)]
    })
  }),(p,n,i,j)=>{const u=i/(half-1);return i<half?[Kind.bark,mix(.2,1,relief(u*2-1,j/(rows-1)*2-1)),0,u,j/rows]:[Kind.bark,.3]})
  return f.done()
}
const shapes=new Map<string,T.BufferGeometry>()
function shape(name:string,make:()=>T.BufferGeometry){
  let g=shapes.get(name)
  if(!g)shapes.set(name,g=make())
  return g
}

// ---- Surface ----
// One small tiling texture: red and green tilt the light over fine cells, blue is blotches, alpha is the height of the grain.
function grain(){
  const n=256,cells=26,rng={seed:77},spot=Array.from({length:cells*cells},()=>[random(rng),random(rng)])
  const h=new Float32Array(n*n),blot=new Float32Array(n*n)
  const lattice=[4,8,16,32].map(s=>({s,v:Array.from({length:s*s},()=>random(rng))}))
  const smooth=(s:number,v:number[],x:number,y:number)=>{
    const X=down(x),Y=down(y),u=ramp(0,1,x-X),w=ramp(0,1,y-Y),g=(a:number,b:number)=>v[(b%s)*s+a%s]
    return mix(mix(g(X,Y),g(X+1,Y),u),mix(g(X,Y+1),g(X+1,Y+1),u),w)
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*cells,v=y/n*cells;let a=9,b=9
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const cx=down(u)+i,cy=down(v)+j,s=spot[((cy+cells)%cells)*cells+(cx+cells)%cells]
      const d=hypot(cx+s[0]-u,cy+s[1]-v)
      if(d<a){b=a;a=d}else if(d<b)b=d
    }
    let m=0;lattice.forEach(({s,v},i)=>m+=smooth(s,v,x/n*s,y/n*s)*[.45,.28,.17,.1][i])
    blot[y*n+x]=clamp((m-.5)*1.9+.5)
    h[y*n+x]=ramp(0,.34,b-a)*(1-.45*a*a)+.12*random(rng)
  }
  const data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=y*n+x,at=(x:number,y:number)=>h[((y+n)%n)*n+(x+n)%n]
    data[i*4]=128+clamp((at(x-1,y)-at(x+1,y))*.9,-1,1)*127
    data[i*4+1]=128+clamp((at(x,y-1)-at(x,y+1))*.9,-1,1)*127
    data[i*4+2]=blot[i]*255;data[i*4+3]=clamp(h[i])*255
  }
  return tile(data,n)
}
function tile(data:Uint8Array<ArrayBuffer>,n:number){
  const t=new T.DataTexture(data,n,n)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  return t
}
// Fine lying hairs, all combed the same way: red is the hair, green its shadow.
function coat(){
  const n=512,data=new Uint8Array(n*n*4),rng={seed:19},r=()=>random(rng)
  for(let h=0;h<1500;h++){
    const x=r()*n,y=r()*n,long=30+r()*34,lean=(r()-.5)*.5,bow=(r()-.5)*8,light=.5+.5*r()
    for(let k=0;k<long;k++){
      const t=k/long,w=1.7*(1-t)**.6,cx=x+lean*k+bow*t*t
      for(let i=-3;i<=4;i++){
        const at=(((down(y+k)%n)+n)%n*n+((down(cx+i)%n)+n)%n)*4,d=abs(down(cx+i)+.5-cx)
        data[at]=max(data[at],255*light*clamp(w-d+.5)*mix(1,.6,t))
        data[at+1]=max(data[at+1],200*clamp(w+.6-abs(down(cx+i)+.5-cx-1.6)))
      }
    }
  }
  return tile(data,n)
}
const linear=(c:string)=>new T.Color(c)
const shell=new T.MeshPhysicalMaterial({roughness:.5,sheen:1,sheenRoughness:.5,sheenColor:0xffffff})
shell.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{
    uGrain:{value:grain()},uCoat:{value:coat()},uTint:{value:colonies.flatMap(c=>c.tint.map(linear))},uShine:{value:colonies.map(c=>new T.Color(...c.shine as V))},
    uDown:{value:colonies.map(c=>linear(c.down))},uGlow:{value:colonies.map(c=>linear(c.glow))},
    uVivid:{value:colonies.map(c=>new T.Color(...c.vivid as V))},uEdge:{value:colonies.map(c=>new T.Color(...c.edge as V))}
  })
  const shared=/* glsl */`
    varying vec3 vP,vO,vTint;varying vec4 vKind,vMore;varying vec4 vSkin;varying mat3 vTurn;varying vec2 vFar;`
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    attribute vec3 skin;uniform vec3 uTint[${colonies.length*8}];${shared}`)
    .replace('#include <color_vertex>',`vColor=instanceColor;
    int kind=int(skin.x+.5),who=int(instanceColor.r+.5);
    vTint=kind<8?uTint[who*8+kind]:vec3(.01);vP=position;vO=normal;vSkin=vec4(skin.yz,uv);
    vKind=vec4(kind==2,kind==8,kind==7,kind==9);vMore=vec4(kind==10,kind==1,kind==0,kind==4);
    mat3 turn=mat3(instanceMatrix);vTurn=mat3(modelViewMatrix)*mat3(normalize(turn[0]),normalize(turn[1]),normalize(turn[2]));`)
    .replace('#include <project_vertex>',`#include <project_vertex>
    vFar.y=length(turn[0]);vFar.x=smoothstep(3.5,10.,-mvPosition.z/vFar.y);`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D uGrain,uCoat;uniform vec3 ${['uShine','uDown','uGlow','uVivid','uEdge'].map(u=>u+'['+colonies.length+']').join()};${shared}
    vec4 around(vec3 p,vec3 w,out vec3 tilt){
      vec4 x=texture2D(uGrain,p.yz),y=texture2D(uGrain,p.xz),z=texture2D(uGrain,p.xy);
      tilt=vec3(0.,x.rg*2.-1.)*w.x+vec3(y.r*2.-1.,0.,y.g*2.-1.)*w.y+vec3(z.rg*2.-1.,0.)*w.z;
      return x*w.x+y*w.y+z*w.z;
    }
    // Offset from the middle of the nearest six-sided cell, then how close its edge is.
    vec3 comb(vec2 p){
      const vec2 s=vec2(1.,1.7320508);
      vec4 c=floor(vec4(p,p-vec2(.5,1.))/s.xyxy)+.5,h=vec4(p-c.xy*s,p-(c.zw+.5)*s);
      vec2 o=dot(h.xy,h.xy)<dot(h.zw,h.zw)?h.xy:h.zw,a=abs(o);
      return vec3(o,max(dot(a,s*.5),a.x));
    }
    float line(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return length(p-a-d*t)+.0065*pow(abs(2.*t-1.),2.);}`)
    .replace('#include <color_fragment>',/* glsl */`
    int who=int(vColor.r+.5);float seed=vColor.g*7.;
    vec3 side=pow(abs(normalize(vO)),vec3(4.));side/=side.x+side.y+side.z;
    vec3 tilt,none;
    vec4 fine=around(vP*17.,side,tilt),blot=around(vP*1.35+seed,side,none),patch2=around(vP*vec3(4.,4.,2.2)+seed,side,none),silk=around(vP*5.3,side,none);
    vec2 fur=texture2D(uCoat,vP.yz*vec2(2.6,2.3)).rg*side.x+texture2D(uCoat,vP.xz*vec2(2.6,-2.3)).rg*side.y+texture2D(uCoat,vP.xy*2.6).rg*side.z;
    float isPlate=vKind.x,isEye=vKind.y,isHair=vKind.z,isLeaf=vKind.w,isBark=vMore.x,isShell=1.-min(1.,isEye+isHair+isLeaf+isBark);
    float thin=vSkin.y,rough=.5+.14*(patch2.b-.5)+.1*(blot.b-.5)+.2*(.5-fine.a),honey=0.,grit=mix(.2,.12,vMore.w);
    vec3 tone=vTint*mix(.7,1.3,blot.b)*mix(.8,1.18,patch2.b)*mix(.78,1.1,fine.a);
    tone=mix(tone,tone*vec3(1.2,.9,.78),clamp((patch2.b-.5)*1.6,0.,1.)*isShell);
    if(vMore.w>.5){
      float across=(vSkin.z+(patch2.b-.5)*.09+(blot.b-.5)*.12)*78.,groove=(cos(across)+.7*cos(across*1.63+2.))*.6*mix(.2,1.,silk.b)*(1.-smoothstep(.9,2.6,fwidth(across)));
      tilt.x+=groove*.8;tone*=mix(vec3(2.6,1.7,1.3),vec3(.7),smoothstep(.0,.6,vSkin.w+.35*vSkin.z))*(1.+.1*groove);
    }
    float far=vFar.x;
    tone=mix(tone,uVivid[who]*mix(.6,1.3,blot.b)*mix(.75,1.1,fine.a),isShell*(1.-vMore.w)*(isPlate>.5?mix(.3,.66,far):vMore.y+vMore.z>.5?mix(.12,.55,far):.4*far));
    float strand=fur.r;if(who==3){rough+=.1*isShell;grit*=1.7;}
    // Soil dust, thickest in the seams.
    float dust=smoothstep(.45,1.,(1.-vSkin.x)*1.1+.35*(patch2.b-.4))*isShell*(1.-vMore.w)*step(vSkin.x,.95);
    tone=mix(tone,vec3(.12,.09,.065),dust*.45*fine.a*(1.-.6*far));rough=mix(rough,.8,dust*.7);
    fur*=isShell*(1.-vMore.w)*mix(.4,1.,isPlate)*smoothstep(.25,.65,blot.b+.2*isPlate)*(who==0||who==2?.6:who==1||who==5?.12:1.);
    if(isPlate>.01){
      float u=vSkin.z,v=vSkin.w,f=fract(v),rim=smoothstep(.945,.975,f);
      rough-=.05;
      if(who==0)tone*=1.-.88*smoothstep(.5,.72,f+(patch2.b-.5)*.1)*(1.-rim)*step(v,4.);
      if(who==1){
        float spot=smoothstep(.17,.11,length(vec2((u-.7)*.8,(f-.48)*.62))+(patch2.b-.5)*.05)*step(v,1.);
        tone=mix(tone,vec3(.42,.47,.43),spot*.85);rough=mix(rough,.8,spot);
      }
      if(who==2){
        float bar=smoothstep(.1,.4,u-.1*blot.b)*smoothstep(.0,.06,f)*smoothstep(.5,.36,f+(1.-u)*.35+(patch2.b-.5)*.05);
        honey=isPlate*(1.-bar)*(1.-.35*rim);
        tone=mix(vec3(.075,.024,.004),vec3(.03,.011,.004)*(.7+.7*patch2.b),bar);rough=mix(.2,rough,bar);grit=mix(.04,.13,bar);
      }
      if(who==3){ // a violet band of silky fur along the back of each plate
        float band=smoothstep(.5,.74,f+(patch2.b-.5)*.12)*step(v,4.)*smoothstep(-.75,-.2,u);
        tone=mix(tone,vec3(.2,.075,.4)*mix(.55,1.2,strand),band*.85);rough=mix(rough,.7,band);
      }
      if(who==5){honey=isPlate*(1.-.3*rim);tone=vec3(.03,.05,.008);rough=.24;grit=.05;}
      tone=mix(tone,tone*1.3+vec3(.035,.022,.011),rim*(who==2||who==5?.3:.8));
    }
    if(who==6){ // a coat of bright silver hairs, worn thin at the seams and on the legs
      float worn=isShell*(1.-vMore.w)*mix(.4,1.,min(1.,isPlate+vMore.y+vMore.z))*smoothstep(.2,.6,vSkin.x+.2*patch2.b);
      tone=mix(tone,vec3(.5,.52,.55)*mix(.5,1.15,strand)*(1.-.35*fur.g),worn*mix(.75,1.,strand));rough=mix(rough,.44,worn);fur*=0.;
    }
    fur*=1.-.8*honey;
    // Champions carry old wounds, healed into dark ragged grooves, and their colony's mark on the shoulders.
    float scar=1.;
    if(vColor.b>.5&&isShell>.5){
      vec2 q=vP.xz+(blot.b-.5)*.05+(silk.b-.5)*.012;
      if(vMore.z>.5&&vO.y>.1)scar=min(line(q,vec2(.01,-.2),vec2(.075,-.07)),min(line(q,vec2(.075,-.07),vec2(.16,.0)),line(q,vec2(.05,-.12),vec2(.11,-.17))));
      if(vMore.y>.5&&vO.y>.1)scar=min(line(q,vec2(-.13,.12),vec2(-.03,.0)),line(q,vec2(-.03,.0),vec2(-.05,-.05)));
      if(isPlate>.5&&vO.y>.0)scar=min(line(q,vec2(-.19,-.18),vec2(-.1,-.36)),line(q,vec2(-.1,-.36),vec2(-.12,-.45)));
      scar+=(fine.a-.5)*.004;
      honey*=smoothstep(.0,.01,scar);rough=mix(.85,rough,smoothstep(.0,.012,scar));
      tone*=mix(.4,1.,smoothstep(.0,.009,scar));
      if(vMore.y>.5&&vO.y>.25){
        vec2 m=vec2(abs(vP.x),vP.z-.21)+(patch2.b-.5)*.012;float d;
        if(who==0)d=abs(m.y+m.x*1.1-.03)-.02+step(.085,m.x);              // chevron
        else if(who==1)d=max(abs(m.x-.034)-.014,abs(m.y)-.075);            // two bars
        else if(who==2)d=abs(length(m)-.05)-.016;                          // ring
        else if(who==3)d=(m.x+abs(m.y)*.8-.06)*.7;                         // diamond
        else if(who==5)d=length(vec2(m.x+.05,m.y*.7))-.085;                // leaf
        else d=min(length(m-vec2(.045,-.03)),length(m-vec2(.0,.045)))-.024; // three dots
        float mark=smoothstep(.004,-.004,d+(fine.a-.5)*.008);
        tone=mix(tone,who==6?vec3(.03,.03,.035):mix(vec3(.5),uEdge[who],.45)*mix(.6,.85,fine.a),mark*.85);rough=mix(rough,.75,mark);
      }
    }
    tone=mix(tone*(1.-.45*fur.g),uDown[who]*mix(.42,.27,isPlate),fur.r*.62);rough=mix(rough,.75,max(fur.r,fur.g*.5));
    if(isEye>.5){
      vec3 cell=comb(vSkin.zw*9.5);float soft=1.-smoothstep(.25,.9,fwidth(vSkin.z)*9.5);
      tone=mix(vec3(.004),vec3(.035,.034,.033),smoothstep(.1,.7,1.-dot(normalize(vNormal),normalize(vViewPosition))));tone*=1.-.8*smoothstep(.38,.5,cell.z)*soft;
      tilt=vec3(0.,cell.xy)*soft*1.5;rough=.34;grit=.55;
    }
    if(isHair>.5){tone=vTint*mix(.35,1.,vSkin.w);rough=.5;grit=0.;}
    if(isLeaf>.5){
      vec2 q=vSkin.zw;float rib=smoothstep(.035,.012,abs(q.x)),vein=smoothstep(.12,.03,abs(fract((q.y-abs(q.x)*.32)*7.)-.5)*(1.+abs(q.x)));
      float net=smoothstep(.36,.5,comb(q*vec2(17.,23.)+blot.b*2.).z);
      tone=mix(vec3(.02,.052,.008),vec3(.045,.085,.012),blot.b);tone=mix(tone,vec3(.1,.15,.04),max(rib,vein*.6)+net*.18);
      tone=mix(tone,vec3(.07,.04,.012),smoothstep(.88,1.,abs(q.x)+(patch2.b-.5)*.15)*.8);rough=.66;grit=.35;thin=1.;tilt.z+=vein*.5;
    }
    if(isBark>.5){
      // Weathered grey on the plates, red-brown down in the furrows, fibers along the grain.
      float fiber=smoothstep(.25,.75,texture2D(uGrain,vec2(vSkin.z*3.,vP.z*.16)).b*.5+texture2D(uGrain,vec2(vSkin.z*11.,vP.z*.3)).b*.5);
      float flake=smoothstep(.5,.56,texture2D(uGrain,vec2(vSkin.z*1.6,vP.z*.55)+.4).b);
      tone=mix(vec3(.05,.022,.01),mix(vec3(.12,.08,.052),vec3(.21,.17,.13),fiber),smoothstep(.3,.95,vSkin.x))*mix(.7,1.15,patch2.b)*mix(.75,1.1,fine.a);
      tone*=mix(1.,.62,flake);rough=.95;grit=.8;tilt.x+=(fiber-.5)*2.4;
    }
    diffuseColor.rgb=tone*mix(1.,vSkin.x,.75);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.08,1.);')
    .replace('#include <normal_fragment_maps>',/* glsl */`
    // Fine lengthwise ridges on the sides of the thorax and faintly on the face.
    float ridge=(vP.y+vP.z*.3+(blot.b-.5)*.05+(patch2.b-.5)*.02)*820.,sharp=1.-smoothstep(.9,2.6,fwidth(ridge));
    tilt.y+=cos(ridge)*sharp*vMore.y*smoothstep(.35,.75,side.x)*mix(.1,.9,patch2.b)*.85;
    normal=normalize(normal+vTurn*tilt*grit);
    if(scar<.05){ // sink the wound and raise its lips
      float deep=(-.011*exp(-scar*scar/.00006)+.004*exp(-(scar-.017)*(scar-.017)/.00006))*vFar.y;
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),a=cross(py,normal),c=cross(normal,px);float area=dot(px,a);
      normal=normalize(abs(area)*normal-sign(area)*(dFdx(deep)*a+dFdy(deep)*c));
    }`)
    .replace('#include <emissivemap_fragment>',/* glsl */`
    vec3 eyeDir=normalize(vViewPosition),glow=vec3(0.);
    float open=mix(.4,1.,smoothstep(-.95,.35,inverseTransformDirection(normal,viewMatrix).y))*mix(1.,vSkin.x,.8);
    #if NUM_DIR_LIGHTS>0
      vec3 sunDir=directionalLights[0].direction,sunColor=directionalLights[0].color;
      float through=pow(saturate(dot(eyeDir,-normalize(sunDir+normal*.35))),3.)+.25*saturate(.3-dot(normal,sunDir));
      glow+=(isLeaf>.5?tone*2.:uGlow[who]*uGlow[who]*.16)*sunColor*through*thin*(1.-isHair);
      glow+=tone*sunColor*isHair*.12*saturate(.6-dot(normal,sunDir));
      glow+=uEdge[who]*sunColor*isShell*(1.-.8*vMore.w)*pow(1.-saturate(dot(normal,eyeDir)),2.4)*mix(.012,.11,far)*vSkin.x;
    #endif
    if(honey>.01){
      // Full of honeydew: bend the view through a ball of it, then see the garden and the sun behind, stained by depth.
      vec3 smoothN=normalize(vNormal),in1=refract(-eyeDir,smoothN,.72);float path=-2.*dot(smoothN,in1);
      vec3 out1=refract(in1,-normalize(smoothN+in1*path),1.39);if(dot(out1,out1)<.1)out1=in1;
      vec3 stain=exp(-(who==5?vec3(.8,.24,1.7):vec3(.3,1.35,5.5))*(path*.85+.22)),light=vec3(0.);
      #ifdef ENVMAP_TYPE_CUBE_UV
        light+=textureCubeUV(envMap,envMapRotation*inverseTransformDirection(out1,viewMatrix),.3).rgb*envMapIntensity*.85;
      #endif
      #if NUM_DIR_LIGHTS>0
        light+=sunColor*(pow(saturate(dot(out1,sunDir)),9.)*.5+.022*(1.+dot(-smoothN,sunDir)));
      #endif
      glow+=(stain*light*mix(1.,1.7,far)+uGlow[who]*mix(.025,.24,far))*honey*mix(.75,1.1,patch2.b);
    }
    totalEmissiveRadiance+=glow;`)
    .replace('#include <lights_physical_fragment>',/* glsl */`#include <lights_physical_fragment>
    float graze=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);
    vec3 shine=uShine[who];
    float limb=isShell*(1.-clamp(isPlate+vMore.y+vMore.z,0.,1.));
    shine=mix(shine,vec3(dot(shine,vec3(.4,.35,.25))),limb*.65*(1.-far));
    if(who==1)shine=mix(shine,vec3(.07,.12,.3),graze*.7);
    if(who==3)shine=mix(shine,vec3(.15,.065,.29),graze*mix(.5,.8,far));
    shine*=1.+.7*far*isShell;
    material.specularColor=mix(vec3(isEye>.5?.022:.045),shine*mix(.35,1.4,fine.a)*(1.-.5*vMore.w)*(1.-.6*dust)*(1.-.75*fur.r)*(1.-.5*fur.g),isShell*(1.-honey))*mix(.3,1.,smoothstep(.0,.009,scar));
    material.specularF90=mix(1.,.55,isShell)*(1.-.75*max(isLeaf,isBark));
    material.sheenColor=uDown[who]*isShell*(1.-honey)*(mix(.03,.14,patch2.b)*(1.-.6*isPlate)+.7*fur.r)*(1.-vMore.w);
    material.sheenRoughness=.42;`)
    .replace('#include <aomap_fragment>',/* glsl */`
    reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open;sheenSpecularIndirect*=open;
    reflectedLight.directSpecular*=mix(1.,vSkin.x,.6);`)
}

// ---- Drawing ----
type AntBatch=Pick<Batch,'bins'|'group'|'transform'>&{fine?:boolean;seat?:number;order?:number}
const look=[0,0,0]
function put(b:AntBatch,g:T.BufferGeometry,m:T.Matrix4){
  let bin=b.bins.get(g)
  if(!bin||bin.n===bin.mesh.instanceMatrix.count){
    const old=bin?.mesh,mesh=new T.InstancedMesh(g,shell,old?old.instanceMatrix.count*2:8)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;mesh.renderOrder=b.order??0
    if(old){
      mesh.instanceMatrix.array.set(old.instanceMatrix.array);mesh.instanceColor.array.set(old.instanceColor!.array)
      old.removeFromParent();old.dispose()
    }
    b.group.add(mesh)
    if(bin)bin.mesh=mesh;else b.bins.set(g,bin={mesh,n:0})
  }
  m.toArray(bin.mesh.instanceMatrix.array,bin.n*16)
  bin.mesh.instanceColor!.array.set(look,bin.n*3)
  bin.n++
  return bin
}
const euler=new T.Euler(),quat=new T.Quaternion(),spot=new T.Vector3(),size=new T.Vector3()
function place(out:T.Matrix4,parent:T.Matrix4,x:number,y:number,z:number,rx=0,ry=0,rz=0,w=1,h=w,d=w){
  return out.compose(spot.set(x,y,z),quat.setFromEuler(euler.set(rx,ry,rz,'YXZ')),size.set(w,h,d)).premultiply(parent)
}
const point=(m:T.Matrix4,x:number,y:number,z:number):V=>{spot.set(x,y,z).applyMatrix4(m);return [spot.x,spot.y,spot.z]}
// A limb from a to c, its outer side turned toward up.
function bone(out:T.Matrix4,parent:T.Matrix4,a:V,c:V,up:V,length:number,thick:number){
  const d:V=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],z=unit(d),x=unit(cross(up,z)),y=cross(z,x),s=hypot(...d)/length
  return out.set(x[0]*thick,y[0]*thick,z[0]*s,a[0],x[1]*thick,y[1]*thick,z[1]*s,a[1],x[2]*thick,y[2]*thick,z[2]*s,a[2],0,0,0,1).premultiply(parent)
}

// ---- Movement ----
// Legs in order: hind, middle, front on each side. Three step while the other three hold the ground.
const legs=[-1,1].flatMap(side=>[0,1,2].map(row=>({side,row,first:(row===1)===(side>0),
  hip:hips[row],x:[.66,.8,.58][row],z:[-.72,.0,.74][row],femur:[.52,.45,.45][row],tibia:[.55,.45,.43][row],tarsus:[.33,.28,.27][row]})))
interface Foot {x:number;z:number;fromX:number;fromZ:number;swing:number}
interface Gait {x:number;y:number;z:number;angle:number;walk:number;phase:number;speed:number;run:number;goX:number;goZ:number;sway:number;kick:number;feet:Foot[]}
const herds=new WeakMap<AntBatch,{last?:{n:number};seen:Map<string,number>;gaits:Map<string,Gait>}>()
const hold=.52 // the share of a step spent on the ground
const wrap=(a:number)=>a-2*PI*Math.round(a/(2*PI))

// Feet stay exactly where they landed until it's their turn to step, whatever speed the caller moves at.
function pace(g:Gait|undefined,body:T.Matrix4,s:number,walk:number,[reach,stride]:[number,number],still:boolean):Gait{
  const e=body.elements,x=e[12],y=e[13],z=e[14],fx=e[8]/s,fz=e[10]/s,angle=Math.atan2(fx,fz),sweep=hold*2*PI*stride
  const home=(l:typeof legs[number],lead:number,i:number)=>{
    const lx=l.side*l.x*reach+.03*sin(i*5+look[1]*40),lz=l.z*reach+.04*sin(i*3+look[1]*25)
    return [x+e[0]*lx+e[8]*lz+(g?g.goX:fx)*lead*s,z+e[2]*lx+e[10]*lz+(g?g.goZ:fz)*lead*s]
  }
  if(!g||hypot(x-g.x,z-g.z)>1.6*s){
    // First sight of this ant: freeze it in mid stride from walk alone.
    g=undefined
    return {x,y,z,angle,walk,phase:walk,speed:0,run:still?0:.6,goX:fx,goZ:fz,sway:0,kick:0,feet:legs.map((l,i)=>{
      const t=((walk/(2*PI)+(l.first?0:.5))%1+1)%1,air=t>hold,u=air?(t-hold)/(1-hold):0
      const [px,pz]=home(l,(air?-.5+u:.5-t/hold)*sweep*(still?.45:1),i)
      return {x:px,z:pz,fromX:px,fromZ:pz,swing:air&&!still?u:-1}
    })}
  }
  const dx=(x-g.x)/s,dz=(z-g.z)/s,move=hypot(dx,(y-g.y)/s,dz),step=walk-g.walk
  // Legs that turn over while the body is held in place slip, like an ant scrabbling at an edge.
  const slip=step>0&&step<1.6?step*clamp(1-move/(step*.02)):0,turn=min(1.3,move/stride+slip),busy=turn>.004
  if(move>1e-4){const q=min(1,move*8);g.goX=mix(g.goX,dx/move,q);g.goZ=mix(g.goZ,dz/move,q)}
  else if(slip){g.goX=fx;g.goZ=fz}
  const spin=wrap(angle-g.angle)
  g.sway+=(clamp(-spin*5,-.5,.5)-g.sway)*.16
  g.kick+=(clamp((g.speed-move)*5,-.45,.45)-g.kick)*.2
  g.speed+=(move-g.speed)*.25;g.run+=((busy?1:0)-g.run)*.12
  g.phase+=turn;g.x=x;g.y=y;g.z=z;g.angle=angle;g.walk=walk
  const flying=g.feet.some(f=>f.swing>=0)
  let shuffled=false
  g.feet.forEach((f,i)=>{
    const l=legs[i],t=(g.phase/(2*PI)+(l.first?0:.5))%1,air=t>hold
    if(slip&&f.swing<0){f.x-=fx*slip*stride*s;f.z-=fz*slip*stride*s}
    if(f.swing<0){
      const [hx,hz]=home(l,0,i),off=hypot(f.x-hx,f.z-hz)/s
      // Lift when it's this leg's turn, or shuffle back to a comfortable stance when standing.
      if(busy?air&&t<hold+.3||off>1:off>.2&&!flying&&(!shuffled||l.first===legs[g.feet.findIndex(q=>q.swing>=0)].first)){
        f.swing=0;f.fromX=f.x;f.fromZ=f.z;shuffled=true
      }
    }
    if(f.swing>=0){
      f.swing=busy&&air?max(f.swing+.02,(t-hold)/(1-hold)):f.swing+.11+turn*.4
      const left=clamp(1-f.swing),ahead=busy?sweep/2+(slip?0:left*(1-hold)*2*PI*stride):0
      const [hx,hz]=home(l,ahead,i),u=ramp(0,1,min(1,f.swing))
      f.x=mix(f.fromX,hx,u);f.z=mix(f.fromZ,hz,u)
      if(f.swing>=1)f.swing=-1
    }
  })
  return g
}

// Troop types push the build of their species further. body scales everything but the legs, tall lifts it, reach spreads the feet.
interface Caste {major:number;body:number;wide:number;head:number;jaw:number;tail:number;leg:number;reach:number;tall:number;feeler:number}
const castes:Record<string,Caste>={
  worker:{major:0,body:1,wide:1,head:1,jaw:1,tail:1,leg:1,reach:1,tall:0,feeler:1},
  champion:{major:.4,body:1.06,wide:1.05,head:1.08,jaw:1.3,tail:1,leg:1.06,reach:1.04,tall:.03,feeler:1},
  helmet:{major:1,body:1,wide:1.24,head:1.56,jaw:1.5,tail:.68,leg:.96,reach:1.2,tall:-.03,feeler:.62},
  runner:{major:0,body:.68,wide:.9,head:1,jaw:.85,tail:.88,leg:1.42,reach:1.3,tall:.2,feeler:2.1},
  leaf:{major:.4,body:1,wide:1,head:1,jaw:1.1,tail:.95,leg:1.05,reach:1.05,tall:.02,feeler:1},
  bark:{major:.4,body:1.02,wide:1.12,head:1,jaw:1,tail:1.02,leg:.96,reach:1.04,tall:0,feeler:.9}
}
// How wide a build stands, and how far its body travels per radian of gait. Short legs take short quick steps, so a planted foot is never dragged.
const stances=new Map<string,[number,number]>()
function stance(key:string,sp:Species,c:Caste){
  let found=stances.get(key)
  if(found)return found
  const leg=sp.leg*c.leg,B=c.body,longest=.29*max(1,leg)**.5
  for(let reach=sp.reach*c.reach;!found;reach*=.97){
    const room=min(...legs.map(l=>{
      const [hx,hy,hz]=l.hip,toe=l.tarsus*mix(1,leg,.7),high=sp.tall+c.tall+.45+B*(hy*sp.chest[1]-.43*sp.chest[1])-toe*.36
      const far=toe*.9+sqrt(max(0,((l.femur+l.tibia)*leg*.95)**2-high*high)),wide=l.x*reach+.03-hx*sp.chest[0]*c.wide*B
      return sqrt(max(0,far*far-wide*wide))-abs(l.z*reach-hz*sp.chest[2]*B)-.09
    }))
    if(room>.32||reach<.5)found=[reach,min(longest,max(.12,room/(hold*PI)))]
  }
  stances.set(key,found)
  return found
}
const root=new T.Matrix4(),back=new T.Matrix4(),frame=new T.Matrix4(),trunk=new T.Matrix4(),skull=new T.Matrix4(),tail=new T.Matrix4(),part=new T.Matrix4(),at=new T.Matrix4(),limb=new T.Matrix4(),none=new T.Matrix4()

// id is a species key, or 'wild'. pitch tips the nose down. floor gives the ground height at a point, so each foot can find its own footing.
// Pass yaw in radians, or a complete local rotation about the same ground origin.
// A quaternion replaces yaw, pitch and roll. Both Three and physics rotations work.
export type AntRotation=Readonly<Pick<T.Quaternion,'x'|'y'|'z'|'w'>>
export function ant(b:AntBatch,id:string,x:number,y:number,z:number,angle:number|AntRotation,k:number,walk:number,gear='',hero=false,time=0,roll=0,
  pitch=0,floor?:(x:number,z:number)=>number){
  const who=byId.get(id)??4,sp=colonies[who],c=castes[gear]??castes[hero?'champion':'worker']
  const q=b.fine??(hero||k>.6)?1:0,s=(hero?k*1.5:k)*sp.size,leg=sp.leg*c.leg,B=c.body
  let herd=herds.get(b)
  if(!herd)herds.set(b,herd={seen:new Map(),gaits:new Map()})
  if(!herd.last?.n)herd.seen.clear() // the batch was cleared, so this is a new frame
  const kin=id+gear+hero,nth=b.seat??herd.seen.get(kin)??0
  herd.seen.set(kin,nth+1)
  const seed=(who*.37+nth*.618+gear.length*.21)%1
  look[0]=who;look[1]=seed;look[2]=hero?1:0
  if(typeof angle==='number')quat.setFromEuler(euler.set(pitch,angle,roll,'YXZ'))
  else quat.set(angle.x,angle.y,angle.z,angle.w).normalize()
  root.compose(spot.set(x,y,z),quat,size.set(s,s,s))
  // Compare local up with vertical before applying the slope of the arena.
  const tipped=typeof angle==='number'?abs(roll)>.2:root.elements[5]<cos(.2)*s
  if(b.transform)root.premultiply(b.transform) // the caller may lay the ant on a slope
  back.copy(root).invert()
  const g=pace(herd.gaits.get(kin+nth),root,s,walk,stance(who+gear+hero,sp,c),!hero),e=root.elements
  herd.gaits.set(kin+nth,g)
  // Height of the ground under a foot: the caller's, or the plane the ant stands on.
  const under=(x:number,z:number)=>floor?floor(x,z):e[5]>.3*s?e[13]-(e[4]*(x-e[12])+e[6]*(z-e[14]))/e[5]:e[13]

  const t=(time||performance.now()/1000)+seed*40,run=g.run,beat=g.phase
  const tumble=tipped||!!floor&&e[13]-floor(e[12],e[14])>.35*s,flail=tumble?1:0
  const tall=sp.tall+c.tall+.43*(1-B)-.025*run+.012*sin(t*1.7)*(1-run),bob=.02*cos(beat*2+.6)*run
  place(frame,none,.018*sin(beat)*run,tall+bob,0,.02*sin(beat*2)*run+g.kick*.25,.035*sin(beat)*run,.03*cos(beat)*run,B)
  const [hw,hh,hl]=sp.head,[cw,ch,cl]=sp.chest
  place(trunk,frame,0,.43*(1-ch),0,0,0,0,cw*c.wide,ch,cl)
  const draw=(name:string,make:()=>T.BufferGeometry,m:T.Matrix4)=>put(b,shape(name+q,make),part.multiplyMatrices(root,m))

  herd.last=draw('thorax'+who+hero,()=>thorax(q,who,hero),trunk)
  // The abdomen is heavy, so it swings late.
  place(tail,frame,0,.432,-.6*cl,sp.cock+g.kick*.8+.045*sin(beat*2-1.3)*run+.02*sin(t*1.3),g.sway+.06*sin(beat-1.1)*run,.05*sin(beat-.9)*run)
  draw('abdomen'+who,()=>abdomen(q,who),place(at,tail,0,0,0,0,0,0,c.tail))

  const major=c.major,gaze=.16*sin(t*.61+seed*9)*sin(t*.23)-g.sway*.5
  place(skull,frame,0,.518+.03*major,.485*cl,.62-.3*major+.07*sin(t*.83)-.25*g.kick-.2*flail,gaze,.08*sin(t*.47+1),c.head)
  skull.multiply(limb.makeTranslation(0,-.005,.185*(1+.25*major)*hl))
  draw('head'+major+who,()=>head(q,major,sp.hair),place(at,skull,0,0,0,0,0,0,hw,hh,hl))
  const bite=.16+.13*sin(t*2.1)*sin(t*.9)+.34*max(0,sin(t*.7+seed*6))**12+.35*flail+.1*run
  for(const side of [-1,1]){
    draw('jaw',()=>jaw(q),place(at,skull,side*.088*bulk(major)**.8*hw,-.022*hh,.168*hl,0,side*(gear==='leaf'?.1:bite),side<0?PI:0,c.jaw*sp.jaw))
    // Elbowed antennae: tapping ahead when calm, reaching when running, swept back by a hard stop or a hit.
    const n=side*1.9+seed*11,a=sin(t*2.7+n)*.5+sin(t*4.3+n*2)*.3,h=sin(t*3.4+n*1.7)*.5+sin(t*7.1+n)*.22*(1-.4*run),fold=clamp(abs(g.kick)*2+flail)
    const base=point(skull,side*socket[0]*hw,(socketHeight(major)-.004)*hh,socket[1]*hl),grow=sp.feeler*c.feeler*B*(1+.15*major),thin=B*sp.thick**.5*1.05
    const d1=unit([side*(.72+.2*a+.25*fold),.5+.16*h+.1*run,.62-.12*a-.9*fold]),long=scapeLength*grow
    const elbow:V=[base[0]+d1[0]*long,base[1]+d1[1]*long,base[2]+d1[2]*long]
    const d2=unit([side*(.12+.42*a),-.62+.42*h+.35*run,.95-.3*fold]),reach=whipLength*grow
    draw('scape',()=>scape(q),bone(limb,none,base,elbow,[0,1,0],scapeLength,thin))
    draw('whip',()=>whip(q),bone(limb,none,elbow,[elbow[0]+d2[0]*reach,elbow[1]+d2[1]*reach,elbow[2]+d2[2]*reach],[0,1,0],whipLength,thin))
  }

  legs.forEach((l,i)=>{
    const f=g.feet[i],hip=point(trunk,l.side*l.hip[0],l.hip[1],l.hip[2])
    const lift=f.swing>=0?sin(PI*min(1,f.swing)):0
    const foot:V=tumble
      ?[l.side*l.x*.8,.12+.2*sin(t*17+i*2.1),l.z*.85+.16*cos(t*17+i*2.1)]
      :point(back,f.x,under(f.x,f.z),f.z)
    if(!tumble&&!floor)foot[1]=0
    foot[1]+=.012+lift*(.13+.05*run)
    const thigh=l.femur*leg,shin=l.tibia*leg,toe=l.tarsus*mix(1,leg,.7)
    let ox=foot[0]-hip[0],oz=foot[2]-hip[2],far=hypot(ox,oz)||1
    ox/=far;oz/=far
    const rise=toe*(.36+.35*lift),run2=sqrt(toe*toe-rise*rise),limit=(thigh+shin)*.97
    let ankle:V=[foot[0]-ox*run2,foot[1]+rise,foot[2]-oz*run2]
    let d:V=[ankle[0]-hip[0],ankle[1]-hip[1],ankle[2]-hip[2]],span=hypot(...d)
    if(span>limit){ // out of reach: the foot gives, never the leg
      const pull=span-limit
      for(let j=0;j<3;j++){const v=d[j]/span*pull;ankle[j]-=v;foot[j]-=v}
      d=[ankle[0]-hip[0],ankle[1]-hip[1],ankle[2]-hip[2]];span=limit
    }
    const n=unit(d),along=(thigh*thigh-shin*shin+span*span)/(2*span),high=sqrt(max(0,thigh*thigh-along*along))
    const pole:V=[l.side*.3,1,(l.row-1)*.12],dot=pole[0]*n[0]+pole[1]*n[1]+pole[2]*n[2]
    const u=unit([pole[0]-n[0]*dot,pole[1]-n[1]*dot,pole[2]-n[2]*dot])
    const knee:V=[hip[0]+n[0]*along+u[0]*high,hip[1]+n[1]*along+u[1]*high,hip[2]+n[2]*along+u[2]*high]
    const thick=sp.thick*mix(1,B,.6)*(l.row?1:1.08)
    draw('femur',()=>femur(q),bone(limb,none,hip,knee,u,femurLength,thick))
    draw('tibia',()=>tibia(q),bone(limb,none,knee,ankle,u,tibiaLength,thick))
    draw('tarsus',()=>tarsus(q),bone(limb,none,ankle,foot,[0,1,0],tarsusLength,thick))
  })

  if(gear==='leaf'){ // a cut leaf bigger than the ant, gripped by its edge and carried over the back like a sail
    place(at,skull,0,.0,.33*hl,0,0,0)
    const [px,py,pz]=point(at,0,0,0)
    place(at,none,px,py,pz,-.86,.0,.1*sin(beat)*run,2.25).multiply(limb.makeRotationY(.75))
    draw('leaf',()=>leaf(q),at)
  }
  if(gear==='bark'){ // thick plates that overlap like shingles, back edges lifted
    const wide=sp.tail[0]*c.tail
    for(const [y,z,w,h,d,rx] of [[.5,.27,.24,.22,.15,.42],[.5,.03,.225,.21,.16,.46],[.45,-.23,.2,.2,.15,.42]])draw('bark',()=>bark(q),place(at,trunk,0,y,z,rx,.05*sin(z*30),0,w,h,d))
    for(const [z,w,rx] of [[-.17,1.0,.42],[-.4,1.09,.3],[-.63,.98,.12]])draw('bark',()=>bark(q),place(at,tail,0,.02,z*sp.tail[1]*c.tail/.8,rx,.06*sin(z*40),0,wide*w*1.06,wide*w*1.04,.17*sp.tail[1]/.8))
  }
}
// Height of the antenna sockets on a head.
const sockets=new Map<number,number>()
function socketHeight(major:number){
  let y=sockets.get(major)
  if(y===undefined)sockets.set(major,y=hit(headField(major),[socket[0],0,socket[1]],[0,1,0])[1])
  return y
}
