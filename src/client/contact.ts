// Soft occlusion beneath the thorax and abdomen stays visible even on
// renderers with shadow maps disabled. Drape the mesh over the actual floor.
import * as T from 'three'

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
// The same shade under many small things lying on flat ground.
export function smudges(parent:T.Scene,capacity:number,y:number){
  const quad=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),g=new T.InstancedBufferGeometry()
  g.index=quad.index;g.attributes={...quad.attributes}
  const spots=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
  spots.setUsage(T.DynamicDrawUsage);g.setAttribute('spot',spots)
  const mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`attribute vec4 spot;varying vec3 p;
      void main(){p=vec3(uv*2.-1.,spot.w);gl_Position=projectionMatrix*viewMatrix*vec4(position.x*spot.z+spot.x,${y.toFixed(3)},position.z*spot.z+spot.y,1.);}`,
    fragmentShader:`varying vec3 p;
      void main(){float a=max(0.,1.-dot(p.xy,p.xy));gl_FragColor=vec4(.065,.028,.008,p.z*a*a);}`
  }))
  mesh.frustumCulled=false;parent.add(mesh)
  let n=0
  return {
    clear(){n=0},
    add(x:number,z:number,r:number,dark:number){if(dark>0&&n<capacity)spots.setXYZW(n++,x,z,r,dark)},
    flush(){g.instanceCount=n;mesh.visible=n>0;spots.needsUpdate=true}
  }
}
