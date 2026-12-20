import * as T from 'three'

function bird(){
  const root=new T.Group()
  const blue=0x1066ab, indigo=0x132d61, aqua=0x02c4df, gold=0xffbb1b, cream=0xfff8d7
  const oval=new T.SphereGeometry(1,12,8)
  const material=new T.MeshStandardMaterial({vertexColors:true})
  function part(build){
    const points=[], normals=[], colors=[], indices=[]
    build((tint,x,y,z,w,h,d,angle=0)=>{
      const geo=oval.clone().scale(w,h,d).rotateZ(angle).translate(x,y,z)
      const offset=points.length/3, color=new T.Color(tint)
      points.push(...geo.attributes.position.array)
      normals.push(...geo.attributes.normal.array)
      for(let i=0;i<geo.attributes.position.count;i++)colors.push(color.r,color.g,color.b)
      for(const i of geo.index.array)indices.push(offset+i)
    })
    const geometry=new T.BufferGeometry()
    for(const [key,data] of Object.entries({position:points,normal:normals,color:colors}))
      geometry.setAttribute(key,new T.Float32BufferAttribute(data,3))
    geometry.setIndex(indices)
    const mesh=new T.Mesh(geometry,material)
    mesh.castShadow=true
    root.add(mesh)
    return mesh
  }
  part(add=>{
    for(const s of [-1,1]){
      add(indigo,.58,.11,s*.07,.39,.075,.09,.41)
      add(gold,.07,-.32,s*.16,.158,.061,.084)
    }
    add(blue,0,0,0,.54,.39,.37)
    add(cream,-.17,-.1,0,.388,.29,.357)
    add(aqua,-.24,.51,0,.25,.07,.07,.58)
    add(blue,-.35,.227,0,.397,.376,.363)
    for(const s of [-1,1]){
      add(cream,-.488,.22,.21*s,.224,.239,.151)
      add(indigo,-.57,.25,.33*s,.072,.105,.047)
      add(0xffffff,-.59,.29,.367*s,.025,.031,.018)
      add(0xff7965,-.455,.113,.349*s,.085,.044,.022)
    }
    add(0xf27719,-.736,.116,0,.205,.068,.134)
    add(gold,-.754,.185,0,.237,.084,.144)
  })
  for(const s of [-1,1]){
    const wing=part(add=>{
      add(blue,0,0,s*.24,.215,.095,.336)
      for(let i=0;i<4;i++)add(i%2?aqua:indigo,.13*i-.126,0,s*.52,.112,.069,.37-.039*i)
    })
    wing.position.set(.13,.04,.274*s)
    wing.rotation.y=.77*s
  }
  const chevrons=new T.Group()
  const glow=new T.MeshBasicMaterial({color:gold})
  const bar=new T.CapsuleGeometry(.061,.32,3,7)
  for(const s of [-1,1])for(let i=0;i<2;i++){
    const m=new T.Mesh(bar,glow)
    m.rotation.z=s*1.07
    m.position.set(s*.14,.25*i,0)
    chevrons.add(m)
  }
  root.add(chevrons)
  return root
}

export default [{id:'bigfoot-dash',name:'Bigfoot Dash',unit:'m',create({group,hero,nut,camera,finish,burst,headless}){
  const first=headless?null:bird()
  const flock=headless?[]:[first,first.clone(),first.clone(),first.clone()]
  if(flock.length)group.add(...flock)
  for(const copy of flock.slice(1)){
    const bars=copy.children[3].children, glow=bars[0].material.clone()
    for(const bar of bars)bar.material=glow
  }
  const goal=120
  const course=[]
  for(let d=5.1;d<goal-4;d+=5.15+d*.017+.49*Math.sin(course.length*2.7)){
    course.push({x:d,r:course.length===0?1.84:1.41-.005*d,kick:0})
  }
  const banner=new T.Group()
  for(let i=0;i<8;i++){
    const flag=new T.Mesh(new T.BoxGeometry(.8,.8,.06),new T.MeshBasicMaterial({color:i%2?0x132d61:0xfff8d7}))
    flag.position.set(goal,i*.8+.4,-1)
    banner.add(flag)
  }
  group.add(banner)
  let x=0,y=2.65,vy=0,speed=0,active=false,done=false,next=0,chain=0,flash=0
  const aligned=()=>course[next] && Math.abs(x-course[next].x)<=course[next].r
  return {
    won:false,
    get score(){return x},
    get button(){return !active?'LAUNCH':aligned()?'BOOST!':''},
    get hint(){
      if(!active)return 'Tap over each bird to catch a lift'
      if(aligned())return 'Tap now!'
      if(flash>0)return chain>1?chain+' in a row!':'Updraft!'
      return next<course.length?'Tap when arrows turn green':'Finish line!'
    },
    tap(){
      if(done)return
      if(!active){active=true;speed=5.2;vy=5.2;return}
      if(!aligned())return
      course[next++].kick=1
      chain++
      flash=.5
      vy=4.65+.98*(3.52-y)
      burst(x,y-.25)
    },
    tick(dt){
      if(!active||done)return
      speed=5.2+.026*x
      x=Math.min(goal,x+speed*dt)
      y+=dt*(vy-4.9*dt)
      vy-=9.8*dt
      flash-=dt
      if(next<course.length && x>course[next].x+course[next].r){next++;chain=0}
      if(next)course[next-1].kick*=Math.exp(-dt*5)
      if(y<=.5 || x===goal){
        y=Math.max(.5,y)
        done=true
        this.won=x===goal
        if(this.won)burst(x,y)
        finish(x)
      }
    },
    pose(time){
      hero.visible=x<10
      hero.position.set(-2,0,-.8)
      if(hero.visible)hero.userData.pose(time,0,y,false)
      nut.visible=true
      nut.position.set(x,y,0)
      nut.rotation.set(0,0,.041*vy)
      nut.userData.pose(time,active&&!done,{vx:speed,vy,y,bounces:0})
      const start=Math.max(0,next-1)
      flock.forEach((b,i)=>{
        const j=start+i, target=course[j]
        b.visible=!!target
        if(!target)return
        const ready=j===next && aligned()
        const [body,left,right,arrows]=b.children
        const phase=time*11+j*1.77
        b.position.set(target.x,1.1+.122*Math.sin(phase*.5)+target.kick*.5,-.48)
        b.rotation.set(0,.35,-.1*target.kick)
        left.rotation.x=.93*Math.sin(phase)
        right.rotation.x=-left.rotation.x
        body.rotation.z=.045*Math.sin(phase*.5)
        arrows.visible=j>=next
        arrows.position.y=.89+.07*Math.sin(phase*.65)
        arrows.scale.setScalar(ready?1.42:1)
        if(j>=next)arrows.children[0].material.color.set(ready?0x00e380:0xffaa0a)
      })
      const z=Math.max(10.6,11.9/camera.aspect)
      const cx=x+1.66+.89*T.MathUtils.smoothstep(x,0,3)
      camera.position.set(cx,2.77+z*.13,z)
      camera.lookAt(cx,2.77,0)
    }
  }
}}]
