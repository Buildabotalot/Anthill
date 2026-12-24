import * as T from 'three'

// Soft occlusion beneath the thorax and abdomen stays visible even on
// renderers with shadow maps disabled. Drape the mesh over the actual floor.
export function contactShadows(parent:T.Scene,capacity:number){
  const segments=8,side=segments+1,vertices=side*side
  const positions=new T.BufferAttribute(new Float32Array(capacity*vertices*3),3)
  positions.setUsage(T.DynamicDrawUsage)
  const uv=new T.BufferAttribute(new Float32Array(capacity*vertices*2),2)
  const index:number[]=[]
  for(let i=0;i<capacity;i++)for(let j=0;j<vertices;j++){
    const x=j%side,z=Math.floor(j/side),n=i*vertices+j
    uv.setXY(n,x/segments*2-1,z/segments*2-1)
    if(x<segments&&z<segments)index.push(n,n+side,n+1,n+1,n+side,n+side+1)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',positions)
  geometry.setAttribute('uv',uv)
  geometry.setIndex(index)
  const mesh=new T.Mesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,
    vertexShader:`varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;
      void main(){
        float a=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(.065,.028,.008,.53*a*a);
      }`
  }))
  mesh.frustumCulled=false
  parent.add(mesh)
  let count=0
  return {
    clear(){count=0;geometry.setDrawRange(0,0)},
    add(x:number,z:number,angle:number,k:number,floor:(x:number,z:number)=>number){
      if(count>=capacity)return
      const s=Math.sin(angle),c=Math.cos(angle)
      for(let j=0;j<vertices;j++){
        const dx=uv.getX(j)*.81*k,dz=(uv.getY(j)*1.56-.12)*k
        const px=x+c*dx+s*dz,pz=z-s*dx+c*dz
        positions.setXYZ(count*vertices+j,px,floor(px,pz)+.012*k,pz)
      }
      count++
      geometry.setDrawRange(0,count*segments*segments*6)
      positions.needsUpdate=true
    }
  }
}
