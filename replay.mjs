import {Group,PerspectiveCamera} from 'three'
import {sports,outcome,maxMoves,maxTicks} from './sports.mjs'
import {advance,launch,flick,step,idleHeight} from './physics.mjs'
import alpine from './alpine.js'
import dash from './dash.js'
import precision from './precision.js'
import race from './race.js'
import vertical from './vertical.js'

const events=new Map([...alpine,...dash,...precision,...race,...vertical].map(e=>[e.id,e]))
export const gameIds=new Set(sports.map(s=>s.id))


function batting(finish){
  let start,contact,p
  return {
    tap(tick){
      if(start===undefined)start=tick
      else if(p)flick(p)
      else contact??=tick+Math.ceil(.55*.29/step)
    },
    tick(dt,tick){
      if(start===undefined)return
      if(p){
        advance(p)
        if(!p.vx)finish(p.x)
      }else{
        const y=idleHeight(start)-4.905*((tick-start)*dt)**2
        if(tick===contact)p=launch(y)
        if(y<=.5)finish(0)
      }
    }
  }
}

export function verify(id,moves){
  if(!gameIds.has(id) || !Array.isArray(moves) || !moves.length || moves.length>maxMoves)return null
  const start=moves[0]?.[0]
  if(!Number.isInteger(start)||start<0||start>120*3600)return null
  let prev=start
  for(const m of moves){
    if(!Array.isArray(m)||!Number.isInteger(m[0])||m[0]<prev||m[0]-start>=maxTicks)return null
    prev=m[0]
    if(m.length===1)continue
    if(id==='cliff-jump' && m.length===2 && (m[1]===1 || m[1]===2))continue
    if(id==='sky-rescue' && m.length===4 && m.every(Number.isFinite) &&
      Math.abs(m[1])<=1 && Math.abs(m[2])<=1 && m[3]>=.1 && m[3]<=10)continue
    return null
  }
  const sport=sports.find(s=>s.id===id)
  const camera=new PerspectiveCamera(43,1,.1,140)
  const actor=new Group()
  actor.userData.pose=()=>{}
  let raw
  const finish=n=>{raw=n}
  const game=events.get(id)?.create({group:new Group(),hero:actor,nut:actor,camera,compact:true,headless:true,finish,burst(){}})??batting(finish)
  let i=0
  if(start && (id==='cloud-climb' || id==='kite'))game.tick(start*step)
  for(let t=start;t<Math.min(start+maxTicks,prev+3600);t++){
    while(moves[i]?.[0]===t){
      const m=moves[i++]
      if(m.length===4){
        camera.aspect=m[3]
        camera.updateProjectionMatrix()
        game.pose(t*step)
        game.tap({x:m[1],y:m[2]})
      }else if(m[1]===1)game.hold()
      else if(m[1]===2)game.release()
      else if(id==='squirrel-launch')game.tap(t)
      else game.tap()
    }
    game.tick(step,t+1)
    if(raw!==undefined){
      if(i!==moves.length || !Number.isFinite(raw) || raw<0)return null
      return {...outcome(sport,raw,game.won),duration:(t-start+1)*step*1000}
    }
  }
  return null
}
