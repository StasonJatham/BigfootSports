import * as T from 'three'
import {piece,acorn} from './props.js'

const teal=0x00bca9, gold=0xffbd20, navy=0x133c62, red=0xff4a40
function view(camera,x,y,width){
  const z=Math.max(11,width/camera.aspect)
  camera.position.set(x,y+.17*z,z)
  camera.lookAt(x,y,0)
}

const glide={id:'kite',name:'Kite Trek',unit:'m',create({group,hero,nut,camera,burst,finish}){
  const wing=new T.Group()
  group.add(wing)
  for(const s of [-1,1]){
    for(let i=0;i<5;i++){
      const panel=piece(wing,new T.SphereGeometry(1,12,8),[red,gold,0xfffcdd,teal,navy][i],-.14*i,1.31-.042*i,s*(.42+.18*i))
      panel.scale.set(.55-.03*i,.075,.64)
      panel.rotation.y=-s*.63
    }
    const strut=piece(wing,new T.CylinderGeometry(.026,.026,1.46,8),navy,-.18,.64,s*.43)
    strut.rotation.x=s*.68
  }
  const cells=Array.from({length:8},(_,i)=>{
    const cell=new T.Group()
    group.add(cell)
    cell.position.set(i===0?6.6:9+10*i,[2.8,4,2.4,3.8,2.3,4.2,3.1,2.6][i],0)
    piece(cell,new T.OctahedronGeometry(.4),gold).scale.y=1.32
    piece(cell,new T.TorusGeometry(.69,.049,8,24),teal)
    return cell
  })
  piece(group,new T.CylinderGeometry(.067,.067,6,12),navy,86,3,-1)
  piece(group,new T.BoxGeometry(1.3,.68,.06),red,86.6,5.6,-1)
  let x=0,y=3.3,vy=0,fuel=3,active=false,cool=0,flash=0
  return {
    get score(){return x},
    get button(){return !active?'GLIDE':fuel?'LIFT  '+fuel+'/3':''},
    get hint(){return !active?'Collect crystals to recharge':flash>0?'Crystal caught!':fuel?'Tap to lift · save your charges':'Out of lift · glide to a crystal'},
    tap(){
      if(!active){active=true;vy=2;return}
      if(cool>0||!fuel)return
      fuel--;cool=.28;vy=5.1
    },
    tick(dt){
      if(!active)return
      cool-=dt;flash-=dt
      x=Math.min(86,x+6.6*dt)
      vy=Math.max(-2.35,vy-6.2*dt)
      y+=vy*dt
      if(y>5.7){y=5.7;vy=0}
      for(const cell of cells){
        if(cell.visible && Math.hypot(cell.position.x-x,cell.position.y-y)<.92){
          cell.visible=false;fuel=Math.min(3,fuel+1);flash=.52;burst(x,y)
        }
      }
      if(y<=.5||x===86)finish(y<=.5?Math.min(x,85.9):x)
    },
    pose(time){
      hero.visible=x<10
      hero.position.set(-1.85,0,-.65)
      if(hero.visible)hero.userData.pose(time,0,y,false)
      nut.position.set(x,y,0)
      nut.rotation.z=vy*.045
      nut.userData.pose(time,true,{vx:6.6,vy,y,bounces:0})
      wing.position.copy(nut.position)
      wing.rotation.set(.13*Math.sin(4*time),.18,vy*.065)
      for(const cell of cells)cell.children[0].rotation.y=time*3
      view(camera,x+2.35,3.3,13.4)
    }
  }
}}

const golf={id:'pine-golf',name:'Pine Golf',unit:'pts',create({group,hero,nut,camera,burst,finish}){
  const ball=new T.Group(),island=new T.Group(),trail=new T.Group()
  group.add(ball,island,trail)
  acorn(ball)
  const pin=piece(island,new T.CylinderGeometry(.038,.038,1.5,10),navy,0,.75,-.24)
  piece(island,new T.BoxGeometry(.61,.36,.06),red,.31,1.32,pin.position.z)
  piece(island,new T.CylinderGeometry(1.22,.93,.32,20),navy,0,-.2)
  piece(island,new T.CylinderGeometry(1.25,1.22,.1,20),teal,0,-.05)
  piece(island,new T.CylinderGeometry(.39,.39,.025,20),gold)
  const rise=piece(group,new T.ConeGeometry(.58,2,12),0x6ab6ea,.62,1,-.15)
  const tee=piece(group,new T.CylinderGeometry(.075,.12,1.12,10),navy,-1.7,.56)
  for(let i=0;i<16;i++)piece(trail,new T.SphereGeometry(.05,8,6),i===15?gold:navy)
  let hole=0,stage='ready',age=0,angle=.78,speed=6.7,hang=0,hitY=0,score=0,points=0
  function setup(){
    island.position.set([2.35,3,2.8][hole],[.28,.97,1.6][hole],0)
    rise.scale.y=[.66,1.1,1.38][hole]
    rise.position.y=rise.scale.y
    age=0;angle=.78;speed=6.7
  }
  setup()
  function place(obj,t){
    obj.position.set(tee.position.x+speed*Math.cos(angle)*t,1.35+speed*Math.sin(angle)*t-4.905*t*t,0)
  }
  function award(n){
    points=n;score+=n;stage='result';age=0
    if(n)burst(ball.position.x,ball.position.y)
  }
  return {
    get score(){return score},
    get button(){return ({ready:'TEE OFF',angle:'LOCK ANGLE',power:'DRIVE'})[stage]||''},
    get hint(){
      if(stage==='ready')return 'Clear the ice · land by the flag'
      if(stage==='result')return points?'+'+points+' pts':'Missed the green'
      if(stage==='blocked')return 'Hit the ice!'
      if(stage==='fly')return ''
      return 'Hole '+(hole+1)+'/3 · '+(stage==='angle'?Math.round(angle*180/Math.PI)+'° · aim high':'Tap when the arc lands on gold')
    },
    tap(){
      if(stage==='ready')stage='angle'
      else if(stage==='angle')stage='power'
      else if(stage==='power')stage='fly'
      else return
      age=0
    },
    tick(dt){
      age+=dt
      if(stage==='result'){
        if(age>.85){
          if(++hole===3)finish(score)
          else{setup();stage='angle'}
        }
        return
      }
      if(stage==='angle')angle=.79-.45*Math.cos(2.6*age)
      if(stage==='power')speed=6.7-2.4*Math.cos(3.2*age)
      if(stage==='blocked'){
        ball.position.y=Math.max(.22,hitY+age*(1.2-4.905*age))
        ball.position.x-=dt*1.7
        ball.rotation.z+=dt*6
        if(ball.position.y<=.22)award(0)
        return
      }
      const vy=speed*Math.sin(angle)
      const disc=vy*vy+19.62*(1.13-island.position.y)
      const greenTime=(vy+Math.sqrt(Math.max(0,disc)))/9.81
      const error=Math.abs(tee.position.x+speed*Math.cos(angle)*greenTime-island.position.x)
      const onGreen=disc>=0 && error<=1.22
      hang=onGreen?greenTime:(vy+Math.sqrt(vy*vy+19.62*1.13))/9.81
      if(stage==='fly'){
        const t=Math.max(0,age-.176)
        place(ball,Math.min(t,hang))
        ball.rotation.z=-t*6
        if(Math.abs(ball.position.x-rise.position.x)<.22 && ball.position.y<rise.scale.y*2+.16){
          hitY=ball.position.y;age=0;stage='blocked'
        }else if(t>=hang)award(onGreen?Math.min(100,Math.round(115-75*error)):0)
      }
    },
    pose(time){
      trail.visible=stage==='angle'||stage==='power'
      if(trail.visible)trail.children.forEach((dot,i)=>place(dot,hang*(i+1)/16))
      if(stage==='ready'||trail.visible){place(ball,0);ball.rotation.z=0}
      hero.position.set(-3.8,0,0)
      hero.userData.pose(time,stage==='fly'?Math.min(1,age/.32):stage==='blocked'?1:stage==='result'?1-T.MathUtils.smoothstep(age,.18,.8):0,2,true)
      nut.position.set(island.position.x+.83,island.position.y+.49,-.35)
      nut.rotation.y=-1.85
      nut.userData.pose(time,false)
      view(camera,-.2,2.32,14.4)
    }
  }
}}

export default [glide,golf]
