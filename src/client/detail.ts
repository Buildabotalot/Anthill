import * as T from 'three'
// What surfaces are made of when the camera gets close: finer copies of a photo, and grains.
// Each layer fades out before its pieces get smaller than a pixel, so nothing sparkles from far away.
export const finer=`
  // Brighter and darker specks from finer copies of a photo, compared with what's around them.
  const mat2 turn1=mat2(.8,.6,-.6,.8),turn2=mat2(.28,.96,-.96,.28);
  float finer(sampler2D m,vec2 uv,vec2 dx,vec2 dy){
    vec3 k=vec3(.33);vec2 one=turn1*uv*4.3,two=turn2*uv*17.;
    return clamp(dot(textureGrad(m,one,turn1*dx*4.3,turn1*dy*4.3).rgb,k)/max(.015,dot(textureLod(m,one,5.).rgb,k)),.25,2.6)*
      clamp(dot(textureGrad(m,two,turn2*dx*17.,turn2*dy*17.).rgb,k)/max(.015,dot(textureLod(m,two,5.).rgb,k)),.25,2.6)*.35+.65;}`
// Five tiles, drawn once when the game starts: round grains, broken ones, torn flakes, splinters and smooth noise.
// Reading them is far quicker than working them out at every pixel, and from far off they blend instead of sparkling.
export const pieces={value:(()=>{
  const n=1024,data=new Uint8Array(n*n*4*5),words=new Uint32Array(data.buffer),high=new Float32Array(n*n)
  let seed=7
  const r=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},soft=(x:number)=>{const t=Math.min(1,Math.max(0,x));return t*t*(3-2*t)}
  // Calls each() for every pixel of the tile near a point, with how far off it is, in cells.
  // Long pieces only need the band they lie in: across, along and how they're turned.
  const near=(cell:number,x:number,y:number,across:number,along:number,c:number,s:number,each:(i:number,u:number,v:number,dx:number,dy:number)=>void)=>{
    const wide=Math.abs(c)*across+Math.abs(s)*along,tall=Math.abs(s)*across+Math.abs(c)*along
    for(let j=Math.ceil((y-tall)*cell);j<(y+tall)*cell;j++){
      const dy=j/cell-y,row=((j+n)%n)*n;let a=-wide,b=wide
      if(Math.abs(c)>.01){const m=-dy*s/c,k=across/Math.abs(c);a=Math.max(a,m-k);b=Math.min(b,m+k)}
      if(Math.abs(s)>.01){const m=dy*c/s,k=along/Math.abs(s);a=Math.max(a,m-k);b=Math.min(b,m+k)}
      for(let i=Math.ceil((x+a)*cell),e=(x+b)*cell;i<e;i++){const dx=i/cell-x;each(row+(i+n)%n,dx*c+dy*s,dy*c-dx*s,dx,dy)}
    }
  }
  for(const [layer,chip] of [[0,0],[1,.6]]){
    const o=layer*n*n*4;high.fill(0)
    words.fill(0x80008080,layer*n*n,(layer+1)*n*n)
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const a=r(),t=6.283*r(),c=Math.cos(t),s=Math.sin(t),size=.42+.44*r(),up=.4*(r()-.5)+.2,own=255*r()
      near(32,x+.1+.8*a,y+.1+.8*r(),size,size,c,s,(i,u,v,dx,dy)=>{
        // No two are the same size or shape.
        u*=1+.5*a
        const far=((1-chip)*Math.sqrt(u*u+v*v)+chip*Math.max(Math.abs(u)*.87+Math.abs(v)*.5,Math.abs(v)))/size
        const h=(1-far*far)*size+up
        if(far>=1||h<=high[i])return
        const flat=(l:number)=>l+(Math.floor(l*2.2+.5)/2.2-l)*chip*.7
        high[i]=h;i=o+i*4
        data[i]=128+127*flat(dx/size);data[i+1]=128+127*flat(dy/size);data[i+2]=255*Math.min(1,h);data[i+3]=own
      })
    }
  }
  // Noise with its slope beside it, so a ripple takes one read and not three.
  const spots=Array.from({length:1024},r),spot=(x:number,y:number)=>spots[(y&31)*32+(x&31)],o=4*n*n*4
  for(let i=0;i<n*n;i++){
    const x=(i%n)/32,y=Math.floor(i/n)/32,c=Math.floor(x),d=Math.floor(y),u=x-c,v=y-d,s=u*u*(3-2*u),t=v*v*(3-2*v)
    const e=spot(c,d),f=spot(c+1,d)-e,g=spot(c,d+1)-e,h=spot(c+1,d+1)-e-f-g
    const k=o+i*4;data[k]=128+63*6*u*(1-u)*(f+h*t);data[k+1]=128+63*6*v*(1-v)*(g+h*s);data[k+2]=255*(e+f*s+g*t+h*s*t);data[k+3]=255
  }
  const t=new T.DataArrayTexture(data,n,n,5);t.wrapS=t.wrapT=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true
  // Flakes can't be seen until you're close, so they're drawn after the first picture is up.
  const flakes=(layer:number,slim:number)=>{
    const o=layer*n*n*4,all=Array.from({length:256},(_,i)=>({x:i%16+r(),y:(i>>4)+r(),t:6.283*r(),w:slim*(.6+.8*r()),l:.45+.5*r(),up:.02+.98*r(),a:9*r()}))
    high.fill(0);words.fill(0xff008080,layer*n*n,(layer+1)*n*n)
    // First which piece is on top, then the shade of those above it.
    for(const shade of [false,true])for(const p of all){
      const c=Math.cos(p.t),s=Math.sin(p.t)
      near(64,p.x,p.y,p.w*1.2+(shade?.12:0),p.l*1.2+(shade?.12:0),c,s,(i,u,v)=>{
        if(p.up<=high[i])return
        u/=p.w;v/=p.l
        // Their edges are torn.
        let away=Math.max(Math.abs(u)+v*v*.55,Math.abs(v))-1
        if(away>(shade?.2+.12/p.w:.2))return
        if(away>-.2)away+=.075*(Math.sin(u*7+p.a)+Math.sin(v*17+p.a*3)+.6*Math.sin(v*41+u*13+p.a*5))
        if(shade)data[o+i*4+3]*=.3+.7*soft(away*p.w/.12)
        else if(away<0){high[i]=p.up;data[o+i*4]=128+127*Math.max(-1,Math.min(1,u));data[o+i*4+1]=128+127*Math.max(-1,Math.min(1,v));data[o+i*4+2]=255*p.up}
      })
    }
    t.addLayerUpdate(layer);t.needsUpdate=true
  }
  t.onUpdate=()=>{t.onUpdate=null;setTimeout(()=>flakes(2,.36),500);setTimeout(()=>flakes(3,.11),800)}
  return t
})()}
// heaped: grains lying in a heap. xy is how the top one leans, z how high it stands (0 between them) and w a number that's its own.
// chip goes from round grains (0) to broken ones with flat faces (1).
// flaked: flat pieces lying over each other. xy runs across and along the top one, z is its own number (0 where there's none)
// and w is the shade from those above it. slim ones are splinters.
// dx and dy are how far p moves from one pixel to the next. Inside an if or a loop they have to be worked out beforehand.
export const heaped=`
  uniform sampler2DArray pieces;
  // Reads one pixel of a tile, from a smaller copy when that's all you can see. The big one would be slow from afar.
  vec4 exact(vec2 at,float k,float texels){int l=int(clamp(log2(texels+.01),0.,4.));return texelFetch(pieces,ivec3(ivec2(fract(at)*float(1024>>l)),int(k)),l);}
  vec4 heaped(vec2 p,float chip,vec2 dx,vec2 dy){
    float k=step(.28,chip);vec4 g=textureGrad(pieces,vec3(p/32.,k),dx/32.,dy/32.);
    return vec4(g.xy*2.-1.,g.z,exact(p/32.,k,32.*length(dx)).w);}
  vec4 heaped(vec2 p,float chip){return heaped(p,chip,dFdx(p),dFdy(p));}
  // Smooth noise. xy is its slope and z its height.
  vec3 swept(vec2 p){vec3 g=textureLod(pieces,vec3(p/32.,4.),2.).xyz;return vec3((g.xy*255.-128.)/63.,g.z);}
  vec4 flaked(vec2 p,float slim,vec2 dx,vec2 dy){
    // Fray the edges, or up close you'd see the tile's pixels in them.
    p+=.007*sin(p.yx*193.+3.*sin(p*83.));
    float k=slim<.2?3.:2.;vec4 g=textureGrad(pieces,vec3(p/16.,k),dx/16.,dy/16.);
    return vec4(g.xy*2.-1.,exact(p/16.,k,64.*length(dx)).z,g.w);}`
// Loose sand: small clear grains with bigger ones among them. tall is how high the top grain stands.
export const sandy=`
  void sandy(vec2 at,vec2 dx,vec2 dy,float pixel,inout vec3 tone,inout vec2 lean,inout float glint,inout float tall){
    float seen=1.-smoothstep(.0022,.0055,pixel);if(seen<=0.)return;
    vec4 g=heaped(at/.0085,.8,dx/.0085,dy/.0085),G=heaped(at/.021+4.,.4,dx/.021,dy/.021);
    if(G.z>.3&&G.w<.04+.14*speckle(at*3.))g=vec4(G.xy,G.z,G.w*5.);
    // Quartz mostly, clear or stained with iron, and here and there a dark one.
    vec3 own=g.w<.05?vec3(.4,.34,.3):g.w<.3?vec3(1.3,1.31,1.3):g.w<.65?vec3(1.08,1.04,.97):g.w<.82?vec3(1.1,.95,.77):vec3(.9,.87,.81);
    // Light gets through them, so they're bright at the edges and never very dark between.
    float h=clamp(g.z,0.,1.);
    tone*=mix(vec3(1.),own*(.62+.62*h)*(1.+.22*dot(g.xy,g.xy)),seen);
    lean+=g.xy*seen*.75;tall=h*seen;glint=max(glint,seen*step(.1,g.z)*step(.62,fract(g.w*31.)));
  }`
// Moss: tufts that are brushes of thin leaves pointing outward when you get close. Returns its color.
export const tufted=`
  vec3 tufted(vec2 at,vec2 dx,vec2 dy,float pixel,out vec4 tuft,out float seen){
    seen=1.-smoothstep(.01,.024,pixel);tuft=seen>0.?heaped(at/.036,0.,dx/.036,dy/.036):vec4(0.,0.,.5,.5);
    vec3 c=mix(vec3(.065,.085,.018),vec3(.21,.25,.05),mix(.45,clamp(tuft.z*1.25,0.,1.),seen))*(.7+.6*speckle(at*3.))*(.85+.3*tuft.w);
    float near=1.-smoothstep(.002,.005,pixel),out_=length(tuft.xy);if(near<=0.)return c;
    float turned=atan(tuft.y,tuft.x+.0001)*(1.+floor(out_*2.6));
    float leaf=.6*speckle(vec2(turned*5.,out_*2.6+tuft.w*90.))+.4*speckle(vec2(turned*13.,out_*6.+tuft.w*50.));
    return c*mix(1.,(.25+1.7*leaf*leaf+.3*leaf)*(1.2-.35*out_),near);}`
// Plain weave. Every thread runs over one and under the next. a goes across the top thread and b along it.
export const woven=`
  vec2 weave(vec2 p,out float a,out float b,out bool warp){
    vec2 c=floor(p),f=fract(p)*2.-1.;warp=mod(c.x+c.y,2.)<1.;
    a=warp?f.x:f.y;b=warp?f.y:f.x;
    return c;}`
