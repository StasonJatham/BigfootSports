export const step=1/120
export const idleHeight=ticks=>4.8+.085*Math.sin(ticks*step*3)
const gravity=9.81, ground=.5, drag=.0035

export function launch(height){
  const offset=height-1.35
  if(!Number.isFinite(height) || height<ground || height>2.24)return null
  const angle=.66+offset*.55, speed=36-12*offset*offset
  return {x:0,y:height,vx:speed*Math.cos(angle),vy:speed*Math.sin(angle),
    bounces:0,grounded:false,pitch:0,angularSpeed:0,impact:0}
}

export function flick(p){
  if(p.flicked || p.bounces || p.grounded || Math.abs(p.vy)>3)return false
  p.flicked=true
  p.vx+=4
  p.vy+=1
  return true
}

function slide(p,dt){

  const braking=.46*gravity+drag*p.vx*p.vx
  const t=Math.min(dt,p.vx/braking)
  p.x+=t*(p.vx-.5*braking*t)
  p.vx=Math.max(0,p.vx-braking*dt)
}

export function advance(p){
  p.impact*=Math.exp(-16*step)
  if(p.grounded){
    slide(p,step)
  }else{

    const d=drag*Math.hypot(p.vx,p.vy)
    const vx=p.vx*(1-d*step/2), vy=p.vy-(gravity+d*p.vy)*step/2
    const k=drag*Math.hypot(vx,vy)
    const ax=-k*vx, ay=-gravity-k*vy
    const h=p.y-ground
    const contact=h+step*(p.vy+.5*ay*step)<=0

    const t=contact ? 2*h/(Math.sqrt(p.vy*p.vy-2*ay*h)-p.vy) : step
    p.x+=t*(p.vx+.5*ax*t)
    p.y+=t*(p.vy+.5*ay*t)
    p.vx+=t*ax
    p.vy+=t*ay
    if(contact){
      p.y=ground
      const speed=-p.vy
      p.impact=Math.min(1,speed/12)
      const rebound=speed*(.4+.12*p.impact)

      p.vx-=Math.min(.34*p.vx,.17*(speed+rebound))
      const remaining=step-t
      if(rebound<.95){
        p.vy=0
        p.grounded=true
        slide(p,remaining)
      }else{
        p.bounces++
        p.x+=remaining*p.vx
        p.y+=remaining*(rebound-.5*gravity*remaining)
        p.vy=rebound-gravity*remaining
      }
    }
  }

  const target=.58*Math.atan2(p.vy,p.vx)
  p.angularSpeed+=(324*(target-p.pitch)-36*p.angularSpeed)*step
  p.pitch+=p.angularSpeed*step
}
