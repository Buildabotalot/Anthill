// Keep the opaque yard on the GPU while the lens is still. The ants, flags,
// water and highlights still draw in their original order against its depth.
import * as T from 'three'

// Fields with the same material and shape on the same patch can share a draw.
// Do this before loose things take references to individual instances.
export function joinFields(scene:T.Scene){
  const patches=new Map<string,T.InstancedMesh[]>()
  for(const o of scene.children){
    if(!(o instanceof T.InstancedMesh)||!o.instanceColor||o.customDepthMaterial||Array.isArray(o.material))continue
    if(o.material.transparent||o.geometry.hasAttribute('curl')||o.renderOrder)continue
    o.updateMatrix()
    if(!o.matrix.equals(identity))continue
    o.computeBoundingSphere()
    const {x,z}=o.boundingSphere!.center
    const key=[o.geometry.id,o.material.id,o.castShadow,o.receiveShadow,Math.round(x/12),Math.round(z/12)].join()
    const group=patches.get(key)??[]
    group.push(o);patches.set(key,group)
  }
  for(const group of patches.values()){
    if(group.length<2)continue
    const first=group[0],n=group.reduce((sum,m)=>sum+m.count,0)
    const merged=new T.InstancedMesh(first.geometry,first.material,n)
    merged.castShadow=first.castShadow;merged.receiveShadow=first.receiveShadow
    merged.instanceColor=new T.InstancedBufferAttribute(new Float32Array(3*n),3)
    let offset=0
    for(const mesh of group){
      merged.instanceMatrix.array.set(mesh.instanceMatrix.array,16*offset)
      merged.instanceColor.array.set(mesh.instanceColor!.array,3*offset)
      offset+=mesh.count
      scene.remove(mesh);mesh.dispose()
    }
    scene.add(merged)
  }
}
const identity=new T.Matrix4()

export function mapLayer(scene:T.Scene,sun:T.DirectionalLight,renderer:T.WebGLRenderer){
  const land=new T.Group()
  for(const o of [...scene.children]){
    if(!(o instanceof T.Mesh)||o.material.transparent||o.renderOrder)continue
    o.updateMatrix();o.matrixAutoUpdate=false
    land.add(o)
  }
  scene.add(land)
  // The browser's multisampled drawing buffer resolves color and depth
  // together. Restoring both keeps pieces behind hills and signs occluded.
  const depth=new T.DepthTexture(1,1,T.UnsignedInt248Type)
  depth.format=T.DepthStencilFormat
  const target=new T.WebGLRenderTarget(1,1,{depthTexture:depth,stencilBuffer:true})
  // Allocate behind the title, before the first map frame.
  target.setSize(renderer.domElement.width,renderer.domElement.height)
  renderer.initRenderTarget(target)
  const copy=new T.ShaderMaterial({
    depthFunc:T.AlwaysDepth,blending:T.NoBlending,toneMapped:false,
    uniforms:{image:{value:target.texture},distanceMap:{value:depth}},
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D image,distanceMap;
      void main(){
        ivec2 p=ivec2(gl_FragCoord.xy);
        gl_FragColor=texelFetch(image,p,0);
        gl_FragDepth=texelFetch(distanceMap,p,0).r;
      }`
  })
  const marker=new T.MeshBasicMaterial({depthWrite:false,colorWrite:false})
  const layer=new T.Mesh<T.PlaneGeometry,T.Material>(new T.PlaneGeometry(2,2),copy)
  layer.visible=false;layer.frustumCulled=false
  layer.renderOrder=.5 // after opaque scenery (0), before territory (1) and ants (2)
  scene.add(layer)
  const gl=renderer.getContext() as WebGL2RenderingContext
  let saved='',exposure=0,supported=true,checked=false
  renderer.domElement.addEventListener('webglcontextrestored',()=>{saved='';checked=false})
  layer.onBeforeRender=()=>{
    if(layer.material!==marker)return
    const {drawingBufferWidth:w,drawingBufferHeight:h}=gl
    target.setSize(w,h)
    renderer.setRenderTarget(target)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,null)
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
    renderer.setRenderTarget(null)
    // Some drivers expose a different default depth format. Fall back to
    // normal rendering on those, without synchronizing on every frame.
    if(!checked){
      checked=true
      if(gl.getError()!==gl.NO_ERROR){supported=false;target.dispose()}
    }
  }
  return (camera:T.Camera,key:string)=>{
    const stable=!!key&&saved===key
    const reuse=stable&&supported&&exposure===renderer.toneMappingExposure&&
      target.width===renderer.domElement.width&&target.height===renderer.domElement.height
    const sky=scene.background
    layer.visible=!!key&&supported
    layer.material=reuse?copy:marker
    if(reuse){land.visible=false;scene.background=null}
    sun.shadow.autoUpdate=!stable
    try{
      renderer.render(scene,camera)
      saved=key;exposure=renderer.toneMappingExposure
    }finally{
      layer.visible=false;land.visible=true;scene.background=sky
      sun.shadow.autoUpdate=true
    }
  }
}
