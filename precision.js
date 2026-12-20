import * as T from 'three'

import {piece,cylinder,acorn} from './props.js'

const red=0xff3537, ice=0xe6faff, navy=0x143964, gold=0xffbc22
function target(group,flat){
  for(const [i,color] of [navy,ice,red,ice,gold].entries()){
    const layer=cylinder(group,1-i*.2,i?.012:.07,color,0)
    if(flat)layer.position.y=i*.014
    else{
      layer.rotation.x=Math.PI/2
      layer.position.z=i*.015
    }
  }
  if(!flat){
    piece(group,new T.BoxGeometry(.14,3,.14),navy,0,-1.45,-.14)
    piece(group,new T.BoxGeometry(.86,.12,.58),navy,0,-2.94,-.14)
  }
}
function stone(group){
  cylinder(group,.36,.19,navy)
  cylinder(group,.375,.055,ice)
  cylinder(group,.31,.06,red,.11)
  cylinder(group,.052,.13,red,.19)
  piece(group,new T.BoxGeometry(.3,.07,.095),red,.05,.27)
}
function basket(group){
  piece(group,new T.TorusGeometry(.61,.055,8,36),red).rotation.x=Math.PI/2
  const net=new T.CylinderGeometry(.6,.32,.72,12,3,true)
  group.add(new T.LineSegments(new T.WireframeGeometry(net),new T.LineBasicMaterial({color:ice})))
  group.children[1].position.y=-.37
  cylinder(group,.34,.075,navy,-.73)
  cylinder(group,.13,.44,red,-.97)
  cylinder(group,.39,.09,navy,-1.23)
}
function event(id,name){
  return {id,name,unit:'pts',create({group,hero,nut,camera,finish,burst}){
    const lantern=id==='lantern', shot=lantern||id==='snowball', slide=id==='curling'
    const goal=new T.Group(), ball=new T.Group(), guide=new T.Group()
    group.add(goal,ball,guide)
    if(shot){
      if(lantern){
        piece(goal,new T.SphereGeometry(.65,16,12),red).scale.y=1.12
        for(const y of [-.65,.65])cylinder(goal,.32,.13,navy,y)
        for(const y of [-.5,.5])cylinder(goal,.496,.062,gold,y)
        piece(goal,new T.TorusGeometry(.23,.044,8,24),gold,0,.84)
        piece(goal,new T.CylinderGeometry(.11,.18,.38,12),gold,0,-.88)
        piece(goal,new T.SphereGeometry(.244,16,10),gold,0,0,.625)
        piece(goal,new T.TorusGeometry(.3,.038,8,24),ice,0,0,.604)
      }else target(goal,false)
      goal.position.set(2.42,3,0)
      piece(ball,new T.IcosahedronGeometry(.21,2),ice)
      for(let i=1;i<=9;i++)piece(guide,new T.SphereGeometry(.052,8,6),i===9?red:navy)
    }else if(slide){
      target(goal,true)
      goal.position.set(1.38,.04,0)
      stone(ball)
      piece(guide,new T.ConeGeometry(.14,.28,8),red,0,1.1).rotation.z=Math.PI
    }else{
      basket(goal)
      goal.position.set(1.15,1.28,0)
      acorn(ball)
      for(let i=0;i<6;i++)piece(guide,new T.SphereGeometry(.04,8,6),navy,1.15,2.1+i*.36)
    }
    let stage='ready',age=0,round=1,aim=0,stopX=0,swing=0
    const action=lantern?'FIRE':shot?'STRIKE':slide?'BRAKE':'DROP'
    const cue=lantern?'Fire on gold · chain hits for bonus':shot?'Line up the red dot':slide?'Brake just before the arrow':'Lead the moving basket'
    let clock=0,chain=0
    function drift(t){
      return Math.sin(t*(1.9+.38*round)-1.48)
    }
    function start(){
      clock=0
      age=0
      stage='aim'
      swing=0
      ball.visible=true
      goal.scale.setScalar(1)
      game.hint=round+'/3 · '+cue
      game.button=action
    }
    function award(error,radius){
      let points=Math.max(0,Math.round(100*(1-error/radius)))
      let label=''
      if(lantern){
        chain=points?chain+1:0
        ball.visible=!points
        if(points){
          const bonus=Math.min(100-points,10*(chain-1))
          points+=bonus
          label=error<.24?'Bullseye! · ':bonus?chain+' in a row · ':''
        }
      }
      game.score+=points
      if(points)burst(ball.position.x,ball.position.y)
      game.hint=points?label+'+'+points+' pts':'Missed!'
      game.button=''
      stage='result'
      age=0
    }
    function arc(t){
      return 1.35+(aim-1.35)*t+1.43*t*(1-t)
    }
    const game={
      score:0,hint:cue,button:'START',
      tap(){
        if(stage==='ready')start()
        else if(stage==='aim'){
          stopX=ball.position.x
          stage='fly'
          game.button=''
          age=0
        }
      },
      tick(dt){
        age+=dt
        const ready=stage==='ready', aiming=stage==='aim', moving=stage==='fly'
        if(stage==='result'){
          if(lantern){
            if(chain){
              const bounce=Math.sin(age*12)*Math.exp(-4*age)
              goal.scale.setScalar(1+.36*bounce)
              goal.rotation.z=-1.42*bounce
              goal.position.x+=dt*4*Math.exp(-6*age)
              goal.position.y+=dt*1.6
            }else{
              ball.position.x+=dt*5.46
              ball.position.y-=dt*9.81*age
            }
          }
          if(age>.85){
            if(round===3){stage='done';finish(game.score)}
            else{round++;start()}
          }
          return
        }
        if(stage==='done')return
        guide.visible=ready||aiming
        if(shot){
          if(lantern){
            if(!ready)clock+=dt
            const wave=drift(clock)
            const weave=(round-1)*.34
            goal.position.x=2.42+weave*wave*Math.cos(clock*2)
            goal.position.y=2.95+1.6*wave
            goal.rotation.z=.18*Math.sin(clock*3)
            if(!moving){
              const onTarget=aiming && Math.abs(drift(clock+.716))<.24
              const marker=guide.children[8]
              marker.material.color.setHex(onTarget?gold:red)
              marker.scale.setScalar(onTarget?3.5:1.75)
              game.button=ready?'START':onTarget?'FIRE!':'FIRE'
            }
          }
          if(!moving){
            aim=lantern?2.95:3+1.46*Math.sin((ready?0:age)*(2.7+.61*round)-1.4)
            guide.children.forEach((dot,i)=>{
              const t=(i+1)/9
              dot.position.set(-.53+t*2.95,arc(t),.27)
            })
          }else swing=Math.min(1,age/.32)
          const t=moving?T.MathUtils.clamp((age-.176)/.54,0,1):0
          ball.position.set(-.53+2.95*t,arc(t),.24)
          if(t===1)award(Math.hypot(ball.position.x-goal.position.x,aim-goal.position.y),lantern ? .93 : 1)
        }else if(slide){
          const speed=1.6+.45*round
          goal.position.x=[1.38,1.95,1.64][round-1]
          guide.position.x=goal.position.x
          if(!moving)swing=ready?0:Math.min(1,age/.3)
          const t=Math.min(age,speed/6)
          const x=moving?stopX+t*(speed-3*t):-.53+speed*Math.max(0,(ready?0:age)-.16)
          ball.position.set(x,.18,0)
          ball.rotation.y=x*3
          if((moving && age>=speed/6)||x>3.18)award(Math.abs(x-goal.position.x),1)
        }else{
          const t=moving?Math.min(age,.75):0
          goal.position.x=1.15+1.45*Math.sin((ready?0:moving?age+aim:age)*(1.38+round*.45)-1.57)
          if(aiming)aim=age
          ball.position.set(1.15,4.04-4.905*t*t,0)
          ball.rotation.z=-t*3
          if(t===.75)award(Math.abs(goal.position.x-1.15),.62)
        }
      },
      pose(time){
        hero.visible=nut.visible=true
        hero.position.set(-2.63,0,0)
        hero.rotation.set(0,0,0)
        const recovery=stage==='result'?T.MathUtils.smoothstep(age,.2,.82):0
        hero.userData.pose(time,swing*(1-recovery),ball.position.y,shot||slide)
        nut.position.set(shot||slide?-1.49:1.15,(shot||slide) ? .51 :4.85+.05*Math.sin(time*4),shot||slide?-1:0)
        nut.rotation.set(0,0,0)
        nut.userData.pose(time,false)
        const z=Math.max(9.8,11.3/camera.aspect)
        camera.position.set(-.3,2.38+z*(slide ? .47 :.155),z)
        camera.lookAt(-.3,2.38,0)
      }
    }
    game.tick(0)
    return game
  }}
}
const rescue={id:'sky-rescue',name:'Sky Rescue',unit:'pts',create({group,hero,nut,camera,finish,burst}){
  const net=new T.Group()
  group.add(net)
  basket(net)
  net.scale.setScalar(1.42)
  const pad=cylinder(group,.68,.26,navy,.13)
  cylinder(group,.72,.09,gold,.3)
  const ball=piece(group,new T.IcosahedronGeometry(.2,2),ice)
  const sight=piece(group,new T.TorusGeometry(.44,.043,8,32),gold,0,3.5,.4)
  const aim=new T.Vector3()
  let phase='ready',age=0,clock=0,round=0,points=0,vx=0,y=.84,vy=0,x=0
  const peak=()=>[3.5,4.3,3.1][round]
  function setup(){
    clock=age=0
    phase='arc'
    net.position.set(2.48,[1.72,2.16,1.9][round],0)
    sight.position.set(0,peak(),.4)
    sight.visible=ball.visible=true
    ball.position.set(-1.35,1.35,0)
    x=0;y=.84;vy=0
  }
  setup()
  phase='ready'
  return {
    score:0,
    get button(){return phase==='ready'?'BOUNCE':phase==='arc'?'FIRE':''},
    get hint(){
      if(phase==='ready')return 'Launch your squirrel toward the net'
      if(phase==='arc')return round+1+'/3 · Tap ahead or fire as it rises'
      if(phase==='land')return points?'Rescued! +'+points+' pts':'Missed the net'
      return ''
    },
    tap(point){
      if(phase==='ready'){setup();return}
      if(phase!=='arc')return
      if(point){
        camera.updateMatrixWorld()
        aim.set(point.x,point.y,.5).unproject(camera).sub(camera.position)
        aim.multiplyScalar(-camera.position.z/aim.z).add(camera.position)
        sight.position.set(aim.x,aim.y,.4)
      }else aim.set(0,peak(),0)
      phase='throw';age=0
    },
    tick(dt){
      if(phase==='ready')return
      age+=dt
      if(phase==='arc'||phase==='throw'){
        clock+=dt
        const v=Math.sqrt(19.62*(peak()-.84)),t=clock%(2*v/9.81)
        vy=v-9.81*t
        y=.84+t*(v-4.905*t)
        if(phase==='throw'){
          const u=T.MathUtils.clamp((age-.16)/.24,0,1)
          ball.position.set(-1.35+(aim.x+1.35)*u,1.35+(aim.y-1.35)*u+.283*u*(1-u),.15)
          if(u===1){
            const error=Math.hypot(aim.x,aim.y-y)
            vx=vy=0
            if(error<.68){
              burst(0,y)
              vx=(net.position.x-.72*aim.x)/.88
              vy=(net.position.y+.26-y)/.88+4.905*.88+1.25*(y-aim.y)
            }
            ball.visible=sight.visible=false
            phase='drift';age=0
          }
        }
      }else if(phase==='drift'){
        x=vx*age
        y+=dt*(vy-4.905*dt)
        vy-=9.81*dt
        if(vx && y<=net.position.y+.26 && y-dt*(vy+4.905*dt)>net.position.y+.26 && vy<0){
          points=Math.max(0,Math.round(100*(1-Math.abs(x-net.position.x)/.75)))
        }else points=0
        if(points){
          y=net.position.y+.26
          this.score+=points
          burst(x,y)
          phase='land';age=0;vy=0
        }else if(y<=(vx?.5:.84)){
          y=vx?.5:.84;vy=points=0
          phase='land';age=0
        }
      }else if(age>=.7){
        if(round===2)finish(this.score)
        else{round++;setup()}
      }
    },
    pose(time){
      hero.position.set(-3.3,0,0)
      const swing=phase==='throw'?Math.min(1,age/.32):phase==='drift'?1-T.MathUtils.smoothstep(age,0,.4):0
      hero.userData.pose(time,swing,y,true)
      nut.position.set(x,y,0)
      nut.rotation.z=vy*.045
      nut.userData.pose(time,Math.abs(vy)>.1,{vx:0,vy,y,bounces:0})
      pad.scale.y=1-.28*Math.max(0,1-(y-.84)*3)
      const z=Math.max(11,12/camera.aspect)
      camera.position.set(-.4,2.36+z*.16,z)
      camera.lookAt(-.4,2.36,0)
    }
  }
}}
export default [rescue,event('lantern','Lantern Rush'),event('snowball','Snowball Strike'),event('curling','Ice Curling'),event('hoops','Acorn Hoops')]
