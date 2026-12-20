import * as T from 'three'

const ease=T.MathUtils.smoothstep
const tau=2*Math.PI
function hop(t,start,duration){
  const u=(t-start)/duration
  return Math.max(0,4*u*(1-u))
}

export function results(scene,hero,nut,camera){

  const [,body,,left,right,upperL,upperR,foreL,foreR]=hero.children
  const head=body.children[0], eyes=head.children[1]
  const axis=new T.Vector3(0,0,1), turn=new T.Quaternion()
  function raise(upper,fore,hand,angle){
    turn.setFromAxisAngle(axis,angle)
    upper.quaternion.premultiply(turn)
    for(const limb of [fore,hand]){
      limb.position.sub(upper.position).applyQuaternion(turn).add(upper.position)
      limb.quaternion.premultiply(turn)
    }
  }

  const piece=new T.Object3D()
  const confetti=new T.InstancedMesh(new T.PlaneGeometry(.085,.18),
    new T.MeshBasicMaterial({side:T.DoubleSide}),96)
  const colors=[0xff5078,0xffcb22,0x02dbc6,0x5953ee,0xff7946]
  for(let i=0;i<confetti.count;i++)confetti.setColorAt(i,new T.Color(colors[i%colors.length]))
  const star=new T.Shape()
  for(let j=0;j<10;j++){
    const a=tau*j/10, r=j%2 ? .084 : .17
    star[j?'lineTo':'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  const stars=new T.InstancedMesh(new T.ExtrudeGeometry(star,{depth:.04,bevelSegments:1,
    bevelSize:.01,bevelThickness:.01}),new T.MeshStandardMaterial({color:0xffbd18,emissive:0x9e5300}),4)
  for(const mesh of [confetti,stars]){
    mesh.visible=false
    mesh.frustumCulled=false
    scene.add(mesh)
  }

  function pose(won,t,time){
    const sway=Math.sin(t*7)
    const leap=won?hop(t,.19,.81)+.56*hop(t,1.2,.62):0
    const squat=won ? .12*(hop(t,0,.19)+hop(t,1,.2)+hop(t,1.82,.18)):.09*ease(t,.21,.65)
    hero.visible=nut.visible=true
    hero.position.set(-.83,leap*.78,0)
    hero.scale.set(1+squat*.4,1-squat,1+squat*.4)
    hero.rotation.set(0,won?-.14+.08*sway:-.08,won ? .09*leap*sway:0)
    hero.userData.pose(time,0,won?4:0,false)
    const push=won?ease(t,.09,.38)*(1-.66*ease(t,1.95,2.55)):0
    if(won){
      raise(upperL,foreL,left,push*(1.87+.28*sway))
      raise(upperR,foreR,right,-push*(2.02-.24*sway))
      head.rotation.z+=.13*sway
    }else{
      const droop=ease(t,.21,.73)*(1-.9*ease(t,1.55,2.55))
      head.rotation.x+=droop*(.22+.035*Math.sin(t*3))
      head.rotation.y+=.21*Math.sin(t*12)*hop(t,.6,1.5)
      eyes.scale.y*=1-.94*hop(t,.35,.76)
      raise(upperL,foreL,left,-.13*droop)
      raise(upperR,foreR,right,.11*droop)
    }

    const jump=won?2.16*hop(t,.23,1.12)+1.2*hop(t,1.5,.87):1.6*(1-Math.min(1,(t/.55)**2))+.28*hop(t,.55,.41)
    const spin=won?tau*ease(t,.28,1.3):1.28*ease(t,.08,.56)-1.28*ease(t,1.35,2.15)
    nut.userData.pose(time,jump>.25)
    nut.rotation.set(0,-.55,spin+.09*sway)
    nut.position.set(1.37,jump+.57,.35)
    const squash=won?hop(t,1.35,.15):hop(t,.55,.22)
    nut.scale.set(1.21+.18*squash,1.21-.31*squash,1.21)

    confetti.visible=won && t<2.8
    stars.visible=!won && t>.55 && t<2.8
    if(confetti.visible){
      for(let i=0;i<confetti.count;i++){
        const age=Math.max(0,t-.16-(i%13)*.045)
        const side=i%2?1:-1
        const rise=age*(6.5+(i*37%31)*.101-4.9*age)
        piece.position.set(side*(2.76-age*(.4+i%11*.29))+.18*Math.sin(i+age*7),rise,-1.2+i%8*.33)
        piece.rotation.set(age*9+i,age*4+i,age*6)
        piece.scale.setScalar(ease(rise,0,.25))
        piece.updateMatrix()
        confetti.setMatrixAt(i,piece.matrix)
      }
      confetti.instanceMatrix.needsUpdate=true
    }
    if(stars.visible){
      for(let i=0;i<stars.count;i++){
        const a=t*4+i*tau/4
        piece.position.set(1.38+.66*Math.cos(a),1.82+.14*Math.sin(a),.35+.56*Math.sin(a))
        piece.rotation.set(0,.39*Math.cos(a),a)
        piece.scale.setScalar(ease(t,.55,.74)*(1-ease(t,2,2.8)))
        piece.updateMatrix()
        stars.setMatrixAt(i,piece.matrix)
      }
      stars.instanceMatrix.needsUpdate=true
    }
    const distance=Math.max(8.7,6.65/camera.aspect)+.68*(1-ease(t,0,.76))
    camera.position.set(0,1.91+distance*.115,distance)
    camera.lookAt(0,1.91,0)
  }

  function reset(){
    confetti.visible=stars.visible=false
    for(const model of [hero,nut]){
      model.position.set(0,0,0)
      model.rotation.set(0,0,0)
      model.scale.setScalar(1)
    }
  }
  return {pose,reset}
}
