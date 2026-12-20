import * as T from 'three'

export function effects(scene,hero,nut,edgeColor){

  for(const model of [hero,nut]) model.traverse(o=>{
    if(!o.isMesh)return
    o.material.customProgramCacheKey=()=>model===hero?'bigfoot':'squirrel'
    o.material.onBeforeCompile=shader=>{
      if(model===hero){
        shader.vertexShader='attribute float textile; varying vec4 fabric;\n'+shader.vertexShader.replace(
          '#include <begin_vertex>', '#include <begin_vertex>\n fabric=vec4(position,textile);')
        shader.fragmentShader='varying vec4 fabric;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 stitch=vec2(fabric.x+.47*fabric.z,fabric.y)*295.;
          float fade=1.-smoothstep(1.,3.,max(fwidth(stitch.x),fwidth(stitch.y)));
          float weave=cos(stitch.x+sin(stitch.y))*sin(stitch.y);
          diffuseColor.rgb*=1.+fabric.w*fade*weave*.17;`)
      }
      shader.uniforms.edgeColor=edgeColor
      shader.fragmentShader='uniform vec3 edgeColor;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        float edge = 1.0 - clamp(dot(normalize(vViewPosition),normal),0.,1.);
        float rim = smoothstep(-.2,.9,dot(normal,normalize(vec3(.75,.7,-.22))));
        outgoingLight += edgeColor * (1.4*edge*edge+.09)*rim;
        outgoingLight += vec3(.09,.12,.19)*edge*edge;
        #include <opaque_fragment>`)
    }
  })
  const stamp=document.createElement('canvas')
  stamp.width=stamp.height=128
  const ctx=stamp.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'white');g.addColorStop(.52,'#ffffff72');g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  const map=new T.CanvasTexture(stamp)
  function shadow(size){
    const plane=new T.Mesh(new T.PlaneGeometry(size,size*.74),
      new T.MeshBasicMaterial({map,color:0x412c58,transparent:true,opacity:.58,depthWrite:false}))
    plane.rotation.x=-Math.PI/2
    plane.position.y=.018
    scene.add(plane)
    return plane
  }
  const feet=shadow(2.6)
  const contact=shadow(1.7)
  const snow=new T.BufferGeometry(), flakes=new Float32Array(360*3)
  for(let i=0;i<flakes.length;i++)flakes[i]=Math.random()
  snow.setAttribute('position',new T.BufferAttribute(flakes,3))
  const dust=new T.Points(snow,new T.ShaderMaterial({
    uniforms:{clock:{value:0},eye:{value:new T.Vector3()}},
    vertexShader:`
      uniform float clock;
      uniform vec3 eye;
      varying float a;
      void main(){
        vec3 p=position*vec3(34.,18.,15.);
        p.x+=sin(clock*.7+p.z)*.4-clock*.31;
        p.y-=clock*(.3+position.x*.5);
        p.xy=mod(p.xy-eye.xy,vec2(34.,18.))+eye.xy-vec2(17.,9.);
        p.z+=eye.z-18.;
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(42./-mv.z,1.,11.);
        a=.76*smoothstep(0.,2.,p.y);
      }`,
    fragmentShader:`varying float a;void main(){
      gl_FragColor=vec4(1.,.98,.93,a*(1.-smoothstep(.15,.5,length(gl_PointCoord-.5))));
    }`,transparent:true,depthWrite:false
  }))
  dust.frustumCulled=false
  scene.add(dust)
  const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial(),42)
  spray.frustumCulled=false
  scene.add(spray)
  const dot=new T.Object3D()
  let start=-10
  function burst(time,x,y,hit){
    start=time
    spray.position.set(x,y,0)
    spray.material.color.set(hit?0xffdc62:0xfffaff)
  }
  function update(time,camera){
    dust.material.uniforms.clock.value=time
    dust.material.uniforms.eye.value.copy(camera.position)
    feet.visible=hero.visible && hero.position.y<.3
    feet.position.set(hero.position.x,.018,hero.position.z)
    contact.visible=nut.visible
    contact.position.set(nut.position.x,.018,nut.position.z)
    contact.material.opacity=.48/Math.max(1,nut.position.y*1.6)
    const t=time-start
    spray.visible=t<.58
    if(!spray.visible)return
    for(let i=0;i<spray.count;i++){
      const a=i*2.4,r=t*(2+i%7)
      dot.position.set(Math.sin(a)*r,t*(2+i%6-10*t),Math.cos(a)*r*.55)
      dot.scale.setScalar((.58-t)*(.06+i%4*.04))
      dot.updateMatrix()
      spray.setMatrixAt(i,dot.matrix)
    }
    spray.instanceMatrix.needsUpdate=true
  }
  return {burst,update}
}
