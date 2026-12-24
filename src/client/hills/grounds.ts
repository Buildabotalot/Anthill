// What each hill is made of. Each piece of shader starts from its photo (tone) and sets the look of the ground:
// tone, how a worn path looks (track), how damp it is (wet) and how it's raised (relief).
// row is the distance from the middle of the hill, way points outward and steep is 0 on ledges.
export const grounds:Record<string,{photo:'soil'|'sand'|'litter'|'stone'|'cloth';rough:number;shine?:number;bulge:number;look:string}>={
  // Dug and raked into rows that follow the ledges.
  g:{photo:'soil',rough:.8,bulge:.13,look:`
    float ridge=.5+.5*sin((row+.13*speckle(vGround.xz*1.3))*13.);
    tone*=vec3(.74,.55,.43)*(.5+.75*ridge)*(.8+.4*big)*mix(1.,.75+.5*rill,steep);
    relief=.05*ridge*(1.-wear);
    track=track*vec3(.62,.48,.37);
    wet=.8*smoothstep(1.5,0.,vGround.y+big);`},
  // Rotting leaves, black coffee grounds and straw, in layers where the side is cut.
  c:{photo:'litter',rough:1.,bulge:.17,look:`
    float heap=speckle(vGround.xz*.62+3.)+.3*(small-.5),layer=speckle(vec2(vGround.y*5.+big*2.,atan(way.x,way.y)*3.));
    float hay=smoothstep(.68,.74,speckle(vGround.xz*.8+31.)+.2*(small-.5));
    vec3 coffee=texture2D(dirt,vMapUv*2.1).rgb*vec3(.3,.23,.2);
    tone=mix(tone*vec3(1.6,1.12,.6),coffee,smoothstep(.52,.6,heap));
    tone=mix(tone,vec3(.60,.38,.10)*(.3+1.5*grit),hay*.75);
    tone*=mix(1.,.45+.9*layer,min(1.,steep*2.));
    track=mix(track*vec3(.62,.46,.32),tone,.3);
    wet=.5*smoothstep(1.,0.,vGround.y+big);`},
  // A gingham cloth, still showing where it was folded, pleated where it drops and grass stained at the hem.
  p:{photo:'cloth',rough:1.3,bulge:0,look:`
    vec2 q=vLocal.xz+.16*(vec2(speckle(vGround.xz*.8),speckle(vGround.zx*.8+7.))-.5),size=vec2(1.25);
    vec2 edge=fwidth(q/size)*.7+.012,band=smoothstep(.25-edge,.25+edge,abs(fract(q/size)-.5));
    float pleat=sin(atan(way.x,way.y)*27.+5.*speckle(way*3.+row*.4)),fold=min(abs(abs(q.x)-4.3),abs(abs(q.y)-4.3));
    tone=mix(vec3(.70,.64,.52),mix(vec3(.62,.40,.33),vec3(.43,.19,.15),band.x*band.y),max(band.x,band.y));
    tone*=(.9+.2*small)*(1.-.2*steep*(.5-.5*pleat))*(.86+.24*big);
    relief=.035*pleat*min(1.,steep*2.)+.03*exp(-fold*fold*500.)+.05*speckle(vGround.xz*1.4+9.);
    tone=mix(tone,vec3(.2,.23,.07),.55*smoothstep(.3,0.,vGround.y)*smoothstep(.45,.8,speckle(vGround.xz*1.7)+.25*small)*smoothstep(6.8,8.6,max(abs(vLocal.x),abs(vLocal.z))));
    track=tone*vec3(.8,.71,.58);`},
  // Bark chips over sawdust.
  w:{photo:'litter',rough:1.2,bulge:.15,look:`
    float chip=dot(tone,vec3(.33)),dust=smoothstep(.5,.72,speckle(vGround.xz*.7+11.)+.25*(small-.5));
    tone=mix(vec3(.13,.075,.045),vec3(.68,.47,.27),smoothstep(.03,.42,chip));
    tone=mix(tone,vec3(.62,.44,.25)*(.62+.5*small),dust*.65);
    tone*=(.75+.4*big)*mix(1.,.7+.3*rill,steep);
    track=vec3(.6,.43,.25)*(.66+1.3*dot(track,vec3(.33)));
    wet=.4*smoothstep(1.,0.,vGround.y+big);`},
  // Cut stone in round tiers, with moss in the joints.
  b:{photo:'stone',rough:1.1,shine:.4,bulge:0,look:`
    float turn=atan(way.x,way.y)/6.2832+.5,course=step(1.36,row)+step(1.9,row)+step(2.45,row)+step(4.14,row)+step(4.7,row)+step(5.3,row)+step(6.84,row)+step(7.35,row);
    float count=floor(5.+row*3.1),slab=fract(turn*count+course*.37),joint=1.-smoothstep(.012,.06,(.5-abs(slab-.5))*6.2832*row/count+.05*(small-.6));
    float lip=min(min(min(abs(row-1.36),abs(row-4.14)),min(abs(row-6.84),abs(row-2.45))),min(min(abs(row-1.9),abs(row-4.7)),min(abs(row-7.35),abs(row-5.3))));
    joint=max(joint*step(1.4,row),1.-smoothstep(.015,.045,lip+.02*(small-.5)));
    float gray=dot(tone,vec3(.33)),block=speck(vec2(floor(turn*count+course*.37),course+count));
    tone=mix(vec3(gray),tone,.3)*vec3(1.02,1.05,1.03)*(.56+.34*block)*(.85+.3*big);
    float moss=smoothstep(.5,.75,joint*.55+.55*speckle(vGround.xz*1.2+5.)+.2*small);
    relief=-.06*joint;
    tone=mix(tone*(1.-.5*joint),vec3(.17,.23,.07)*(.6+1.3*gray),moss*.85*(1.-wear));
    track=mix(vec3(gray),tone,.3)*vec3(.98,.95,.87);
    // Water spills over the rim and darkens the stone below.
    float spill=smoothstep(.5,.66,speckle(way*7.+3.)+.12*rill)*min(1.,steep*2.);
    wet=max(.75*smoothstep(1.6,.2,vGround.y+big),.85*spill)*(1.-wear);`},
  // Raked play sand, damp enough to build with low down.
  s:{photo:'sand',rough:.8,bulge:.09,look:`
    float comb=sin((vGround.x*.75+vGround.z*.66+.35*sin(vGround.x*.9)+.3*sin(vGround.z*1.3))*19.);
    tone*=vec3(1.24,1.07,.81)*(.68+.58*big)*(.82+.5*grit)*mix(1.,.62+.7*rill,min(1.,steep*2.4));
    relief=.016*comb*(1.-wear)*(1.-min(1.,steep*3.));
    tone*=1.+.09*comb*(1.-wear)*(1.-min(1.,steep*3.));
    track=tone*vec3(.86,.8,.74);
    wet=.8*smoothstep(1.15,.35,vGround.y+big*.7)*step(.02,vGround.y+.02*steep);`}
}
