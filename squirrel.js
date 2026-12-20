import * as THREE from 'three';

export function squirrel(compact=false) {
  const root = new THREE.Group();
  const fur = 0xff721d, russet = 0xba3c14, cream = 0xffdf9b, ink = 0x23152b;
  const red = 0xff1434, white = 0xfffdf4, gold = 0xffb21d, leather = 0x462133;
  const sphere = new THREE.SphereGeometry(1, compact?10:16, compact?8:12);
  const plush = new THREE.MeshStandardMaterial({ roughness: .76 });
  const enamel = new THREE.MeshStandardMaterial({ roughness: .24, metalness:.16 });

  function cluster(parts, x=0, y=0, z=0, parent=root, material=plush) {
    const mesh = new THREE.InstancedMesh(sphere, material, parts.length);
    const shape = new THREE.Object3D();
    parts.forEach(([color, px, py, pz, sx, sy, sz, angle=0], i) => {
      shape.position.set(px, py, pz);
      shape.scale.set(sx, sy, sz);
      shape.rotation.z = angle;
      shape.updateMatrix();
      mesh.setMatrixAt(i, shape.matrix);
      mesh.setColorAt(i, new THREE.Color(color));
    });
    mesh.position.set(x,y,z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const body = [
    [fur, 0,-.17,0, .224,.276,.214,-.18],
    [cream, .129,-.17,.085, .137,.217,.151,-.18],
    [0xbd0b32, .042,.003,0, .266,.095,.259,-.12],
    [red, .042,.034,0, .272,.083,.266,-.12],
    [0xff4851, .049,.063,0, .257,.052,.248,-.12],
    [red,-.133,.03,.199,.092,.09,.067,.4],
  ];
  const face = [
    [fur,0,0,0,.332,.259,.279],
    [cream,0,-.142,.177,.204,.113,.1],
    [ink,0,-.153,.266,.096,.073,.028],
    [0xff7171,0,-.19,.286,.054,.024,.01],
    [white,0,-.146,.299,.034,.038,.012],
    [ink,0,-.071,.35,.059,.042,.034],
    [white,-.016,-.057,.379,.015,.008,.005],
    [leather,0,.164,0,.321,.06,.22],
    [fur,-.044,.26,-.016,.05,.114,.048,.96],
    [gold,.015,.26,0,.04,.098,.048,.46],
  ];
  const goggles = [[leather,0,.178,.225,.083,.029,.033]];
  const eyes = [];
  for (const s of [-1,1]) {
    body.push(
      [fur,-.092,-.302,.129*s,.154,.14,.12],
      [russet,.017,-.424,.14*s,.143,.066,.081],
      [0xf28742,.091,-.406,.173*s,.071,.04,.055],
    );
    face.push(
      [russet,.228*s,.21,0,.085,.184,.078,-s*.44],
      [0xff9a78,.232*s,.217,.042,.054,.134,.048,-s*.44],
      [russet,.285*s,.333,0,.03,.097,.03,-s*.3],
      [cream,.158*s,-.098,.159,.178,.11,.128,.21*s],
      [cream,.267*s,-.068,.123,.114,.038,.054,.41*s],
      [cream,.257*s,-.112,.12,.099,.034,.052,.12*s],
      [0xff9473,.212*s,-.082,.275,.055,.025,.014,.1*s],
      [white,.067*s,-.11,.276,.093,.052,.065],
      [russet,.14*s,.117,.225,.058,.018,.02,-s*.31],
    );
    eyes.push(
      [leather,.141*s,0,.228,.095,.105,.049],
      [white,.141*s,-.006,.237,.091,.101,.048],
      [ink,.128*s,-.006,.261,.071,.09,.041],
      [0xa44c22,.128*s,-.059,.282,.043,.023,.014],
      [white,.128*s-.021,.026,.301,.025,.029,.008],
      [white,.128*s+.025,-.03,.3,.012,.012,.005],
    );
    goggles.push(
      [leather,.136*s,.211,.157,.142,.118,.074,-s*.18],
      [gold,.136*s,.216,.184,.132,.107,.068,-s*.18],
      [ink,.136*s,.218,.2,.117,.094,.065,-s*.18],
      [0x0472ac,.136*s,.22,.209,.107,.081,.064,-s*.18],
      [0x40dbff,.136*s,.244,.234,.092,.048,.039,-s*.18],
      [white,.136*s-.029,.247,.269,.037,.011,.007,.77],
    );
  }
  cluster(body);
  const head = cluster(face,.093,.239,.014);
  cluster(goggles,0,0,0,head,enamel);
  const gaze = cluster(eyes,0,.012,0,head,enamel);
  const paws = [-1,1].map(s => cluster([
    [fur,.086,0,0,.15,.067,.067],
    [russet,.21,0,0,.079,.075,.075],
    [russet,.199,.055,.028,.049,.043,.042],
  ],.073,-.089,s*.183));

  const spine = new THREE.CatmullRomCurve3([
    [0,0],[-.278,.065],[-.46,.33],[-.4,.61],[-.167,.694],[-.055,.5],[-.202,.394],
  ].map(([x,y])=>new THREE.Vector3(x,y,0)));
  const tube = new THREE.TubeGeometry(spine,48,1,16,false);
  const positions = tube.attributes.position;
  const colors = [];
  const point = new THREE.Vector3(), center = new THREE.Vector3();
  for (let i=0; i<=48; i++) {
    const u = i/48;
    spine.getPointAt(u,center);
    const radius = (.084 + .133*Math.sin(Math.PI*u)) * Math.min(1, (1-u)*7);
    for(let j=0; j<=16; j++) {
      const k = i*17+j;
      point.fromBufferAttribute(positions,k).sub(center);
      const edge = u+.08*point.x+.04*Math.cos(j*Math.PI*.75);
      const color = new THREE.Color(edge>.72 ? cream : edge>.65 ? gold : fur);
      color.lerp(new THREE.Color(russet),Math.max(0,-point.y*.64));
      point.multiplyScalar(radius).add(center);
      positions.setXYZ(k,point.x,point.y,point.z);
      colors.push(color.r,color.g,color.b);
    }
  }
  tube.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  tube.computeVertexNormals();
  const tail = new THREE.Mesh(tube,new THREE.MeshStandardMaterial({vertexColors:true}));
  tail.position.set(-.15,-.281,-.092);
  tail.castShadow = true;
  root.add(tail);
  cluster([
    [russet,-.531,.19,.04,.066,.157,.069,.78],
    [fur,-.597,.326,.032,.066,.165,.062,.5],
    [0xff9023,-.596,.449,.039,.041,.137,.041,.22],
    [0xff9023,-.4,.697,.065,.044,.155,.05,.86],
  ],0,0,0,tail);

  const fabric = new THREE.PlaneGeometry(1,1,32,2);
  const ribbon = fabric.attributes.position;
  const dye = [];
  for(let i=0;i<ribbon.count;i++) {
    const row = Math.floor(i/33), column=i%33;
    dye.push(...new THREE.Color([25,26,29].includes(column) ? gold : [0xff4051,red,0xb00729][row]));
  }
  fabric.setAttribute('color',new THREE.Float32BufferAttribute(dye,3));
  ribbon.setUsage(THREE.DynamicDrawUsage);
  const scarf = new THREE.Mesh(fabric,new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide}));
  scarf.position.set(-.134,.028,.229);
  scarf.frustumCulled=false;
  root.add(scarf);
  let last=0,flight=0,fall=0,flutter=0,compression=0,lastBounce=0;
  root.userData.pose = (time, flying, p=null, dropSpeed=0) => {
    const dt=Math.max(0,Math.min(.1,time-last));
    last=time;
    const wave=Math.sin(time*5);
    const speed=p ? Math.hypot(p.vx,p.vy) : 30;
    flight=THREE.MathUtils.damp(flight,flying ? Math.min(1,speed/15) : 0,17,dt);
    fall=THREE.MathUtils.damp(fall,Math.min(1,dropSpeed/7),12,dt);
    flutter+=dt*(7+10*flight);
    if(p && p.bounces>lastBounce)compression=Math.min(.14,.015*Math.abs(p.vy));
    lastBounce=p?.bounces||0;
    compression*=Math.exp(-dt*12);
    root.scale.set(1+compression*.5,1-compression,1+compression*.5);
    const lift=p ? THREE.MathUtils.smoothstep(p.y,.5,1.35) : 0;
    tail.rotation.z = .04+.32*flight*lift+.06*wave-.23*fall;
    head.rotation.y = .36+.52*flight+.09*Math.sin(time*2)*(1-flight);
    head.rotation.z = .04*flight+wave*.088*(1-flight)-.12*fall;
    head.rotation.x = .12+.06*wave-.2*flight+.14*fall;
    head.position.y = .239+.012*wave;
    gaze.scale.y = Math.min(1,.052+Math.abs(Math.sin(time*1.14+.7))*16);
    paws[0].rotation.z = -.44+.16*wave+.65*flight+.78*fall;
    paws[1].rotation.z = -.57+.09*wave+(.41-.21*wave)*flight+.7*fall;
    for(let i=0;i<ribbon.count;i++) {
      const u=(i%33)/32, v=1-Math.floor(i/33);
      const phase=u*8-flutter;
      ribbon.setXYZ(i,
        -u*(.86+.32*flight-.14*fall)+(v===0?.092*u**8:0),
        v*(.059+.014*u)+u*((-.19+.25*flight+.61*fall)+.087*Math.sin(phase)),
        u*.066*Math.cos(phase)-v*v*.018);
    }
    ribbon.needsUpdate=true;
    fabric.computeVertexNormals();
  };
  root.userData.pose(0,false);
  return root;
}
