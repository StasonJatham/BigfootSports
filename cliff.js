import * as T from 'three'

export function cliff(group,compact){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.92})
  const stone=new T.IcosahedronGeometry(1,0), oval=new T.SphereGeometry(1,compact?9:12,compact?6:8)
  const slab=new T.BoxGeometry(), tint=new T.Color()
  const snow=0xfffbfd, dark=0x291e34, cream=0xffedd2
  function bake(build){
    const p=[],n=[],c=[],indices=[]
    function add(shape,color,x,y,z,w,h,d,angle=0){
      const offset=p.length/3
      const g=shape.clone().scale(w,h,d).rotateZ(angle).translate(x,y,z)
      p.push(...g.attributes.position.array)
      n.push(...g.attributes.normal.array)
      tint.set(color)
      for(let i=0;i<g.attributes.position.count;i++){
        c.push(tint.r,tint.g,tint.b)
        if(!g.index)indices.push(offset+i)
      }
      if(g.index)for(const i of g.index.array)indices.push(offset+i)
    }
    build(add)
    const geo=new T.BufferGeometry()
    for(const [key,data] of Object.entries({position:p,normal:n,color:c}))
      geo.setAttribute(key,new T.Float32BufferAttribute(data,3))
    geo.setIndex(indices)
    return geo
  }
  function place(geo){
    const mesh=new T.Mesh(geo,material)
    group.add(mesh)
    return mesh
  }
  const wall=bake(add=>{
    for(const side of [-1,1]){
      add(slab,0x625e84,side*6.65,20,-2.45,8,40,2.4)
      for(let i=0;i<24;i++){
        const w=Math.sin(i*31+side)
        const y=i*1.72
        add(stone,i%2?0x837da1:0x706f92,side*4.62,y,-1.55,2.41+w*.14,2.45,1.51,w*.13)
        add(stone,i%3?0x696789:0x8786ab,side*6.9,y,-1.42,2.31,2.7,1.91,w*.22)
        if(i%3===0){
          add(stone,0xbecfec,side*4.56,y+.32,-.61,2.26,.34,1.25,w*.08)
          add(stone,snow,side*4.56,y+.49,-.61,2.25,.25,1.25,w*.08)
        }
      }
    }
  })
  place(wall)
  const shelf=bake(add=>{
    add(stone,0x564f71,.96,-1.3,-.38,1.54,.63,1.01,.22)
    add(stone,0x9489a4,.83,-1.08,-.32,1.63,.37,1.08)
    add(oval,0xc3deed,.81,-.98,-.31,1.49,.18,.93)
    add(oval,snow,.81,-.91,-.31,1.5,.16,.92)
    for(let i=0;i<3;i++)add(stone,0xa7e2fc,.48+i*.16,-1.08,.44,.09,.19+.1*(i%2),.098)
  })
  function animal(hare){
    const fur=hare?0xeef4ff:0xbf6730
    const belly=hare?0xffefe9:cream
    const scarf=hare?0xe93550:0x00b8a5
    return bake(add=>{
      const ball=(...args)=>add(oval,...args)
      ball(fur,.04,-.69,-.03,.37,.37,.29)
      ball(scarf,0,-.6,0,.4,.108,.34)
      ball(scarf,.36,-.61,-.12,.24,.064,.09,-.27)
      for(const s of [-1,1]){
        const a=hare?-s*.98:0
        ball(fur,s*.405,-.21,-.055,.126,hare?.315:.146,.109,a)
        ball(0xfe9b98,s*.425,-.201,.008,.075,hare?.238:.082,.057,a)
        ball(fur,s*.31,-.814,.25,.125,.108,.134)
      }
      ball(fur,0,-.322,0,.477,.333,.361)
      for(const s of [-1,1]){
        ball(belly,s*.095,-.433,.289,.148,.116,.092)
        ball(dark,s*.194,-.288,.33,.06,.082,.046)
        ball(snow,s*.194-.013,-.259,.369,.021,.022,.012)
        ball(hare?0xff99a8:0xfa8d52,s*.302,-.39,.267,.065,.037,.026)
        if(!hare)ball(snow,s*.036,-.52,.368,.034,.057,.024)
      }
      ball(dark,0,-.396,.389,.072,.051,.035)
    })
  }
  const models=[animal(false),animal(true)], slots=[]
  return function update(centerY,ledges,time){
    ledges.forEach(({x,y,kick=0},i)=>{
      const side=Math.sign(x)
      if(!slots[i])slots[i]={base:place(shelf),pet:place(models[i%2])}
      const {base,pet}=slots[i]
      base.visible=pet.visible=Math.abs(y-centerY)<11
      if(!pet.visible)return
      base.position.set(x,y,0)
      base.scale.x=side
      const wave=Math.sin(time*3.4+i*2.7)
      const reach=T.MathUtils.smoothstep(centerY+8-y,0,4)
      pet.position.set(x+side*(1.16*(1-reach)+.022*wave),y-.02+.018*wave+.15*kick,0)
      pet.rotation.set(-.12-.19*kick,-side*.27,.043*wave)
      pet.scale.set(side*(1-.12*kick),1+.2*kick,1)
    })
  }
}
