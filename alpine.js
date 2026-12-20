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
  const feathers=[]
  const oval=new T.SphereGeometry(1,14,10)
  piece(wing,oval,navy,0,1.3).scale.set(.8,.33,.36)
  piece(wing,oval,teal,.48,1.52).scale.set(.41,.4,.38)
  piece(wing,oval,gold,.87,1.45).scale.set(.26,.09,.19)
  piece(wing,oval,navy,-.76,1.38).scale.set(.44,.07,.29)
  for(const s of [-1,1]){
    piece(wing,oval,0xfffcdd,.65,1.59,s*.29).scale.set(.17,.18,.11)
    piece(wing,oval,navy,.72,1.59,s*.38).scale.set(.065,.098,.045)
    const fan=new T.Group()
    feathers.push(fan)
    wing.add(fan)
    fan.position.set(0,1.31,s*.23)
    for(let i=0;i<5;i++){
      const panel=piece(fan,oval,[red,gold,0xfffcdd,teal,navy][i],-.14*i,-.042*i,s*(.38+.22*i))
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
  let x=0,y=.5,vy=0,energy=100,active=false,cool=0,flash=0
  let clock=0,toss=0,phase='wait'
  const birdX=t=>4*Math.sin(1.6*t-1.6)
  const ready=()=>Math.abs(birdX(clock+.5))<1.24
  const halo=piece(group,new T.TorusGeometry(.78,.06,8,28),gold,0,3.3,-.25)
  return {
    get score(){return x},
    get button(){return phase==='wait'?(ready()?'TOSS NOW!':'TOSS'):!active?'':'LIFT  '+Math.floor(energy)+'%'},
    get hint(){return phase==='wait'?'Toss when the ring turns green':!active?'':flash>0?'Crystal caught!':energy>=30?'Tap to flap · costs 30%':'Glide to recharge'},
    tap(){
      if(phase==='wait'){phase='toss';return}
      if(!active)return
      if(cool>0||energy<30)return
      energy-=30;cool=.35;vy=5.1
    },
    tick(dt){
      clock+=dt
      if(phase==='wait')return
      if(!active){
        toss+=dt
        const elapsed=Math.max(0,toss-.15)
        vy=9.71675-9.81*elapsed
        y=.5+elapsed*(9.71675-4.905*elapsed)
        if(phase==='toss' && toss>=.5){
          if(Math.abs(birdX(clock))<1.24){
            phase='ride';active=true;vy=2;y=3.3
            burst(0,y)
          }else phase='miss'
        }
        if(phase==='miss' && y<=.5)finish(0)
        return
      }
      cool-=dt;flash-=dt
      x=Math.min(86,x+6.6*dt)
      vy=Math.max(-2.35,vy-6.2*dt)
      if(vy<0)energy=Math.min(100,energy-vy*dt*4)
      y+=vy*dt
      if(y>5.7){y=5.7;vy=0}
      for(const cell of cells){
        if(cell.visible && Math.hypot(cell.position.x-x,cell.position.y-y)<.92){
          cell.visible=false;energy=Math.min(100,energy+30);flash=.52;burst(x,y)
        }
      }
      if(y<=.5||x===86)finish(y<=.5?Math.min(x,85.9):x)
    },
    pose(time){
      hero.visible=x<10
      hero.position.set(-1.85,0,-.65)
      if(hero.visible)hero.userData.pose(time,Math.min(1,toss/.36),y,toss>0)
      nut.position.set(x,y,0)
      nut.rotation.z=vy*.045
      nut.userData.pose(time,toss>.15,{vx:active?6.6:0,vy,y,bounces:0})
      halo.visible=phase==='wait'
      if(halo.visible)halo.material.color.setHex(ready()?teal:gold)
      if(active)wing.position.copy(nut.position)
      else wing.position.set(birdX(clock),3.3,0)
      wing.rotation.set(.13*Math.sin(4*time),.18,vy*.065)
      const stroke=.14*Math.sin(5*time)+Math.max(0,cool/.35)*Math.sin(cool*18)
      feathers[0].rotation.x=stroke
      feathers[1].rotation.x=-stroke
      for(const cell of cells)cell.children[0].rotation.y=time*3
      view(camera,x+2.35*T.MathUtils.smoothstep(x,0,3),3.3,13.4)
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
  const ring=piece(group,new T.TorusGeometry(.56,.074,8,24),gold)
  ring.rotation.y=.89
  const tee=piece(group,new T.CylinderGeometry(.075,.12,1.12,10),navy,-1.7,.56)
  for(let i=0;i<16;i++)piece(trail,new T.SphereGeometry(.05,8,6),i===15?gold:navy)
  let hole=0,stage='ready',age=0,angle=.78,speed=6.7,hang=0,hitY=0,score=0,points=0
  function setup(){
    island.position.set([2.35,3,2.8][hole],[.28,.97,1.6][hole],0)
    rise.scale.y=[.66,1.1,1.33][hole]
    rise.position.y=rise.scale.y
    ring.position.set(rise.position.x,[2.61,3.04,3.42][hole],0)
    ring.visible=true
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
      if(stage==='ready')return 'Fly through gold · land by the flag'
      if(stage==='result')return points?(ring.visible?'':'Ring bonus · ')+'+'+points+' pts':'Missed the green'
      if(stage==='blocked')return 'Hit the ice!'
      if(stage==='fly')return ring.visible?'':'Ring! Land to bank it'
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
        const dx=Math.abs(ball.position.x-rise.position.x)
        const height=rise.scale.y*2
        if(ring.visible && dx<.04 && Math.abs(ball.position.y-ring.position.y)<.46){
          ring.visible=false
          burst(ring.position.x,ring.position.y)
        }
        if(ball.position.y<height+.22 && dx<.22+.58*Math.max(0,1-ball.position.y/height)){
          hitY=ball.position.y;age=0;stage='blocked'
        }else if(t>=hang)award(onGreen?Math.min(100,Math.round((ring.visible?100:125)-75*error)):0)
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

const rally={id:'ridge-rally',name:'Ridge Rally',unit:'m',create({group,hero,nut,camera,burst,finish}){
  const sled=new T.Group(),trail=new T.Group()
  group.add(sled,trail)
  acorn(sled)
  sled.scale.setScalar(1.6)
  for(let i=0;i<14;i++)piece(trail,new T.SphereGeometry(.078,8,6),i===13?gold:navy)
  const pads=[18,42,70,100].map(x=>{
    const pad=piece(group,new T.CylinderGeometry(1.65,1.42,.22,20),teal,x,.11)
    piece(pad,new T.TorusGeometry(1.24,.088,8,28),gold,0,.13).rotation.x=Math.PI/2
    return pad
  })
  const gates=[7,30,60,91].map(x=>{
    const gate=piece(group,new T.CylinderGeometry(.28,.42,2.1,10),red,x,1.05)
    piece(gate,new T.CylinderGeometry(.32,.33,.32,10),0xffffff,0,.59)
    piece(gate,new T.SphereGeometry(.32,10,8),gold,0,1.05)
    return gate
  })
  for(const x of [55,120]){
    piece(group,new T.CylinderGeometry(.065,.065,4,8),navy,x,2,-1)
    piece(group,new T.BoxGeometry(1.45,.9,.09),gold,x+.72,3.55,-1)
  }
  let stage='ready',age=0,stroke=1,x=0,y=.42,start=0,vx=0,vy=0,angle=.32,speed=12,cue=''
  return {
    get score(){return x},
    get button(){return stage==='ready'?'TEE OFF':stage==='angle'?'LOCK ANGLE':stage==='power'?'DRIVE':''},
    get hint(){
      const label='Shot '+stroke+'/4 · '
      if(stage==='ready')return label+(stroke===1?'Clear red · bounce on teal':'Last shot +'+(x-start).toFixed(1)+' m')
      if(stage==='angle')return label+Math.round(angle*180/Math.PI)+'°'
      if(stage==='power')return label+Math.round(speed/15*100)+'% power'
      return cue
    },
    tap(){
      if(stage==='ready'){
        stage='angle';start=x;angle=.32;speed=12;cue=''
      }else if(stage==='angle'){
        stage='power';speed=9
      }else if(stage==='power'){
        stage='fly'
        vx=speed*Math.cos(angle)
        vy=speed*Math.sin(angle)
      }else return
      age=0
    },
    tick(dt){
      age+=dt
      if(stage==='angle')angle=.78-.46*Math.cos(Math.PI*age)
      if(stage==='power')speed=12-3*Math.cos(Math.PI*age)
      if(stage!=='fly'||age<.176)return
      x+=vx*dt
      y+=dt*(vy-4.905*dt)
      vy-=9.81*dt
      if(x>=120){x=120;finish(x);return}
      for(const gate of gates){
        if(!gate.visible||Math.abs(x-gate.position.x)>.7||y>2.8)continue
        gate.visible=false
        burst(x,y)
        vx*=.36;vy=Math.min(0,vy)
        cue='Clipped a post!'
      }
      if(vy>=0||y>.64)return
      for(const pad of pads){
        if(!pad.visible||Math.abs(x-pad.position.x)>1.65)continue
        pad.visible=false
        burst(x,y)
        vx=Math.max(9,vx);vy=6
        cue='Spring boost!'
        return
      }
      if(y>.42)return
      y=.42;vx=vy=0
      burst(x,y)
      if(stroke===4){finish(x);return}
      stroke++;stage='ready';age=0
    },
    pose(time){
      const flying=stage==='fly'
      trail.visible=stage==='angle'||stage==='power'
      if(trail.visible)trail.children.forEach((dot,i)=>{
        const t=2*speed*Math.sin(angle)/9.81*(i+1)/trail.children.length
        dot.position.set(x+t*speed*Math.cos(angle),.42+t*(speed*Math.sin(angle)-4.905*t),0)
      })
      for(const pad of pads)pad.scale.y=1+.22*Math.sin(6*time)
      hero.visible=!flying||x-start<7
      hero.position.set((flying?start:x)-2.1,0,0)
      if(hero.visible)hero.userData.pose(time,flying?Math.min(1,age/.32):0,1,true)
      sled.position.set(x,y,0)
      sled.rotation.z=-x*2.35
      nut.position.set(x,y+.9,0)
      nut.rotation.z=.024*vy
      nut.userData.pose(time,flying,{vx,vy,y,bounces:0})
      view(camera,x+4,3.6,20)
    }
  }
}}

export default [glide,golf,rally]
