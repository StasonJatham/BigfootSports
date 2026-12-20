import * as T from 'three'

function courseMarker(air, ski){
  const gate=new T.Group()
  const red=0xe42f48, navy=0x143050, cream=0xfff6d2, gold=0xffbd18
  function part(geometry,color,x,y,z){
    const material=new T.MeshStandardMaterial({color,roughness:.48})
    const mesh=new T.Mesh(geometry,material)
    mesh.position.set(x,y,z)
    gate.add(mesh)
    return mesh
  }
  if(air){
    const ring=part(new T.TorusGeometry(1.22,.11,8,36),gold,0,0,0)
    ring.rotation.y=-.88
    ring.material.emissive.set(0xa34b00)
    for(const s of [-1,1]){
      const gem=part(new T.OctahedronGeometry(.2),cream,0,s*1.22,0)
      gem.material.emissive.set(0xff9f09)
    }
  }else{
    for(const s of [-1,1]){
      const z=s*(ski ? .75 : .62)
      part(new T.CylinderGeometry(.055,.078,1,8),navy,0,.5,z)
      part(new T.BoxGeometry(.4,.1,.25),navy,0,.05,z)
      part(new T.SphereGeometry(.1,8,6),gold,0,1,z)
    }
    part(new T.BoxGeometry(.16,.33,ski?1.56:1.28),red,0,.73,0)
    for(const z of [-.36,0,.36]){
      part(new T.BoxGeometry(.17,.34,.12),cream,0,.73,z).rotation.x=.38
    }
    gate.rotation.y=-.45
  }
  return gate
}

function sled(){
  const group=new T.Group()
  const red=new T.MeshStandardMaterial({color:0xf64028})
  const base=new T.MeshStandardMaterial({color:0x15355b})
  for(const z of [-.25,.25]){
    const runner=new T.Mesh(new T.BoxGeometry(1.7,.075,.16),red)
    runner.position.set(0,.065,z)
    const tip=new T.Mesh(new T.BoxGeometry(.37,.075,.16),red)
    tip.position.set(.98,.15,z)
    tip.rotation.z=.55
    const rail=new T.Mesh(new T.BoxGeometry(1.1,.12,.08),base)
    rail.position.set(0,.15,z)
    group.add(runner,tip,rail)
  }
  const seat=new T.Mesh(new T.BoxGeometry(1.24,.09,.75),new T.MeshStandardMaterial({color:0xffae27}))
  seat.position.y=.23
  group.add(seat)
  return group
}

function race(id,name,control,hint){
  const air=id==='sky-rings',ski=id==='ski-slalom'
  return {id,name,unit:'m',create({group,hero,nut,camera,finish,burst}){
    const floor=air ? .5 : .76
    const ride=air?null:sled()
    if(ride)group.add(ride)
    let x=0,y=air?3:floor,z=ski?1.13:0,vy=0,lane=z,speed=0
    let running=false,done=false,next=0
    const gaps=[7,8,7.5,9,8,6.8,8.5]
    const course=[]
    for(let d=5.5,i=0;d<180;d+=gaps[i++%gaps.length]){
      course.push({x:d,y:air?3+1.15*Math.sin(i*1.86):0,
        z:ski?1.13*[1,-1,-1,1,-1,1,1,-1][i%8]:0})
    }
    const gates=Array.from({length:5},()=>courseMarker(air,ski))
    group.add(...gates)
    const tracks=[]
    if(ski){
      for(const lane of [-1.13,1.13]){
        const track=new T.Mesh(new T.PlaneGeometry(200,1.85),new T.MeshBasicMaterial({
          color:0x2887c2,opacity:.32,transparent:true,depthWrite:false}))
        track.rotation.x=-Math.PI/2
        track.position.set(90,.015,lane)
        group.add(track)
        tracks.push(track)
      }
    }
    function end(){
      done=true
      finish(x)
    }
    return {
      get score(){return x},
      get hint(){return running?'':hint},
      get button(){return running?'':control},
      tap(){
        if(done)return
        if(!running){
          running=true
          speed=4.5
          if(air)vy=4.6
        }else if(ski)lane=-lane
        else if(air)vy=5.1
        else if(y===floor)vy=9.4
      },
      tick(dt){
        if(!running||done)return
        speed=Math.min(9.4,speed+dt*.32)
        x=Math.min(180,x+speed*dt)
        if(ski)z=T.MathUtils.damp(z,lane,9,dt)
        else{
          const gravity=air?9.8:28
          y+=dt*(vy-gravity*dt*.5)
          vy-=gravity*dt
          if(y<=floor){
            y=floor
            vy=0
            if(air)return end()
          }
          if(air && y>5.6){y=5.6;vy=0}
        }
        const target=course[next]
        if(target && x>=target.x){
          const hit=air?Math.abs(y-target.y)>1.05:ski?Math.abs(z-target.z)<1.36:y<1.65
          if(hit)return end()
          burst(x,y)
          next++
        }
        if(x===180)end()
      },
      pose(time){
        const lift=air?y:Math.max(0,y-floor)
        const bank=ski?(lane-z)*.2:0
        hero.visible=x<14
        hero.position.set(-2,0,-.8)
        if(hero.visible)hero.userData.pose(time,0,y,false)
        nut.visible=true
        nut.position.set(x,y,z)
        nut.rotation.set(bank,bank,air?vy*.053:vy*.029)
        nut.userData.pose(time,running&&!done,{vx:speed,vy,y,bounces:0})
        if(ride){
          ride.position.set(x,lift,z)
          ride.rotation.set(bank,bank,vy*.029)
        }
        for(const track of tracks)track.material.opacity=lane===track.position.z ? .44 : .18
        for(let i=0;i<gates.length;i++){
          const target=course[next+i]
          const gate=gates[i]
          gate.visible=!!target && target.x-x<Math.max(11,6*camera.aspect+5)
          if(target)gate.position.set(target.x,target.y,target.z)
        }
        const distance=Math.max(10.2,11.8/camera.aspect)
        const cx=x+1.55+.9*T.MathUtils.smoothstep(x,0,3)
        const tilt=ski ? .66 : .18
        const base=air?2.75:ski ? .64 : 1.75
        camera.position.set(cx,base+distance*tilt,distance*Math.sqrt(1-tilt*tilt))
        camera.lookAt(cx,base,0)
      }
    }
  }}
}

export default [
  race('hurdle-dash','Hurdle Dash','START DASH','Tap to jump the barriers'),
  race('sky-rings','Sky Rings','TAKE OFF','Tap to flap through gold rings'),
  race('ski-slalom','Ski Slalom','START SLALOM','Tap to change lanes and dodge barriers')
]
