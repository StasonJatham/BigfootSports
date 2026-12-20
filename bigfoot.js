import occlusion from './occlusion.js'
import * as THREE from 'three';

export function bigfoot(baked=true,compact=false) {
  let mask;
  const root = new THREE.Group();
  const fur = 0x643127, shadow = 0x381e22, tuft = 0xa65730, skin = 0xffac69;
  const teal = 0x00c5b5, dark = 0x211323, cream = 0xffe6bc;
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.8});
  const oval = new THREE.SphereGeometry(1, 16, 12);
  const lock = new THREE.SphereGeometry(1,10,8);
  const p = lock.attributes.position;
  for (let i=0; i<p.count; i++) {
    const taper = 1 + .86*p.getY(i);
    p.setXYZ(i, p.getX(i)*taper-.45*p.getY(i)**2, p.getY(i), p.getZ(i)*taper);
  }
  lock.computeVertexNormals();

  let seed=23
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const coat=new Set([fur,tuft,0x632c32,0x50222b,0x8c4234,0x763529,0x6a2f31,0x773637,0x863e30,0x71322c,0x78343a,0x643139])

  function coarseGrid(cols,rows,sphere){
    const indices=[]
    for(let y=0;y<rows;y+=2)for(let x=0;x<cols;x+=2){
      const a=y*(cols+1)+x, b=a+2, c=a+2*(cols+1), d=c+2
      if(!sphere||y>0)indices.push(b,a,d)
      if(!sphere||y+2<rows)indices.push(a,c,d)
    }
    return indices
  }
  const grids=compact && new Map([[oval,coarseGrid(16,12,true)],[lock,coarseGrid(10,8,true)]])

  function part(parent, build) {
    const position=[], normal=[], color=[], index=[], textile=[];
    const c = new THREE.Color();
    function add(tint,x,y,z,w,h,d,angle=0,shape=oval) {
      const g = shape.clone().scale(w,h,d).rotateZ(angle).translate(x,y,z);
      const base = position.length/3;
      position.push(...g.attributes.position.array);
      normal.push(...g.attributes.normal.array);
      c.set(tint);
      const cloth=tint===jersey || tint===teal || tint===navy || tint===0x00afa8
      for(let i=0;i<g.attributes.position.count;i++)textile.push(cloth?1:0)

      for(let i=0; i<g.attributes.position.count; i++) {
        const y = shape.attributes.position.getY(i);
        let light = shape===lock ? 1.12-.46*y : .9+.15*y;
        if(shape===mask){
          const x=shape.attributes.position.getX(i)
          const socket=Math.exp(-(((Math.abs(x)-.212)/.19)**2+((y-.05)/.17)**2))
          light=1-.43*socket+.16*Math.exp(-((y+.24)**2)/.027)
        }
        color.push(c.r*light,c.g*light,c.b*light);
      }
      const indices=compact && grids.get(shape)
      for(const i of indices||g.index.array)index.push(i+base)
      if(!coat.has(tint) || (tint===fur && y===.18))return
      const {position:v,normal:n}=g.attributes
      const length=shape===lock ? .047 : .031
      const count=Math.floor(1650*(w*h+h*d+w*d))
      for(let j=0;j<count;j++){
        const k=3*Math.floor(rand()*g.index.count/3)
        const a=g.index.getX(k), b=g.index.getX(k+1), t=rand()
        const px=v.getX(a)*t+v.getX(b)*(1-t),py=v.getY(a)*t+v.getY(b)*(1-t),pz=v.getZ(a)*t+v.getZ(b)*(1-t)
        const nx=n.getX(a),ny=n.getY(a),nz=n.getZ(a)
        const r=.004+rand()*.007, l=length*(.45+rand()*.75)
        const id=position.length/3, shine=.7+rand()*.6
        position.push(px-nz*r,py,pz+nx*r, px+nz*r,py,pz-nx*r,
          px+l*(nx*.64-.23),py+l*(ny*.66-.77),pz+l*nz*.64)
        for(let i=0;i<3;i++){
          textile.push(0)
          normal.push(nx,ny,nz)
          const light=shine*(i===2?1.37:.87)
          color.push(c.r*light,c.g*light,c.b*light)
        }
        if(!compact || j%5===0)index.push(id,id+2,id+1)
      }
    }
    build(add);
    const geometry = new THREE.BufferGeometry();
    for(const [key,data] of Object.entries({position,normal,color}))
      geometry.setAttribute(key,new THREE.Float32BufferAttribute(data,3));
    geometry.setAttribute('textile',new THREE.Float32BufferAttribute(textile,1))
    geometry.setIndex(index);
    const mesh = new THREE.Mesh(geometry,material);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }


  const tube = new THREE.CylinderGeometry(1,1,2,32);
  const gold = 0xffb534, jersey=0x00848f, navy=0x103953;
  const box = new THREE.BoxGeometry(2,2,2);
  part(root,add=>{
    for(const s of [-1,1]) {
      const x=-s*.37,z=s*.29;
      add(shadow,x,.49,z,.33,.5,.32,-s*.29);
      for(let i=-1;i<=1;i++)
        add(i===0?0x643139:fur,x+i*.163,.532,z+.24-.064*Math.abs(i),.117,.236,.127,-.19+i*.29,lock);
      add(fur,x+.08,.18,z,.48,.18,.363);
      for(let i=-1;i<=1;i++) {
        add(0xdb7b50,x+.418,.128,z+i*.195,.178,.128,.127);
        add(cream,x+.54,.154,z+i*.195,.067,.051,.068);
      }
    }
  });
  const body = part(root,add=>{
    add(shadow,0,.839,0,.646,.363,.63);
    const cut=[[.57,.82],[.664,.98],[.704,1.045],[.735,1.13],[.748,1.26],
      [.74,1.43],[.724,1.57],[.71,1.66],[.63,1.78],[.47,1.89],[0,1.91]]
    const shirt=new THREE.LatheGeometry(cut.map(([r,y])=>new THREE.Vector2(r,y)),56)
    add(0x00afa8,0,0,0,1,1,1,0,shirt)

    add(navy,0,.938,0,.687,.109,.673,0,new THREE.CylinderGeometry(1,.928,2,36));
    add(gold,0,.928,0,.67,.029,.66,0,tube);
    add(cream,0,.996,0,.682,.012,.669,0,tube);

    add(navy,.07,1.778,0,.67,.138,.642);
    add(gold,.07,1.816,0,.66,.097,.642);

    function stripe(x,y,w,h,slant){
      const shape=new THREE.PlaneGeometry(w,h,12,10)
      const v=shape.attributes.position
      for(let i=0;i<v.count;i++){
        const angle=.49+x+v.getX(i)+v.getY(i)*slant
        const height=y+v.getY(i),r=.761-.305*(height-1.29)**2
        v.setXYZ(i,r*Math.sin(angle),height,r*Math.cos(angle))
      }
      shape.computeVertexNormals()
      add(cream,0,0,0,1,1,1,0,shape)
    }
    stripe(0,1.536,.44,.083,0)
    stripe(.035,1.334,.129,.345,.76)
    for(let i=0;i<4;i++)
      add(i===2?tuft:fur,-.538,1.44+i*.124,0,.15,.227,.259,-.66,lock);
  });

  const smooth=new THREE.SphereGeometry(1,32,20)
  function faceDepth(x,y){
    const base=.422+.296*Math.sqrt(Math.max(0,1-(x/.592)**2-((y+.05)/.452)**2))
    const cheek=Math.exp(-((x/.455)**4)-((y+.242)/.21)**4)
    const socket=Math.exp(-(((Math.abs(x)-.212)/.152)**2+((y-.042)/.14)**2))
    return base+.126*cheek-.046*socket
  }
  mask=new THREE.PlaneGeometry(2,2,56,48)
  const vertices=mask.attributes.position
  for(let i=0;i<vertices.count;i++){
    const u=vertices.getX(i),v=vertices.getY(i)
    const x=.592*u*Math.sqrt(1-v*v*.5),y=.452*v*Math.sqrt(1-u*u*.5)-.05
    vertices.setXYZ(i,x,y,faceDepth(x,y))
  }
  mask.computeVertexNormals()
  if(compact){
    grids.set(mask,coarseGrid(56,48,false))
    grids.set(smooth,coarseGrid(32,20,true))
  }
  const smile = new THREE.CatmullRomCurve3(Array.from({length:15},(_,i)=>{
    const u=i/7-1, x=.235*u, y=-.315+.057*u*u+.021*u
    return new THREE.Vector3(x,y,faceDepth(x,y))
  }))
  const head = part(body,add=>{
    add(fur,0,0,0,.756,.72,.65,0,smooth)
    add(0x753935,0,-.078,.29,.69,.541,.39,0,smooth)
    for(const s of [-1,1]){
      add(fur,.708*s,-.033,0,.19,.211,.144)
      add(0xc86740,.724*s,-.033,.079,.13,.142,.085)
      add(0x7d3434,.731*s,-.047,.118,.082,.086,.061)

      for(let i=0;i<5;i++){
        const x=s*(.64-.09*i), y=-.147-.069*i, z=.225+.052*i
        add(i%2?0x632c32:0x50222b,x,y,z,.146,.278-i*.013,.137,s*(.63-.1*i),lock)
        add(i%2?0x8c4234:0x763529,x,y+.095,z+.05,.124,.21-i*.016,.115,s*(.84-.11*i),lock)
      }
    }
    add(0xffb875,0,0,0,1,1,1,0,mask)
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const x=side*(.274+.04*i),y=-.145-.036*(i%2)
        add(0xd67a4c,x,y,faceDepth(x,y),.014,.012,.012)
      }
      for(let i=0;i<4;i++){
        add(i%2?fur:tuft,side*(.061+.122*i),-.48+i*.033,.469-i*.021,.108,.162,.136,.11+side*.2,lock)
      }
    }
    add(0x53242a,0,0,0,1,1,1,0,new THREE.TubeGeometry(smile,20,.017,8,false))
    for(const u of [0,1]){
      const {x,y,z}=smile.getPoint(u)
      add(0x53242a,x,y,z,.022,.021,.017)
    }
    add(0x3c2022,0,-.107,.794,.161,.094,.084,0,smooth)
    for(const s of [-1,1]) add(dark,s*.067,-.131,.864,.033,.019,.016)
    add(0x91564b,-.028,-.064,.867,.047,.012,.008)
    add(teal,0,.36,0,.765,.105,.686,0,new THREE.CylinderGeometry(.87,1,2,40))
    add(0xaaffed,0,.396,0,.71,.016,.647,0,tube)
    add(jersey,0,.271,0,.762,.018,.685,0,tube)
    add(teal,-.694,.33,-.176,.131,.116,.14)
    add(navy,-.361,.359,.553,.139,.129,.094)
    add(gold,-.386,.359,.625,.067,.067,.039,.785,box)
    for(let i=-2; i<=2; i++)
      add(i%2?0x78343a:tuft,i*.138,.638-.027*Math.abs(i),.092,.143,.234-.022*Math.abs(i),.19,2.41,lock)
  })
  head.position.set(.13,2.265,0)
  const brows=part(head,add=>{
    for(const s of [-1,1]){
      const path=new THREE.CatmullRomCurve3([
        new THREE.Vector3(s*.088,.178,.688),new THREE.Vector3(s*.207,.214,.664),
        new THREE.Vector3(s*.342,.182,.618)])
      add(shadow,0,0,0,1,1,1,0,new THREE.TubeGeometry(path,10,.033,8,false))
      for(const u of [0,1]){
        const {x,y,z}=path.getPoint(u)
        add(shadow,x,y,z,.032,.033,.031)
      }
    }
  })
  const eyes = part(head,add=>{
    for(const s of [-1,1]){
      add(0xfff8e5,s*.208,0,.668,.143,.142,.073)
      add(0x8b4526,s*.208+.027,.002,.718,.099,.12,.044)
      add(dark,s*.208+.031,.009,.741,.075,.093,.036)
      add(0xffffff,s*.208+.007,.052,.77,.028,.029,.012)
      add(cream,s*.208+.067,-.026,.771,.011,.011,.007)
    }
  })
  eyes.position.set(0,.045,.024)
  const ties = part(head,add=>{
    add(teal,-.253,.011,-.069,.082,.347,.08,1.77,lock);
    add(jersey,-.212,-.167,-.047,.082,.331,.064,1.025,lock);
  });
  ties.position.set(-.682,.33,-.176);

  const bat = part(root,add=>{
    const cylinder = new THREE.CylinderGeometry(1,1,2,20);
    const band=(x,r,h,tint)=>add(tint,x,0,0,r,h,r,-Math.PI/2,cylinder);
    band(.12,.072,.49,0xa85826);
    for(let i=0;i<10;i++) band(i*.065-.278,.08,.029,i%2?navy:jersey);
    band(-.35,.105,.044,0xf2a147);
    const profile=[[0,.29],[.074,.29],[.088,.57],[.11,.75],[.177,1],[.205,1.18],[.205,1.4],[0,1.4]];
    const barrel=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),24);
    add(0xffb650,0,0,0,1,1,1,-Math.PI/2,barrel);
    band(1.412,.205,.135,0xffba57);
    add(0xe89544,1.55,0,0,.044,.204,.204);
    band(1.32,.21,.052,0xe64626);
    band(1.213,.21,.021,cream);
    band(1.451,.209,.017,cream);
    band(.485,.089,.036,0xe64626);
    for(let i=0;i<3;i++) add(0xbd6425,1.04,.055*(i-1),.177,.102-i*.018,.008,.01,.068);
  })

  const hands=[-1,1].map(side=>part(root,add=>{
    add(0xc87243,0,0,0,.144,.158,.158)
    for(let i=-1;i<=1;i++)
      add(0xf39b65,i*.079,.026,-.096,.051,.111,.072)
    for(let i=-1;i<=1;i++)
      add(skin,i*.078,.015,.1,.051,.113,.075)
    add(0xf99657,-side*.074,.101,.034,.084,.085,.115,.22*side)
  }))
  const arms = [-1,1].map(()=>part(root,add=>{
    add(0x773637,0,.55,0,.206,.694,.202)
    add(jersey,0,.174,0,.236,.426,.239)
    add(navy,0,.4,0,.232,.078,.233,0,tube)
    add(gold,0,.448,0,.234,.026,.235,0,tube)
    add(fur,0,.969,0,.209,.258,.21)
  }))
  const forearms = [-1,1].map(()=>part(root,add=>{
    add(0x6a2f31,0,.416,0,.225,.667,.213)
    for(let i=0;i<7;i++){
      const a=i*2*Math.PI/7
      add(i%2?0x863e30:0x71322c,.135*Math.cos(a),.31,.135*Math.sin(a),.06,.163,.06,2.98,lock)
    }
    add(navy,0,.747,0,.191,.144,.191,0,tube)
    add(teal,0,.758,0,.196,.091,.196,0,tube)
    add(gold,0,.661,0,.201,.026,.201,0,tube)
  }))
  const up = new THREE.Vector3(0,1,0), delta = new THREE.Vector3();
  const shoulder=new THREE.Vector3(),hand=new THREE.Vector3(),elbow=new THREE.Vector3(),pole=new THREE.Vector3();
  function connect(mesh,start,end){
    mesh.position.copy(start);
    delta.subVectors(end,start);
    mesh.scale.y=delta.length();
    mesh.quaternion.setFromUnitVectors(up,delta.normalize());
  }
  root.userData.pose = (time,progress,dropY=4.8,batting=true)=>{
    bat.visible=batting
    const ease=THREE.MathUtils.smoothstep

    const follow=ease(progress,.55,1)
    const hit=ease(progress,0,.66)/ease(.55,0,.66)
    const finish=follow
    const breath=Math.sin(time*2.7), load=Math.sin(Math.PI*Math.min(1,progress/.37))**2
    const coil=(batting ? .045-.14*hit-.032*finish+.044*load:0)+.012*breath
    body.rotation.set(0,batting ? -.14+.21*hit+.12*finish : 0,coil)
    body.position.y=.026*breath-.075*load+.038*finish
    const track=ease(dropY,.5,5)
    head.rotation.set(.16-.32*track-.068*finish+.017*Math.sin(time*1.9),
      .53+.12*hit+.04*finish+.038*Math.sin(time*1.67),-.046+.029*breath+.12*hit)
    ties.rotation.z=.116*Math.sin(time*5)+.22*load-.22*finish
    const blink=1-ease(Math.abs(time%3.61-2.85),0,.115)
    eyes.scale.y=1-.945*blink
    brows.position.y=.008*breath-.023*load-.013*blink

    const turn=1.94-1.79*hit-.29*finish+.08*load
    bat.position.set(1.02*Math.cos(turn),1.37+.09*(1-hit)+.46*finish+.035*breath-.08*load,
      1.16*Math.sin(turn)+.37*finish)
    const elevation=.99*(1-hit)**2-.17*Math.sin(Math.PI*hit)+.82*finish+.024*breath+.1*load
    bat.rotation.set(0,-2.95+3.39*ease(progress,.09,.65)+.54*finish,elevation,'YXZ')
    for(let i=0;i<2;i++){
      const side=2*i-1, grip=hands[i]
      const twist=.36+1.05*hit+.15*finish
      shoulder.set(-side*.56*Math.cos(twist)-1.61*coil,1.59+body.position.y,side*.56*Math.sin(twist)+.076+(batting && i===0 ? .51*(1-Math.min(1,hit)) : 0))
      if(batting){
        grip.quaternion.copy(bat.quaternion)
        hand.set(side*.146,0,0).applyQuaternion(grip.quaternion).add(bat.position)
      }else{
        hand.set(-side*.68+.21,.75+.055*Math.sin(time*2.7+side),.6+side*.21)
        grip.rotation.set(.22,side*.36,side*.32)
      }
      grip.position.copy(hand)
      delta.subVectors(hand,shoulder)
      const bend=Math.sqrt(Math.max(0,.745**2-.25*delta.lengthSq()))
      delta.normalize()
      pole.set(-side*(1.3-.62*hit),-.73,side*.43+.39+(i===1 ? .96:-.38)*finish)
      pole.addScaledVector(delta,-pole.dot(delta)).normalize()
      elbow.lerpVectors(shoulder,hand,.5).addScaledVector(pole,bend)
      connect(arms[i],shoulder,elbow)
      connect(forearms[i],elbow,hand)
    }
  }
  if(baked){
    const shade=atob(occlusion)
    let offset=0
    root.traverse(mesh=>{
      if(!mesh.isMesh)return
      const geometry=mesh.geometry
      const colors=geometry.attributes.color.array
      for(let j=0;j<colors.length;j+=3){
        const pair=shade.charCodeAt(offset>>1)
        const ao=(81+11.6*(offset++%2 ? pair>>4 : pair&15))/255
        colors[j]*=ao
        colors[j+1]*=ao
        colors[j+2]*=ao
      }
      if(compact){

        const remap=new Map()
        const indices=geometry.index.array
        for(let i=0;i<indices.length;i++){
          const old=indices[i]
          if(!remap.has(old))remap.set(old,remap.size)
          indices[i]=remap.get(old)
        }
        for(const [key,attribute] of Object.entries(geometry.attributes)){
          const {array,itemSize}=attribute
          const data=new Float32Array(remap.size*itemSize)
          for(const [old,id] of remap)for(let k=0;k<itemSize;k++)
            data[id*itemSize+k]=array[old*itemSize+k]
          geometry.setAttribute(key,new THREE.BufferAttribute(data,itemSize))
        }
      }
    })
    if(Math.ceil(offset/2)!==shade.length)throw Error('Rebake Bigfoot vertex shading after geometry changes')
  }
  root.userData.pose(0,0);
  return root;
}
