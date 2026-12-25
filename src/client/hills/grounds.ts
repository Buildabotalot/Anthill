import { sandy, tufted, woven } from '../detail.ts'
// How far into the water a point is. Below 0 is dry. The edge wanders, and it's the same for the stone and the water.
export const shore=`
  float shore(sampler2D pool,vec2 p){
    float r=length(p),rag=.2*(swept(p*2.7).z-.5)+.07*(swept(p*9.).z-.5);
    // Paths cross it dry, and it stops at the curb.
    return min(textureLod(pool,p/14.+.5,0.).r*2.-.62,((r<4.6?3.98:6.66)-r)*1.5-.06)+rag;}`
// What each hill is made of. Each piece of shader starts from its photo (tone) and sets the look of the ground:
// tone, how a worn path looks (track), how damp it is (wet) and how it's raised (relief).
// push is how the surface climbs, for edges that relief would leave jagged. tools are functions it needs.
// row is the distance from the middle of the hill, way points outward and steep is 0 on ledges.
export const grounds:Record<string,{photo:'soil'|'sand'|'litter'|'stone'|'cloth';rough:number;shine?:number;bulge:number;look:string;tools?:string}>={
  // Dug and raked into rows that follow the ledges.
  g:{photo:'soil',rough:.8,bulge:.13,look:`
    float ridge=.5+.5*sin((row+.13*speckle(vGround.xz*1.3))*13.);
    float lum=dot(tone,vec3(.33));tone=mix(vec3(lum),tone,.55)*vec3(.55,.45,.375)*(.5+.75*ridge)*(.8+.4*big)*mix(1.,.75+.5*rill,steep);
    relief=.05*ridge*(1.-wear);
    track=mix(vec3(dot(track,vec3(.33))),track,.5)*vec3(.56,.455,.375);
    wet=.8*smoothstep(1.5,0.,vGround.y+big);`},
  // Rotting leaves, black coffee grounds and straw, in layers where the side is cut.
  c:{photo:'litter',rough:1.,bulge:.17,look:`
    float heap=speckle(vGround.xz*.62+3.)+.3*(small-.5),layer=speckle(vec2(vGround.y*5.+big*2.,atan(way.x,way.y)*3.));
    float hay=smoothstep(.68,.74,speckle(vGround.xz*.8+31.)+.2*(small-.5));
    vec3 coffee=texture2D(dirt,vMapUv*2.1).rgb*vec3(.3,.23,.2);
    tone=mix(mix(vec3(grit),tone,.45)*vec3(1.22,.93,.64),coffee,smoothstep(.52,.6,heap));
    tone=mix(tone,vec3(.52,.38,.17)*(.3+1.5*grit),hay*.75);
    tone*=mix(1.,.45+.9*layer,min(1.,steep*2.));
    // Close up, the brown part is torn leaves and straw with a bit of eggshell or peel in it. The black part is crumbs.
    float dark=smoothstep(.52,.6,heap);crumb=.1+.9*dark;
    for(int i=0;i<2;i++){
      float size=i==0?.34:.12,some=(1.-smoothstep(size*.06,size*.16,pixel))*(1.-dark)*(1.-.85*wear);
      if(some<=0.)continue;
      vec4 k=flaked(here/size+float(i)*5.3,hay>.5?.1:.4,hx/size,hy/size);if(k.z<=0.||i==0&&k.z>.75){if(i==1)tone*=mix(1.,.35,some);continue;}
      float own=fract(k.z*37.),vein=abs(fract(k.y*3.5+abs(k.x)*1.2)-.5);
      vec3 bit=own<.3?vec3(.20,.095,.04):own<.55?vec3(.36,.18,.065):own<.75?vec3(.47,.29,.11):own<.91?vec3(.11,.06,.03):own<.96||i==0?vec3(.17,.19,.06):vec3(.62,.56,.46);
      bit=mix(bit,vec3(.6,.42,.15)*(.6+.7*own),hay);
      bit*=.72+.5*swept(k.xy*vec2(3.,5.)+own*30.).z;
      // Leaves have a rib and veins, straw has long fibers.
      if(hay>.5)bit*=.7+.6*swept(vec2(k.x*4.,k.y*.7+own*9.)).z;
      else if(own<.95)bit*=mix(1.55,1.,smoothstep(.02,.07,abs(k.x)))*(1.+.38*smoothstep(.09,.03,vein));
      tone=mix(tone,bit*k.w,some);
      lean=mix(lean,(vec2(fract(own*17.),fract(own*29.))-.5)*1.1+vec2(k.x*.4,0.),some);crumb*=1.-some;
      if(i==0&&some>.99)break;
    }
    track=mix(vec3(.47,.35,.23)*(.25+dot(track,vec3(.33))),tone,.45);
    wet=.5*smoothstep(1.,0.,vGround.y+big);`},
  // A gingham cloth, still showing where it was folded, pleated where it drops and grass stained at the hem.
  // It's woven the way real gingham is: every thread is one color, and pink is where red ones cross cream ones.
  p:{photo:'cloth',rough:.5,bulge:0,tools:woven,look:`
    vec2 q=vLocal.xz+.16*(vec2(speckle(vGround.xz*.8),speckle(vGround.zx*.8+7.))-.5);
    const float size=1.25,thread=size/72.;
    float a,b;bool warp;vec2 id=weave(q/thread,a,b,warp);
    float seen=1.-smoothstep(.3,.62,length(fwidth(q))/thread);
    // Far off, each check is one flat color. Close up, each thread has its own.
    vec2 edge=fwidth(q/size)*.7+.004,flat_=smoothstep(.25-edge,.25+edge,abs(fract(q/size)-.5)),own=step(.25,abs(fract((id+.5)/72.)-.5));
    vec3 cream=vec3(.70,.64,.52),red=vec3(.44,.17,.135);
    tone=mix(cream,red,.5*(flat_.x+flat_.y))*.93;
    if(seen>0.){
      float number=warp?id.x:id.y+500.,along=(warp?q.y:q.x)/thread;
      float slub=swept(vec2(along*.11,number*3.7)).z,h=max(0.,sqrt(max(0.,1.-a*a*(1.25-.35*slub)))*.62+.38*(1.-b*b));
      vec3 yarn=mix(cream,red,warp?own.x:own.y)*(.98+.3*speck(vec2(number,3.)));
      // Fibers wind around the thread.
      float wind_=along*4.2+a*2.3,fiber=.55*swept(vec2(wind_*2.,a*1.7+number)).z+.45*swept(vec2(wind_*7.,a*3.+number*2.)).z;
      tone=mix(tone,yarn*(.55+.9*fiber)*(.36+.86*h),seen);
      vec2 roll=vec2(a*1.05+.5*(fiber-.5),b*.75);lean=seen*(warp?roll:roll.yx);
    }
    float pleat=sin(atan(way.x,way.y)*27.+5.*speckle(way*3.+row*.4)),fold=min(abs(abs(q.x)-4.3),abs(abs(q.y)-4.3));
    // Small creases, sharp on one side, from being bunched up in a basket.
    float crease=1.-abs(2.*speckle(vGround.xz*.9+3.*speckle(vGround.zx*.35))-1.);crease*=crease*crease;
    tone*=(1.-.2*steep*(.5-.5*pleat))*(.86+.24*big);
    relief=.035*pleat*min(1.,steep*2.)+.03*exp(-fold*fold*500.)+.05*speckle(vGround.xz*1.4+9.)+.022*crease;
    // Someone put a mug down here, spilled some tea and dropped a berry. It soaked in along the threads.
    if(length(q-vec2(-4.9,5.4))<3.2||length(q-vec2(2.9,5.55))<.8){
      vec2 soak=(floor(q/thread*.5)*2.+1.)*thread;
      float wick=speckle(soak*3.)*.5+.3*speckle(soak*9.)+.2*speck(floor(soak/thread));
      float mug=abs(length(soak-vec2(-5.6,5.9))-1.75)-.1*wick,tea=length(soak-vec2(-3.9,4.6))-.35-.3*wick,berry=length((soak-vec2(2.9,5.55))*vec2(1.,1.25))-.3-.34*wick;
      float brown=max(.55*smoothstep(.06,-.02,mug)*smoothstep(.2,.55,speckle(way*2.6+4.)),.42*smoothstep(.02,-.03,tea)+.4*smoothstep(.05,0.,abs(tea+.02)));
      tone=mix(tone,tone*vec3(.70,.47,.26),brown);
      tone=mix(tone,tone*vec3(.62,.2,.27),.75*smoothstep(.02,-.03,berry)+.25*smoothstep(.05,0.,abs(berry+.02)));
    }
    tone=mix(tone,tone*vec3(.36,.42,.16),.8*smoothstep(.3,0.,vGround.y)*smoothstep(.45,.8,speckle(vGround.xz*1.7)+.25*small)*smoothstep(6.8,8.6,max(abs(vLocal.x),abs(vLocal.z))));
    // Many feet leave it gray and a little flattened.
    track=mix(tone,vec3(dot(tone,vec3(.33))),.25)*vec3(.84,.77,.66);`},
  // Bark chips over sawdust.
  w:{photo:'litter',rough:1.2,bulge:.15,look:`
    float chip=dot(tone,vec3(.33)),dust=smoothstep(.5,.72,speckle(vGround.xz*.7+11.)+.25*(small-.5));
    tone=mix(vec3(.13,.075,.045),vec3(.68,.47,.27),smoothstep(.03,.42,chip));
    tone=mix(tone,vec3(.62,.44,.25)*(.62+.5*small),dust*.65);
    // Close up: strips of bark over chips and sawdust.
    crumb=.1;
    for(int i=0;i<2;i++){
      float size=i==0?.36:.05,some=(1.-smoothstep(size*.06,size*.16,pixel))*(1.-.85*wear);
      if(some<=0.)continue;
      vec4 k=flaked(here/size+float(i)*7.1,.3,hx/size,hy/size);
      if(k.z<=(i==0?.35+.5*dust:.1)){if(i==1)tone*=mix(1.,.45+.6*swept(here/.012).z,some);continue;}
      float own=fract(k.z*37.),fiber=swept(vec2(k.x*(i==0?5.:3.)+own*40.,k.y*.8)).z*.6+.4*swept(vec2(k.x*13.+own*20.,k.y*1.7)).z;
      vec3 bit=i==0?mix(vec3(.10,.05,.028),vec3(.25,.14,.075),own):mix(vec3(.33,.185,.08),vec3(.60,.40,.205),own);
      bit*=(.5+fiber)*(i==0?.8+.5*smoothstep(.5,.9,abs(k.x)):1.);
      tone=mix(tone,bit*k.w,some);lean=mix(lean,(vec2(fract(own*17.),fract(own*29.))-.5)*1.1+vec2(k.x*.5+(fiber-.5)*.5,0.),some);
      if(some>.99)break;
    }
    tone*=(.75+.4*big)*mix(1.,.7+.3*rill,steep);
    track=mix(vec3(.6,.43,.25)*(.66+1.3*dot(track,vec3(.33))),tone,.45);
    wet=.4*smoothstep(1.,0.,vGround.y+big);`},
  // Cut stone in round tiers, with moss in the joints and pools on the ledges.
  b:{photo:'stone',rough:1.1,shine:.35,bulge:0,tools:shore+tufted+`
    const float courses[11]=float[11](0.,.55,1.36,1.9,2.45,4.12,4.7,5.3,6.82,7.35,9.);
    // How far a point is from the nearest joint, and a number for the stone it's on.
    vec2 stones(vec2 p){
      float r=length(p),lo=0.,hi=courses[1],k=0.;
      for(int i=1;i<10&&r>courses[i];i++){lo=courses[i];hi=courses[i+1];k=float(i);}
      float n=max(5.,floor(2.03*(lo+hi))),u=(atan(p.x,p.y)/6.2832+.5)*n+k*.37;
      float side=k<1.?9.:(.5-abs(fract(u)-.5))*6.2832*r/n,end=min(k<1.?9.:r-lo,k>8.?9.:hi-r);
      return vec2(min(side,end),speck(vec2(mod(floor(u),n)*(k<1.?0.:1.)+3.,k*7.+1.)));
    }
    float stands(vec2 p){return smoothstep(0.,.085,stones(p).x);}`,look:`
    vec2 spot=vLocal.xz,bent=spot+.09*(vec2(speckle(spot*2.2),speckle(spot.yx*2.2+9.))-.5)+.03*(vec2(speckle(spot*11.),speckle(spot*11.+40.))-.5),cut=stones(bent);float up=smoothstep(0.,.085,cut.x),own=cut.y;const float dx=.01;
    if(up<1.&&pixel<.07)push=vec3(stands(bent+vec2(dx,0.))-up,0.,stands(bent+vec2(0.,dx))-up)/dx*.045;
    float gray=dot(tone,vec3(.33));
    // Each block came out of the quarry a little different, and its edges have worn pale.
    tone=mix(vec3(gray),tone,.4)*mix(vec3(1.06,1.03,.97),vec3(.94,1.,1.05),fract(own*7.))*(.62+.34*own)*(.84+.32*big);
    tone*=(1.+.22*smoothstep(.16,.07,cut.x)*(.4+.6*small))*mix(.3,1.,smoothstep(0.,.05,cut.x));
    float crust=swept(spot*2.6+20.).z+.3*swept(spot*11.).z;
    if(crust>.9)tone=mix(tone,mix(vec3(.50,.52,.40),vec3(.55,.40,.15),step(.72,own))*(.7+.6*speckle(spot*60.)),.6*smoothstep(1.,1.06,crust+.14*speckle(spot*37.))*(1.-wear));
    // Moss starts in the joints and creeps out where it stays damp.
    float grow=.3*smoothstep(.46,.92,swept(spot*1.05+5.).z)*(.35+.9*swept(spot*5.).z)+.048-.2*wear,moss=0.;
    if(grow+.03>cut.x){
      vec4 tuft;float seen;vec3 green=tufted(here,hx,hy,pixel,tuft,seen);
      // Single tufts stand out along the edge of a patch.
      moss=smoothstep(0.,.012,grow-.06+.06*speckle(spot*24.)-cut.x+.05*seen*(tuft.z-.55));
      tone=mix(tone,green,moss*.95);push*=1.-.8*moss;lean+=tuft.xy*seen*moss*.8;
    }
    // Under the pools, and in a band around them that soaks it up, the stone is dark.
    float level=row<4.6?2.45:1.04,damp=0.;
    if((row<4.6?row>2.2&&row<4.1:row>5.&&row<6.8)&&vGround.y<level+.14){
      float deep=shore(pool,spot);
      damp=smoothstep(-.16,-.02,deep)*smoothstep(level+.14,level+.02,vGround.y);
      tone*=mix(vec3(1.),vec3(.52,.56,.42),step(vGround.y,level)*smoothstep(0.,.7,deep));
    }
    track=mix(tone,vec3(dot(tone,vec3(.33))),.3)*vec3(1.05,1.,.9);
    // Water spills over the rim and streaks the stone below.
    float spill=smoothstep(.5,.66,speckle(way*7.+3.)+.12*rill)*min(1.,steep*2.);
    wet=max(max(.55*smoothstep(1.2,.1,vGround.y+big*.8),.6*spill)*(1.-wear),.9*damp);glint=.4*wet*(1.-moss);`},
  // Raked play sand, damp enough to build with low down. Close up, it's thousands of separate grains.
  s:{photo:'sand',rough:.8,bulge:.09,tools:sandy,look:`
    float comb=sin((vGround.x*.75+vGround.z*.66+.35*sin(vGround.x*.9)+.3*sin(vGround.z*1.3))*19.);
    tone*=vec3(1.24,1.07,.81)*(.68+.58*big)*(.82+.5*grit)*mix(1.,.62+.7*rill,min(1.,steep*2.4));
    relief=.016*comb*(1.-wear)*(1.-min(1.,steep*3.));
    tone*=1.+.09*comb*(1.-wear)*(1.-min(1.,steep*3.));
    float tall=0.;sandy(here,hx,hy,pixel,tone,lean,glint,tall);
    track=tone*vec3(.86,.8,.74);
    wet=.8*smoothstep(1.15,.35,vGround.y+big*.7)*step(.02,vGround.y+.02*steep);`}
}
