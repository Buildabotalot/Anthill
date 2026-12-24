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

// ---- Colonies ----
// Colors in the order of Kind: head, thorax, abdomen, legs, jaws, antennae, joints, hairs.
// shine is the color of reflections, down the fine fur that lights up at the edges, glow the light coming through thin shell.
const colonies=[
  {tint:['#591c0b','#4c180a','#0c0605','#411a0b','#140807','#4c1f0d','#6a361d','#cda478'],shine:[.082,.062,.05],down:'#c79a74',glow:'#ff6a2c'},
  {tint:['#060c13','#060b12','#050a11','#0a0e13','#0a0b0e','#0e1217','#252b30','#aeb8b8'],shine:[.036,.096,.17],down:'#6d8ea6',glow:'#3a5a70'},
  {tint:['#6a3c10','#5c330d','#3a1d0a','#5f3a14','#26120a','#5e3f1a','#8a6334','#ecd2a0'],shine:[.09,.08,.066],down:'#d8b47c',glow:'#ff9a2c'},
  {tint:['#0a080b','#09070a','#08060a','#0d0809','#120807','#160d0d','#3a2420','#c9a878'],shine:[.05,.042,.06],down:'#8a7f80',glow:'#7a2a18'},
  {tint:['#24170f','#20140c','#150d09','#2c1b10','#170c08','#38241a','#5a3e28','#c8a878'],shine:[.08,.074,.07],down:'#b09a7c',glow:'#a04a18'}
]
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
const eyeAt=(major:number)=>hit(headField(major),[0,.066,-.055-.02*major],[1,0,0])
function head(q:number,major:number){
  const f=new Form(),field=headField(major),grow=1+.3*major
  const body=f.wrap(cast(field,[0,0,.05],[0,0,-.07],q?72:22,q?60:16,.36),p=>[Kind.head,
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
  if(q)f.hairs(body,520,.0009,(p,n)=>n[1]>-.4?[.017,[n[0]*.3-p[0]*1.2,n[1]*.3,n[2]*.3+.9]]:undefined,1)
  f.hairs(body,q?130:16,q?.0013:.005,(p,n)=>{
    if(n[1]>.1||p[2]<-.1||p[2]>.14)return [.058*grow,[n[0],n[1]+.15,n[2]+.25]]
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
// The waist has one upright node, or two on fire ants.
const waistField=(two:boolean):Field=>p=>{
  const d=rod(p,[0,.42,-.3],[0,.43,-.64],.032)
  return two?melt(melt(d,egg(p,[0,.485,-.43],[.062,.085,.046]),.03),egg(p,[0,.47,-.555],[.078,.068,.05]),.02)
    :melt(d,egg(p,[0,.485,-.475],[.082,.115,.04]),.04)
}
const hips:V[]=[[.135,.315,-.2],[.15,.31,.05],[.14,.315,.27]]
function thorax(q:number,two:boolean,champion:boolean){
  const f=new Form()
  const body=f.wrap(cast(thoraxField,[0,.5,.4],[0,.46,-.24],q?64:18,q?84:20,.14),(p,n)=>
    [Kind.thorax,mix(.35,1,ramp(.3,.52,p[1]))*(1-.5*bell(p[2]+.068,.03))*(1-.35*bell(p[2]-.105-(.56-p[1])*.35,.018)),.1],slope(thoraxField,q?.0035:.012))
  const waist=waistField(two)
  const node=f.wrap(cast(waist,[0,.425,-.33],[0,.432,-.61],q?30:10,q?44:12,.1),p=>[Kind.thorax,mix(.4,1,ramp(.38,.5,p[1])),.3],slope(waist,.005))
  hips.forEach((h,i)=>{
    for(const s of [-1,1]){
      const from:V=[s*.07,.43,h[2]+[.05,.02,-.02][i]],to:V=[s*h[0],h[1],h[2]]
      f.limb([0,.2,.45,.7,.9,1].map(t=>lerp(from,to,t)),[.05,.06,.058,.046,.034,.02].map(r=>r*(i===2?1.1:1)),q?14:6,p=>[Kind.thorax,mix(.75,.4,ramp(.3,.42,p[1])),.2])
    }
  })
  if(champion)for(const s of [-1,1]){ // spines on the shoulders and above the waist
    f.spike([s*.1,.6,.29],[s*.75,.55,.6],.115,.019,[s*.1,.2,.2],Kind.thorax,q?7:2,q?10:4)
    f.spike([s*.055,.545,-.27],[s*.45,.62,-.75],.17,.021,[s*.1,.35,0],Kind.thorax,q?7:2,q?10:4)
  }
  if(q)f.hairs(body,420,.0009,(p,n)=>n[1]>-.2?[.018,[n[0]*.3,n[1]*.3,n[2]*.3-.9]]:undefined,1)
  f.hairs(body,q?55:10,q?.0019:.005,(p,n)=>n[1]>.35?[.062,[n[0],n[1],n[2]-.15]]:undefined,q?2:1)
  if(q)f.hairs(node,22,.0021,(p,n)=>p[1]>.48?[.05,[n[0],n[1]+.3,n[2]-.3]]:undefined)
  return f.done()
}
// Abdomen: overlapping plates, each one flaring over the next. It hangs from the origin toward -z.
function abdomen(q:number,full:boolean){
  const f=new Form(),sides=q?60:20,edges=[0,.33,.55,.74,.89,1],size=full?.335:.272,long=full?.84:.8
  const steps=q?[0,.06,.18,.34,.5,.66,.8,.9,.96,.99,1]:[0,.3,.7,1]
  const rings:V[][]=[],where:number[]=[]
  for(let j=0;j<5;j++)for(const s of steps){
    if(!j&&!s)continue
    const t=mix(edges[j],edges[j+1],s),flare=.022*s**2.2-(s===0&&j?.004:0)
    if(t>=.998)continue
    const r=size*(sin(PI*t**(full?.86:.74))**(full?.62:.7)+flare*(1-t*.5))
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
  if(q)f.hairs(body,800,.001,(p,n)=>[.024,[n[0]*.22,n[1]*.22,n[2]*.22-1]],1)
  f.hairs(body,q?230:30,q?.0015:.0055,(p,n)=>{
    const s=last(p[2]),row=s>.72&&s<.95
    if(row||f.r()<.2)return [row?.09:.06,[n[0],n[1]+.1,n[2]-.75]]
  },q?2:1)
  f.spike([0,-.09,-long+.02],[0,-.25,-1],.05,.018,[0,-.2,0],Kind.joint,q?4:1,q?8:4)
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
  const f=new Form(),rows=q?26:9,half=q?16:6,rng={seed:51},bites=Array.from({length:rows},()=>random(rng))
  f.wrap(Array.from({length:rows},(_,j)=>{
    const v=(j+.5)/rows,w=.36*sin(PI*v**.8)**.55*(1+.07*sin(v*17)+.05*(bites[j]-.5))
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
    return min(1,2.1*abs(sin(lane)),1.1+4*abs(sin(v*2.2+id*2.4))-.9)
  }
  f.wrap(Array.from({length:rows},(_,j)=>{
    const v=j/(rows-1)*2-1
    return Array.from({length:half*2},(_,i):V=>{
      const top=i<half,u=(top?i:2*half-1-i)/(half-1)*2-1,a=u*(1.1+.06*sin(v*3.7+u)+.16*(chip[j>>2]+.3*chip[j])*abs(u)**6)
      const r=top?1.05+.13*relief(u,v)*(1-u**6)*(1-v**8)+.02*sin(v*7+u*5):1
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
    uDown:{value:colonies.map(c=>linear(c.down))},uGlow:{value:colonies.map(c=>linear(c.glow))}
  })
  const shared=/* glsl */`
    varying vec3 vP,vO,vTint;varying vec4 vKind,vMore;varying vec4 vSkin;varying mat3 vTurn;`
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
    attribute vec3 skin;uniform vec3 uTint[40];${shared}`)
    .replace('#include <color_vertex>',`vColor=instanceColor;
    int kind=int(skin.x+.5),who=int(instanceColor.r+.5);
    vTint=kind<8?uTint[who*8+kind]:vec3(.01);vP=position;vO=normal;vSkin=vec4(skin.yz,uv);
    vKind=vec4(kind==2,kind==8,kind==7,kind==9);vMore=vec4(kind==10,kind==1,kind==0,kind==4);
    mat3 turn=mat3(instanceMatrix);vTurn=mat3(modelViewMatrix)*mat3(normalize(turn[0]),normalize(turn[1]),normalize(turn[2]));`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
    uniform sampler2D uGrain,uCoat;uniform vec3 uShine[5],uDown[5],uGlow[5];${shared}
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
    // Soil dust, thickest in the seams.
    float dust=smoothstep(.45,1.,(1.-vSkin.x)*1.1+.35*(patch2.b-.4))*isShell*(1.-vMore.w)*step(vSkin.x,.95);
    tone=mix(tone,vec3(.12,.09,.065),dust*.45*fine.a);rough=mix(rough,.8,dust*.7);
    fur*=isShell*(1.-vMore.w)*mix(.4,1.,isPlate)*smoothstep(.25,.65,blot.b+.2*isPlate)*(who==0?.6:who==1?.45:1.);
    if(isPlate>.01){
      float u=vSkin.z,v=vSkin.w,f=fract(v),rim=smoothstep(.945,.975,f);
      rough-=.05;
      if(who==0)tone=mix(tone,vec3(.085,.02,.008)*(.6+.8*patch2.b),isPlate*smoothstep(.5,.02,f+(patch2.b-.5)*.12)*step(v,1.9)*.45);
      if(who==1){
        float spot=smoothstep(.17,.11,length(vec2((u-.7)*.8,(f-.48)*.62))+(patch2.b-.5)*.05)*step(.0,v)*step(v,2.);
        tone=mix(tone,vec3(.42,.47,.43),spot*.85);rough=mix(rough,.8,spot);
      }
      if(who==2){
        float bar=smoothstep(.0,.34,u-.1*blot.b)*smoothstep(.0,.06,f)*smoothstep(.72,.5,f+(1.-u)*.5+(patch2.b-.5)*.05);
        honey=isPlate*(1.-bar)*(1.-.35*rim);
        tone=mix(vec3(.075,.024,.004),vec3(.03,.011,.004)*(.7+.7*patch2.b),bar);rough=mix(.2,rough,bar);grit=mix(.04,.13,bar);
      }
      tone=mix(tone,tone*1.3+vec3(.035,.022,.011),rim*(who==2?.3:.8));
    }
    fur*=1.-.8*honey;
    // Old wounds on champions: healed cuts, paler and rougher than the shell around them.
    float cut=0.;
    if(vColor.b>.5){
      vec2 q=vP.xz+(blot.b-.5)*.03;
      float d=1.;
      if(vMore.z>.5&&vO.y>.1)d=min(min(line(q,vec2(.03,-.2),vec2(.13,.03)),line(q,vec2(.065,-.21),vec2(.165,-.02))),line(q,vec2(-.004,-.16),vec2(.08,.02)));
      if(vMore.y>.5&&vO.y>.1)d=min(line(q,vec2(-.1,.3),vec2(.0,.16)),line(q,vec2(-.12,.25),vec2(-.04,.15)));
      if(isPlate>.5&&vO.y>.0)d=min(line(q,vec2(-.22,-.2),vec2(-.03,-.42)),line(q,vec2(-.2,-.27),vec2(-.05,-.46)));
      d+=(patch2.b-.5)*.007+(silk.b-.5)*.004;
      cut=smoothstep(.007,.003,d);honey*=1.-cut;rough=mix(rough,.85,cut);
      tone=mix(tone,tone*.6+vec3(.05,.03,.022),smoothstep(.013,.006,d)*.5);tone*=1.-.8*cut;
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
      tone=mix(vec3(.04,.018,.009),mix(vec3(.05,.034,.024),vec3(.088,.07,.056),fiber),smoothstep(.3,.95,vSkin.x))*mix(.7,1.15,patch2.b)*mix(.75,1.1,fine.a);
      tone*=mix(1.,.62,flake);rough=.95;grit=.8;tilt.x+=(fiber-.5)*2.4;
    }
    diffuseColor.rgb=tone*mix(1.,vSkin.x,.75);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(rough,.08,1.);')
    .replace('#include <normal_fragment_maps>',/* glsl */`
    // Fine lengthwise ridges on the sides of the thorax and faintly on the face.
    float ridge=(vP.y+vP.z*.3+(blot.b-.5)*.05+(patch2.b-.5)*.02)*820.,sharp=1.-smoothstep(.9,2.6,fwidth(ridge));
    tilt.y+=cos(ridge)*sharp*vMore.y*smoothstep(.35,.75,side.x)*mix(.1,.9,patch2.b)*.85;
    normal=normalize(normal+vTurn*tilt*grit);`)
    .replace('#include <emissivemap_fragment>',/* glsl */`
    vec3 eyeDir=normalize(vViewPosition),glow=vec3(0.);
    float open=mix(.4,1.,smoothstep(-.95,.35,inverseTransformDirection(normal,viewMatrix).y))*mix(1.,vSkin.x,.8);
    #if NUM_DIR_LIGHTS>0
      vec3 sunDir=directionalLights[0].direction,sunColor=directionalLights[0].color;
      float through=pow(saturate(dot(eyeDir,-normalize(sunDir+normal*.35))),3.)+.25*saturate(.3-dot(normal,sunDir));
      glow+=(isLeaf>.5?tone*2.:uGlow[who]*uGlow[who]*.16)*sunColor*through*thin*(1.-isHair);
      glow+=tone*sunColor*isHair*.12*saturate(.6-dot(normal,sunDir));
    #endif
    if(honey>.01){
      // Full of honeydew: bend the view through a ball of it, then see the garden and the sun behind, stained by depth.
      vec3 smoothN=normalize(vNormal),in1=refract(-eyeDir,smoothN,.72);float path=-2.*dot(smoothN,in1);
      vec3 out1=refract(in1,-normalize(smoothN+in1*path),1.39);if(dot(out1,out1)<.1)out1=in1;
      vec3 stain=exp(-vec3(.3,1.35,5.5)*(path*.85+.22)),light=vec3(0.);
      #ifdef ENVMAP_TYPE_CUBE_UV
        light+=textureCubeUV(envMap,envMapRotation*inverseTransformDirection(out1,viewMatrix),.3).rgb*envMapIntensity*.85;
      #endif
      #if NUM_DIR_LIGHTS>0
        light+=sunColor*(pow(saturate(dot(out1,sunDir)),9.)*.5+.022*(1.+dot(-smoothN,sunDir)));
      #endif
      glow+=stain*light*honey*mix(.75,1.1,patch2.b);
    }
    totalEmissiveRadiance+=glow;`)
    .replace('#include <lights_physical_fragment>',/* glsl */`#include <lights_physical_fragment>
    float graze=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);
    vec3 shine=uShine[who];
    float limb=isShell*(1.-clamp(isPlate+vMore.y+vMore.z,0.,1.));
    shine=mix(shine,vec3(dot(shine,vec3(.4,.35,.25))),max(limb*.65,who==0?isPlate*.75:0.));
    if(who==1)shine=mix(shine,vec3(.11,.07,.2),graze*.7);
    if(who==3)shine=mix(shine,vec3(.13,.07,.22),graze*.8);
    material.specularColor=mix(vec3(isEye>.5?.022:.045),shine*mix(.35,1.4,fine.a)*(1.-.5*vMore.w)*(1.-.6*dust)*(1.-.75*fur.r)*(1.-.5*fur.g),isShell*(1.-honey))*(1.-.8*cut);
    material.specularF90=mix(1.,.55,isShell)*(1.-.75*max(isLeaf,isBark));
    material.sheenColor=uDown[who]*isShell*(1.-honey)*(mix(.03,.14,patch2.b)*(1.-.6*isPlate)+.7*fur.r)*(1.-vMore.w);
    material.sheenRoughness=.42;`)
    .replace('#include <aomap_fragment>',/* glsl */`
    reflectedLight.indirectDiffuse*=open;reflectedLight.indirectSpecular*=open;sheenSpecularIndirect*=open;
    reflectedLight.directSpecular*=mix(1.,vSkin.x,.6);`)
}

// ---- Drawing ----
const look=[0,0,0]
function put(b:Batch,g:T.BufferGeometry,m:T.Matrix4){
  let bin=b.bins.get(g)
  if(!bin||bin.n===bin.mesh.instanceMatrix.count){
    const old=bin?.mesh,mesh=new T.InstancedMesh(g,shell,old?old.instanceMatrix.count*2:8)
    mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(mesh.count*3),3)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true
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
interface Gait {x:number;z:number;angle:number;walk:number;phase:number;speed:number;run:number;goX:number;goZ:number;sway:number;kick:number;feet:Foot[]}
const herds=new WeakMap<Batch,{last?:{n:number};seen:Map<string,number>;gaits:Map<string,Gait>}>()
const stride=.29,hold=.52 // body travel per radian of gait, and the share of a step spent on the ground
const wrap=(a:number)=>a-2*PI*Math.round(a/(2*PI))

// Feet stay exactly where they landed until it's their turn to step, whatever speed the caller moves at.
function pace(g:Gait|undefined,x:number,z:number,angle:number,s:number,walk:number,reach:number,still:boolean):Gait{
  const fx=sin(angle),fz=cos(angle),sweep=hold*2*PI*stride
  const home=(l:typeof legs[number],lead:number,i:number)=>{
    const lx=l.side*l.x*reach+.03*sin(i*5+look[1]*40),lz=l.z*reach+.04*sin(i*3+look[1]*25)
    return [x+(lx*fz+lz*fx+(g?g.goX:fx)*lead)*s,z+(lz*fz-lx*fx+(g?g.goZ:fz)*lead)*s]
  }
  if(!g||hypot(x-g.x,z-g.z)>1.6*s){
    // First sight of this ant: freeze it in mid stride from walk alone.
    g=undefined
    return {x,z,angle,walk,phase:walk,speed:0,run:still?0:.6,goX:fx,goZ:fz,sway:0,kick:0,feet:legs.map((l,i)=>{
      const t=((walk/(2*PI)+(l.first?0:.5))%1+1)%1,air=t>hold,u=air?(t-hold)/(1-hold):0
      const [px,pz]=home(l,(air?-.5+u:.5-t/hold)*sweep*(still?.45:1),i)
      return {x:px,z:pz,fromX:px,fromZ:pz,swing:air&&!still?u:-1}
    })}
  }
  const dx=(x-g.x)/s,dz=(z-g.z)/s,move=hypot(dx,dz),step=walk-g.walk
  // Legs that turn over while the body is held in place slip, like an ant scrabbling at an edge.
  const slip=step>0&&step<1.6?step*clamp(1-move/(step*.02)):0,turn=min(1.3,move/stride+slip),busy=turn>.004
  if(move>1e-4){const q=min(1,move*8);g.goX=mix(g.goX,dx/move,q);g.goZ=mix(g.goZ,dz/move,q)}
  else if(slip){g.goX=fx;g.goZ=fz}
  const spin=wrap(angle-g.angle)
  g.sway+=(clamp(-spin*5,-.5,.5)-g.sway)*.16
  g.kick+=(clamp((g.speed-move)*5,-.45,.45)-g.kick)*.2
  g.speed+=(move-g.speed)*.25;g.run+=((busy?1:0)-g.run)*.12
  g.phase+=turn;g.x=x;g.z=z;g.angle=angle;g.walk=walk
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

// Castes are built differently. major grows the head and jaws, slim narrows the body, leg lengthens the legs.
const castes:Record<string,{major:number;slim:number;leg:number;jaw:number;tail:number}>={
  worker:{major:0,slim:1,leg:1,jaw:1,tail:1},
  champion:{major:.4,slim:1.05,leg:1.05,jaw:1.32,tail:.92},
  helmet:{major:1,slim:1.1,leg:1,jaw:1.75,tail:.94},
  runner:{major:0,slim:.78,leg:1.3,jaw:.85,tail:.86},
  leaf:{major:.4,slim:1,leg:1.05,jaw:1.15,tail:.94},
  bark:{major:.4,slim:1.1,leg:.95,jaw:1.1,tail:1.02}
}
const root=new T.Matrix4(),back=new T.Matrix4(),frame=new T.Matrix4(),skull=new T.Matrix4(),tail=new T.Matrix4(),part=new T.Matrix4(),at=new T.Matrix4(),limb=new T.Matrix4(),none=new T.Matrix4()

// pitch tips the nose down. floor gives the ground height at a point, so each foot can find its own footing.
export function ant(b:Batch,id:string,x:number,y:number,z:number,angle:number,k:number,walk:number,gear='',hero=false,time=0,roll=0,
  pitch=0,floor?:(x:number,z:number)=>number){
  const who=colonies[+id]?+id:4,q=hero||k>.6?1:0,s=hero?k*1.5:k,c=castes[gear]??castes[hero?'champion':'worker']
  let herd=herds.get(b)
  if(!herd)herds.set(b,herd={seen:new Map(),gaits:new Map()})
  if(!herd.last?.n)herd.seen.clear() // the batch was cleared, so this is a new frame
  const kin=id+gear+hero,nth=herd.seen.get(kin)??0
  herd.seen.set(kin,nth+1)
  const seed=(who*.37+nth*.618+gear.length*.21)%1
  look[0]=who;look[1]=seed;look[2]=hero?1:0
  const g=pace(herd.gaits.get(kin+nth),x,z,angle,s,walk,c.leg,!hero)
  herd.gaits.set(kin+nth,g)
  root.compose(spot.set(x,y,z),quat.setFromEuler(euler.set(pitch,angle,roll,'YXZ')),size.set(s,s,s))
  back.copy(root).invert()

  const t=(time||performance.now()/1000)+seed*40,run=g.run,beat=g.phase
  const tumble=abs(roll)>.2||!!floor&&y-floor(x,z)>.35*s,flail=tumble?1:0
  const tall=(c.leg-1)*.33-.025*run+.012*sin(t*1.7)*(1-run),bob=.02*cos(beat*2+.6)*run
  place(frame,none,.018*sin(beat)*run,tall+bob,0,.02*sin(beat*2)*run+g.kick*.25,.035*sin(beat)*run,.03*cos(beat)*run)
  const draw=(name:string,make:()=>T.BufferGeometry,m:T.Matrix4)=>put(b,shape(name+q,make),part.multiplyMatrices(root,m))

  herd.last=draw('thorax'+(who===0)+hero,()=>thorax(q,who===0,hero),place(at,frame,0,0,0,0,0,0,c.slim,1,1))
  // The abdomen is heavy, so it swings late.
  place(tail,frame,0,.432,-.6,-.1+g.kick*.8+.045*sin(beat*2-1.3)*run+.02*sin(t*1.3),g.sway+.06*sin(beat-1.1)*run,.05*sin(beat-.9)*run)
  draw('abdomen'+(who===2),()=>abdomen(q,who===2),place(at,tail,0,0,0,0,0,0,c.tail*mix(1,c.slim,.8),c.tail,c.tail))

  const major=c.major,gaze=.16*sin(t*.61+seed*9)*sin(t*.23)-g.sway*.5,grow=1+.3*major
  place(skull,frame,0,.518+.03*major,.485,.62-.1*major+.07*sin(t*.83)-.25*g.kick-.2*flail,gaze,.08*sin(t*.47+1))
  skull.multiply(limb.makeTranslation(0,-.005,.185*(1+.25*major)))
  draw('head'+major,()=>head(q,major),place(at,skull,0,0,0,0,0,0,mix(1,c.slim,.5)))
  const bite=.16+.13*sin(t*2.1)*sin(t*.9)+.34*max(0,sin(t*.7+seed*6))**12+.35*flail+.1*run
  for(const side of [-1,1]){
    const wide=mix(1,c.slim,.5)
    draw('jaw',()=>jaw(q),place(at,skull,side*.088*bulk(major)**.8*wide,-.022,.168,0,side*(gear==='leaf'?.1:bite),side<0?PI:0,c.jaw))
    // Elbowed antennae: tapping ahead when calm, reaching when running, swept back by a hard stop or a hit.
    const n=side*1.9+seed*11,a=sin(t*2.7+n)*.5+sin(t*4.3+n*2)*.3,h=sin(t*3.4+n*1.7)*.5+sin(t*7.1+n)*.22*(1-.4*run),fold=clamp(abs(g.kick)*2+flail)
    const base=point(skull,side*socket[0]*wide,socketHeight(major)-.004,socket[1])
    const d1=unit([side*(.72+.2*a+.25*fold),.5+.16*h+.1*run,.62-.12*a-.9*fold]),long=scapeLength*mix(1,c.leg,.5)*grow**.5
    const elbow:V=[base[0]+d1[0]*long,base[1]+d1[1]*long,base[2]+d1[2]*long]
    const d2=unit([side*(.12+.42*a),-.62+.42*h+.35*run,.95-.3*fold]),reach=whipLength*mix(1,c.leg,.5)*grow**.5
    draw('scape',()=>scape(q),bone(limb,none,base,elbow,[0,1,0],scapeLength,1.05))
    draw('whip',()=>whip(q),bone(limb,none,elbow,[elbow[0]+d2[0]*reach,elbow[1]+d2[1]*reach,elbow[2]+d2[2]*reach],[0,1,0],whipLength,1.05))
  }

  legs.forEach((l,i)=>{
    const f=g.feet[i],hip=point(frame,l.side*l.hip[0]*c.slim,l.hip[1],l.hip[2])
    const lift=f.swing>=0?sin(PI*min(1,f.swing)):0
    const foot=point(back,f.x,floor?floor(f.x,f.z):y,f.z)
    if(!floor)foot[1]=0
    if(tumble){
      foot[0]=l.side*l.x*.8;foot[1]=.12+.2*sin(t*17+i*2.1);foot[2]=l.z*.85+.16*cos(t*17+i*2.1)
    }
    foot[1]+=.012+lift*(.13+.05*run)
    const thigh=l.femur*c.leg,shin=l.tibia*c.leg,toe=l.tarsus*mix(1,c.leg,.7)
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
    const thick=mix(1,c.slim,.7)*(l.row?1:1.08)
    draw('femur',()=>femur(q),bone(limb,none,hip,knee,u,femurLength,thick))
    draw('tibia',()=>tibia(q),bone(limb,none,knee,ankle,u,tibiaLength,thick))
    draw('tarsus',()=>tarsus(q),bone(limb,none,ankle,foot,[0,1,0],tarsusLength,thick))
  })

  if(gear==='leaf')draw('leaf',()=>leaf(q),place(at,skull,.0,-.02,.36,-1.05,.5,.18,1.05))
  if(gear==='bark'){
    const plates=[[0,.5,.24,.19,.19,.16,.08],[0,.5,.02,.17,.17,.17,.02],[0,.42,-.2,.15,.185,.15,-.16]]
    for(const [px,py,pz,w,h,d,rx] of plates)draw('bark',()=>bark(q),place(at,frame,px,py,pz,rx,.05*sin(pz*30),0,w,h,d))
    draw('bark',()=>bark(q),place(at,tail,0,.02,-.24,-.06,.06,0,.27,.27,.2))
    draw('bark',()=>bark(q),place(at,tail,.01,.0,-.5,-.16,-.08,.05,.245,.245,.17))
  }
}
// Height of the antenna sockets on a head.
const sockets=new Map<number,number>()
function socketHeight(major:number){
  let y=sockets.get(major)
  if(y===undefined)sockets.set(major,y=hit(headField(major),[socket[0],0,socket[1]],[0,1,0])[1])
  return y
}
