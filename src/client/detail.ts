// What surfaces are made of when the camera gets close: finer copies of a photo, and grains.
// Each layer fades out before its pieces get smaller than a pixel, so nothing sparkles from far away.
export const finer=`
  // Brighter and darker specks from finer copies of a photo, compared with what's around them.
  const mat2 turn1=mat2(.8,.6,-.6,.8),turn2=mat2(.28,.96,-.96,.28);
  float finer(sampler2D m,vec2 uv,vec2 dx,vec2 dy){
    vec3 k=vec3(.33);vec2 one=turn1*uv*4.3,two=turn2*uv*17.;
    return clamp(dot(textureGrad(m,one,turn1*dx*4.3,turn1*dy*4.3).rgb,k)/max(.015,dot(textureLod(m,one,5.).rgb,k)),.25,2.6)*
      clamp(dot(textureGrad(m,two,turn2*dx*17.,turn2*dy*17.).rgb,k)/max(.015,dot(textureLod(m,two,5.).rgb,k)),.25,2.6)*.35+.65;}`
// Grains lying in a heap. xy is how the top one leans, z how high it stands (0 between them) and w a number that's its own.
// chip goes from round grains to broken ones with flat faces.
export const heaped=`
  vec4 heaped(vec2 p,float chip){
    vec2 c=floor(p),f=fract(p);vec4 top=vec4(0.,0.,0.,.5);
    for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
      vec2 g=vec2(i,j),o=c+g;float a=speck(o),b=speck(o+57.3),k=speck(o+131.7);
      vec2 e=vec2(cos(6.283*b),sin(6.283*b)),d=f-g-.1-.8*vec2(a,k);
      // No two are the same size or shape.
      vec2 q=vec2(dot(d,e)*(1.+.5*a),dot(d,e.yx*vec2(-1.,1.)));
      float r=.42+.44*fract(b*17.+a),far=mix(length(q),max(abs(q.x)*.87+abs(q.y)*.5,abs(q.y)),chip)/r;
      float h=(1.-far*far)*r+.4*(k-.5)+.2;
      if(far<1.&&h>top.z){vec2 l=d/r;top=vec4(mix(l,floor(l*2.2+.5)/2.2,chip*.7),h,fract(a*7.3+b*3.1));}
    }
    return top;}`
