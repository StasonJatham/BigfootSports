import {cliff} from './cliff.js'
import * as T from 'three'

const tau=2*Math.PI
const gold=0xffbd20, teal=0x13bfa4, navy=0x16385f, ice=0xe6faff, coral=0xff5944

function props(parent){
  const sphere=new T.SphereGeometry(1,14,9), cylinder=new T.CylinderGeometry(1,1,1,24)
  const box=new T.BoxGeometry(), ring=new T.TorusGeometry(1,.08,8,36)
  function add(shape,color,x,y,z,w,h,d){
    const mesh=new T.Mesh(shape,new T.MeshStandardMaterial({color}))
    mesh.position.set(x,y,z)
    mesh.scale.set(w,h,d)
    parent.add(mesh)
    return mesh
  }
  return {
    disc:(color,x,y,z,r,h)=>add(cylinder,color,x,y,z,r,h,r),
    ball:(color,x,y,z,r,h)=>add(sphere,color,x,y,z,r,h,r),
    bar:(...args)=>add(box,...args),
    hoop:(color,x,y,r)=>{
      const hoop=add(ring,color,x,y,0,r,r,r)
      hoop.rotation.x=Math.PI/2
      return hoop
    }
  }
}

function frame({hero,nut,camera},time,x,y,vy,roll,center){
  hero.visible=center<8
  hero.position.set(-2.2,0,-.8)
  hero.rotation.set(0,0,0)
  if(hero.visible)hero.userData.pose(time,0,y,false)
  nut.visible=true
  nut.position.set(x,y,0)
  nut.rotation.set(0,0,roll)
  nut.userData.pose(time,vy!==0,{vx:0,vy,y,bounces:0},Math.max(0,-vy))
  const z=Math.max(10.5,8.35/camera.aspect)
  camera.position.set(0,center+.16*z,z)
  camera.lookAt(0,center,0)
}

function highJump(ctx){
  const {group,burst,finish,hero,nut,camera}=ctx
  const mountains=ctx.headless?null:cliff(group,ctx.compact)
  const ledges=Array.from({length:14},(_,i)=>({x:i%2?-1.35:1.35,y:2+2.45*i,kick:0}))
  const {bar,hoop}=props(group)
  const summit=36.8
  bar(navy,2.1,summit-.24,-.25,3,.42,1.9)
  bar(ice,2.1,summit,-.25,3,.12,1.9)
  bar(gold,2.27,summit+1.05,-.36,.055,2.1,.055)
  bar(coral,1.8,summit+1.84,-.36,.92,.51,.06)
  const marker=bar(gold,0,0,.2,1.3,.07,.17)
  const bullseye=bar(ice,0,0,.1,.56,.11,.24)
  const ripple=hoop(gold,0,0,1)
  ripple.material.transparent=true
  let charge=0,pulse=0,holding=false,windup=0
  const power=()=>Math.sin(Math.min(1,windup/.7)*Math.PI/2)**2
  let turn=0,miss=false,x=0,y=.5,vx=0,vy=0,level=0,active=false,diving=false,center=2.65
  return {
    won:false,score:0,button:'JUMP',hint:'Hold to charge · release on gold',
    hold(){
      if(active)return this.tap()
      holding=true
      this.hint='Release at full power'
    },
    release(){
      if(holding)this.tap()
    },
    tap(){
      if(!active){
        holding=false
        active=true
        vy=8+power()*.8
        vx=(1.35-x)*9.81/(vy+Math.sqrt(vy*vy-19.62*(2.5-y)))
        if(power()>.95)charge=1
        this.hint='Hit white centres for summit lift'
        this.button=''
      }else if(level && level<ledges.length && !diving && !miss){
        diving=true
        vx*=.08
        vy=-8
        this.button=''
      }
    },
    tick(dt){
      if(holding){
        windup+=dt
        const blend=T.MathUtils.smoothstep(windup,0,.24)
        x=(-.67+.64*Math.cos(windup*8))*blend
        y=.5+(.74+.64*Math.sin(windup*8))*blend
        const n=Math.round(100*power())
        this.button=n>95?'RELEASE!':'CHARGE '+n+'%'
        if(windup>1.3)this.release()
      }
      if(!active)return
      pulse=Math.max(0,pulse-dt)
      for(const ledge of ledges)ledge.kick*=Math.exp(-10*dt)
      const before=y
      x+=vx*dt
      y+=dt*(vy-4.905*dt)
      vy-=9.81*dt
      if(Math.abs(x)>1.94){
        x=Math.sign(x)*1.94
        vx*=-.85
      }
      turn=T.MathUtils.damp(turn,vx<0?-1.86:0,14,dt)
      if(miss){
        if(y<=.5 || y<center-8){y=Math.max(y,.5);vy=0;finish(this.score)}
        return
      }
      this.score=Math.max(this.score,y-.5)
      center=T.MathUtils.damp(center,Math.max(2.65,y+.32),7,dt)
      const target=ledges[level]
      if(!target){
        if(vy<0 && y<=summit+.56){
          y=summit+.56;vy=0;this.won=true
          burst(x,y)
          finish(this.score)
        }
        return
      }
      const error=Math.abs(x-target.x)
      const aligned=error<.72
      if(level && !diving && pulse===0)this.hint=aligned && y>=target.y+.5?'Drop now!':'Tap above the next animal'
      if(before>=target.y+.5 && y<target.y+.5 && aligned){
        y=target.y+.5
        target.kick=1
        burst(target.x,target.y)
        if(diving && error<=.28){
          charge++
          pulse=.42
          ripple.position.set(x,target.y+.14,0)
        }
        level++
        diving=false
        if(level===ledges.length){
          const lift=.15*charge
          vy=Math.sqrt(8.9**2+19.62*lift)
          const flight=(vy+Math.sqrt(vy*vy-19.62*(summit+.56-y)))/9.81
          vx=(1.68-x)/flight
          this.button=''
          this.hint=charge?'Summit lift +'+lift.toFixed(2)+' m':'Summit!'
        }else{
          vx=-Math.sign(target.x)*(3.05+.048*level)
          vy=8.9
          this.button='DROP'
          this.hint=pulse?'Perfect! Lift ×'+charge:'Tap above the next animal'
        }
      }else if(vy<0 && y<target.y+.5){
        miss=true
        this.button=''
        this.hint='Missed the ledge'

      }
    },
    pose(time){
      mountains(center,ledges,time)
      const target=ledges[level]
      if(holding){
        ripple.position.set(-.67,1.24,0)
        ripple.scale.setScalar(.7+.24*power())
        ripple.material.opacity=.85
        ripple.material.color.set(power()>.95?gold:teal)
      }
      ripple.rotation.x=holding?0:Math.PI/2
      ripple.visible=holding || pulse>0
      if(pulse>0){
        ripple.material.color.set(gold)
        ripple.scale.setScalar(1.35-2.5*pulse)
        ripple.material.opacity=pulse/.42
      }
      marker.visible=!!target && !miss
      bullseye.visible=marker.visible && level>0
      if(target){
        marker.position.set(target.x,target.y+.06,0)
        bullseye.position.set(target.x,target.y+.09,.06)
        bullseye.scale.y=.12+.03*Math.sin(time*8)
        marker.material.color.set(Math.abs(x-target.x)<.72 && y>=target.y+.5?teal:gold)
      }
      hero.visible=center<6
      hero.position.set(-1.48,0,-.55)
      hero.scale.setScalar(.87)
      if(hero.visible)hero.userData.pose(time,holding?.4*power():0,y,false)
      nut.position.set(x,y,0)
      nut.rotation.set(0,turn,holding?windup*8:diving && vy<0?-.4:vy*.031)
      nut.userData.pose(time,active,{vx:Math.abs(vx),vy,y,bounces:level},Math.max(0,-vy))
      const z=Math.max(10.3,8.2/camera.aspect)
      camera.position.set(0,center+.08*z,z)
      camera.lookAt(0,center,0)
    }
  }
}

function trampoline(ctx){
  const {group,burst,finish}=ctx
  const {disc,hoop,bar,ball}=props(group)
  disc(navy,0,.24,0,1.1,.42)
  disc(teal,0,.46,0,1.04,.08)
  const rim=hoop(gold,0,.5,1.08)
  disc(navy,1.8,9,-.6,.05,18)
  ball(coral,1.8,18,-.6,.12,.12)
  for(let i=1;i<=18;i++)bar(i%5?ice:gold,1.66,i,-.6,i%5?.28:.65,.075,.09)
  const flag=bar(coral,1.47,1,-.6,.65,.14,.12)
  let y=4,vy=0,active=false,bounces=0,power=null,compression=0
  return {
    score:0,button:'DROP',hint:'Tap at each landing for a boost',
    tap(){
      if(!active){active=true;this.button='BOOST';this.hint='Tap just before landing';return}
      if(vy>=0 || power!==null || bounces===3)return
      const seconds=(Math.sqrt(vy*vy+19.62*(y-1))+vy)/9.81
      power=Math.max(0,1-Math.abs(seconds-.075)/.27)
      this.button=''
      this.hint=power>.8?'Perfect!':power>.2?'Nice!':'Too early'
    },
    tick(dt){
      if(!active)return
      compression*=Math.exp(-14*dt)
      y+=dt*(vy-4.905*dt)
      vy-=9.81*dt
      if(bounces)this.score=Math.max(this.score,y-1)
      if(y>1)return
      y=1
      if(bounces===3){vy=0;finish(this.score);return}
      if(power>.5)burst(0,y)
      vy=Math.sqrt(.88*vy*vy+19.62*(.7+4.3*(power||0)))
      compression=1
      power=null
      bounces++
      this.button=bounces<3?'BOOST':''
      this.hint=bounces<3?'Boost '+(bounces+1)+' of 3 · Tap on descent':'Final jump'
    },
    pose(time){
      flag.position.y=1+this.score
      rim.position.y=.5-.11*compression
      rim.material.color.set(vy<0 && y<1.6 && power===null?teal:gold)
      frame(ctx,time,0,y,vy,.014*vy,Math.max(2.5,y-.25))
    }
  }
}

function cloudClimb(ctx){
  const {group,burst,finish}=ctx
  const clouds=[]
  for(let i=0;i<2;i++){
    const cloud=new T.Group()
    group.add(cloud)
    const {ball,disc}=props(cloud)
    for(let n=-2;n<=2;n++)ball(ice,n*.29,-.21,0,.37,.31-.05*Math.abs(n))
    const pad=disc(gold,0,0,0,.76,.1)
    clouds.push({cloud,pad})
  }
  const spacing=2.3
  let level=0,clock=0,flight=0,y=.5,vy=0,offset=1.68,miss=false
  const target=()=>clouds[(level+1)%2]
  return {
    score:0,button:'JUMP',hint:'Jump when the cloud turns green',
    tap(){
      if(flight || miss)return
      miss=Math.abs(offset)>.69
      vy=7.6
      flight=1
      this.button=''
      this.hint=miss?'Off target':''
    },
    tick(dt){
      if(!flight){
        clock+=dt
        offset=1.68*Math.cos(clock*(2.4+.22*level))
        return
      }
      y+=dt*(vy-4.905*dt)
      vy-=9.81*dt
      if(miss){
        if(y<=.5){y=.5;vy=0;finish(this.score)}
        return
      }
      if(vy<0 && y<=.5+(level+1)*spacing){
        level++
        this.score=spacing*level
        y=.5+this.score; vy=flight=clock=0
        burst(0,y)
        offset=1.68
        if(level===12){finish(this.score);return}
        this.button='JUMP'
        this.hint='Cloud '+(level+1)+' of 12 · Tap on green'
      }
    },
    pose(time){
      const next=target(), current=clouds[level%2]
      current.cloud.position.set(0,this.score,0)
      current.cloud.visible=!miss || vy>0
      current.pad.material.color.set(teal)
      next.cloud.position.set(offset,this.score+spacing,-1.05)
      next.cloud.visible=level<12
      next.pad.material.color.set(Math.abs(offset)<=.69?teal:gold)
      frame(ctx,time,0,y,vy,.022*vy,Math.max(2.25,y+1))
    }
  }
}

function cliffDive(ctx){
  const {group,burst,finish}=ctx
  const {bar,disc,hoop}=props(group)
  bar(navy,-2.35,7,-.35,2.4,14,1.7)
  bar(ice,-2.35,14,-.35,2.5,.28,1.9)
  for(let i=0;i<7;i++)bar(i%2?teal:gold,-1.15,i*2+1,-.35,.04,.6,1.72)
  bar(teal,-1.17,14.24,0,2.45,.2,.77)
  bar(gold,-.08,14.24,0,.22,.21,.78)
  disc(0x008dc9,1,.04,0,1.9,.08)
  hoop(ice,1,.08,1.9)
  hoop(0x7affff,1,.09,1.2)
  let active=false,locked=false,t=0,y=14.85,vy=0,angle=0
  return {
    score:0,button:'DIVE',hint:'Spin, then tap to lock feet down',
    tap(){
      if(!active){active=true;vy=3;this.button='LOCK';this.hint='More full flips earn more points';return}
      if(locked)return
      locked=true
      this.button=''
      this.hint='Locked'
    },
    tick(dt){
      if(!active)return
      t+=dt
      y+=dt*(vy-4.905*dt)
      vy-=9.81*dt
      if(!locked)angle=t*tau*1.66
      const flips=Math.round(angle/tau)
      const alignment=Math.max(0,1-Math.abs(angle-flips*tau)/1.57)
      this.score=Math.round(flips*100*alignment)
      if(y<=.6){
        y=.6;vy=0
        if(!locked)this.score=0
        if(this.score)burst(1,y)
        finish(this.score)
      }
    },
    pose(time){
      frame(ctx,time,Math.min(1,t*.52),y,vy,-angle,Math.max(2.25,y-.7))
      ctx.hero.visible=false
    }
  }
}

export default [
  {id:'cliff-jump',name:'High Jump',unit:'m',create:highJump},
  {id:'high-jump',name:'Trampoline',unit:'m',create:trampoline},
  {id:'cloud-climb',name:'Cloud Climb',unit:'m',create:cloudClimb},
  {id:'cliff-dive',name:'Cliff Dive',unit:'pts',create:cliffDive}
]
