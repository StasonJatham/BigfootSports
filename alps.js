import * as THREE from 'three';

export function alps(scene,period,compact) {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(110, 32, 16), new THREE.ShaderMaterial({
    uniforms:{period,orbX:{value:0}}, side: THREE.BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main(){
        direction = position;
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix)*position,1.)).xyww;
      }`,
    fragmentShader: `
      uniform int period;
      uniform float orbX;
      varying vec3 direction;
      void main(){
        vec3 ray = normalize(direction);
        vec3 sky;
        if(period==2){
          vec2 uv=ray.xy/max(.01,-ray.z);
          float d=distance(uv,vec2(orbX,.212));
          sky=mix(vec3(.085,.11,.32),vec3(.003,.006,.046),smoothstep(.015,.31,ray.y));
          float arch=.13+.028*sin(uv.x*10.)+.017*sin(uv.x*22.);
          float curtain=uv.y-arch;
          sky+=vec3(.002,.18,.13)*smoothstep(-.02,.04,curtain)*exp(-abs(curtain)*14.)
             *(.72+.18*sin(uv.x*68.)+.1*sin(uv.x*137.));
          vec2 grid=uv*29.;
          vec2 cell=floor(grid);
          vec2 star=fract(sin(vec2(dot(cell,vec2(33.1,71.7)),dot(cell,vec2(19.2,47.3))))*4375.3);
          float r=length(fract(grid)-.15-.7*star);
          sky+=smoothstep(.12,.23,uv.y)*(.24+.76*star.y)*(1.-smoothstep(.004,.024+.035*star.x,r));
          sky+=vec3(.13,.25,.42)*exp(-d*19.);
          float moon=(1.-smoothstep(.043,.045,d))*smoothstep(.038,.04,distance(uv,vec2(orbX+.018,.226)));
          sky=mix(sky,vec3(.87,.98,1.),moon);
        }else if(period==0){
          float d=distance(ray,normalize(vec3(orbX,.212,-1.)));
          sky=mix(vec3(.68,.92,1.),vec3(.035,.36,.91),smoothstep(.015,.37,ray.y));
          sky+=vec3(.7,.47,.12)*exp(-d*10.);
          sky=mix(sky,vec3(1.,1.,.84),1.-smoothstep(.042,.044,d));
        }else{
          float d = distance(ray,normalize(vec3(.185,.155,-1.)));
          sky = mix(vec3(1.,.51,.27),vec3(.39,.29,.62),smoothstep(.055,.37,ray.y));
          sky += vec3(.82,.47,.12)*exp(-d*6.)+vec3(.6,.32,.13)*exp(-d*19.);
          sky=mix(sky,vec3(1.,.97,.71),1.-smoothstep(.053,.055,d));
        }
        gl_FragColor=vec4(sky,1.);
        #include <colorspace_fragment>
      }`
  }));
  sky.frustumCulled = false;
  sky.renderOrder = 1;
  scene.add(sky);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 150,1,80),
    new THREE.MeshLambertMaterial({vertexColors:true}));
  const snow = [], tint = new THREE.Color();
  const positions=ground.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    const z=-positions.getY(i);
    tint.set(0xffece9).lerp(new THREE.Color(0x9eaee4),THREE.MathUtils.smoothstep(Math.abs(z),0,7));
    snow.push(tint.r,tint.g,tint.b);
  }
  ground.geometry.setAttribute('color',new THREE.Float32BufferAttribute(snow,3));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const width=100, sections=new Map();
  let seed=68;
  function rand() {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function triangle(a,b,c,color,shade=1) {

    const key=Math.floor((a[0]+b[0]+c[0])/30)+100*Math.floor((a[2]+b[2]+c[2])/45)
    if(!sections.has(key))sections.set(key,{points:[],colors:[]})
    const {points,colors}=sections.get(key)
    points.push(...a,...b,...c);
    tint.set(color).multiplyScalar(shade);
    for(let i=0;i<3;i++)colors.push(tint.r,tint.g,tint.b);
  }

  for(const z of [-55,-35]){
    const count=z===-55?6:5;
    for(let i=0;i<count;i++){
      const x=(i+.28)*width/count, h=(z===-55?11:6)+rand()*5;
      const apex=[x,h,z];
      const rows=[[apex]];
      for(let k=1;k<=8;k++){
        const row=[], f=k/8;
        for(let j=0;j<=16;j++){
          const dx=(j-8)*2.1, fold=j%2?1:0;
          row.push([x+(dx+Math.sin(j)*1.3)*f+rand()*.63,
            h*(1-f)+(rand()-.5)*1.2,
            z+f*(10-Math.abs(dx)*.52+fold*2.7)+rand()*.82]);
        }
        rows.push(row);
      }
      for(let j=0;j<16;j++){
        const sunny=j%2===1, cap=2+Math.floor(rand()*3);
        for(let k=1;k<rows.length;k++){
          const a=rows[k-1][j]||apex,b=rows[k-1][j+1]||apex,c=rows[k][j],d=rows[k][j+1];
          const ice=sunny?0xffefe3:0x9f9ecc,rock=sunny?0xa886a2:0x494578;
          triangle(a,c,d,k<=cap?ice:rock,.78+rand()*.28);
          if(k>1)triangle(a,d,b,k<=cap+1?ice:rock,.8+rand()*.22);
        }
      }
    }
  }

  function ring(x,y,z,rx,rz,n=8,noise=.14) {
    return Array.from({length:n}, (_,i) => {
      const t=2*Math.PI*i/n, r=1+noise*(rand()-.5);
      return [x+rx*r*Math.cos(t),y,z+rz*r*Math.sin(t)];
    });
  }
  function band(upper,lower,color) {
    for(let i=0;i<lower.length;i++) {
      const j=(i+1)%lower.length;
      const shade=.91+.08*Math.cos(i*6.28/lower.length);
      if(upper.length===1)triangle(upper[0], lower[j], lower[i],color,shade);
      else {
        triangle(upper[i],upper[j],lower[i],color,shade);
        triangle(upper[j],lower[j],lower[i],color,shade);
      }
    }
  }
  function drift(x,z,r,h,depth) {
    let prev=[[x,h,z]];
    for(let k=1;k<=4;k++){
      const t=k*Math.PI/8;
      const next=ring(x,h*Math.cos(t)-.02,z,r*Math.sin(t),depth*Math.sin(t),16,.05);
      band(prev,next,k<3?0xffeeec:0xd9def8);
      prev=next;
    }
  }
  function pine(x,z,h,layers) {
    const radius=h*(.12+rand()*.095);
    const lean=(rand()-.5)*h*.18;
    band(ring(x,h*.6,z,radius*.095,radius*.095,6),ring(x,0,z,radius*.17,radius*.17,6),0x43304a);
    for(let k=0;k<layers;k++){
      const f=k/layers, y=h*(.05+f*.79), w=radius*(1-f*.83), a=x+lean*f;
      const n=layers>4?14:8;
      const edge=ring(a,y,z,w,w,n,.61);
      const angle=k*.57;
      for(let j=0;j<n;j++){
        const p=edge[j], factor=j%2?1:.66;
        const dx=p[0]-a,dz=p[2]-z;
        p[0]=a+(dx*Math.cos(angle)-dz*Math.sin(angle))*factor;
        p[2]=z+(dx*Math.sin(angle)+dz*Math.cos(angle))*factor;
        p[1]+=w*(rand()*.28+(j%2?0:.24));
      }
      const top=[[a+lean*.2,Math.min(h,y+h*.245),z]];
      const shoulder=edge.map(([px,py,pz])=>[a+(px-a)*.49,py*.51+top[0][1]*.49,z+(pz-z)*.49]);
      if(compact && layers===3)band(top,edge,0xffeee5);
      else{
        band(top,shoulder,0xffeee5);
        band(shoulder,edge,0xe2e7ff);
      }
      const lip=edge.map(([px,py,pz])=>[px,py-.125*w,pz]);
      band(edge,lip,0x9395c2);
      band(lip,edge.map(([px,py,pz])=>[a+(px-a)*1.04,py-.38*w,z+(pz-z)*1.04]),0x233555);
    }
  }
  for(let i=0;i<95;i++){
    const x=i*width/95;
    pine(x,-21-rand()*5,1.8+rand()*2.2+1.5*Math.sin(x*.3),3);
  }
  for(let i=0;i<24;i++)drift(rand()*width,-16,6+rand()*6,.5+rand()*1.25,6);
  for(let i=0;i<10;i++){
    const x=8+i*10+rand()*2-(i===9?5:0);
    const z=-6-rand()*5;
    for(let j=-1;j<2;j++)pine(x+j*1.6,z+rand()*2,j?2+rand()*2.4:4.7+rand()*2.5,6);
    drift(x,z,3,.78,2.4);
  }
  for(let i=0;i<24;i++)drift(rand()*width,-7,3+rand()*3,.28+rand()*.6,2+rand()*2);

  for(let i=0;i<700;i++){
    const x=rand()*width,z=rand()*8-4,w=.012+rand()*.072;
    triangle([x-w,.008,z],[x+w,.008,z],[x,.008,z-w*.9],rand()<.52?0xffffff:0xb8bbdf);
  }

  const tile=new THREE.Group()
  const material=new THREE.MeshLambertMaterial({vertexColors:true})
  for(const {points,colors} of sections.values()){
    const geo=new THREE.BufferGeometry()
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
    geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3))
    geo.computeVertexNormals()
    tile.add(new THREE.Mesh(geo,material))
  }
  const tiles=[tile,tile.clone(),tile.clone()]
  scene.add(...tiles);
  return function update(cameraX,aspect) {
    sky.material.uniforms.orbX.value=-Math.min(.48,aspect*.25);
    ground.position.x=cameraX;
    const start=Math.floor(cameraX/width)-1;
    tiles.forEach((tile,i)=>tile.position.x=(start+i)*width);
  };
}
