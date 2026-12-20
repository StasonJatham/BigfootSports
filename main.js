import {sports,outcome,maxMoves,maxTicks} from './sports.mjs'
import {results} from './results.js'
import {effects} from './effects.js'
import * as T from 'three'
import {bigfoot} from './bigfoot.js'
import {squirrel} from './squirrel.js'
import {alps} from './alps.js'
import {step,advance,launch,flick,idleHeight} from './physics.mjs'

const $=s=>document.querySelector(s)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(43,1,.1,140)
const mobile=matchMedia('(pointer:coarse)').matches
const compact=(new URLSearchParams(location.search).get('detail')??(mobile?'fast':'full'))==='fast'
const detail=$('#detail')
detail.textContent=compact?'Use full detail · reload':'Use performance mode · reload'
detail.onclick=()=>{
  const url=new URL(location.href)
  url.searchParams.set('detail',compact?'full':'fast')
  url.hash=sport.id
  location.href=url.href
}
const renderer=new T.WebGLRenderer({canvas:$('canvas'),antialias:!compact || devicePixelRatio<1.4,powerPreference:mobile?'default':'high-performance'})
renderer.shadowMap.enabled=!compact
renderer.shadowMap.type=T.PCFSoftShadowMap
const period={value:0},edgeColor={value:new T.Color()}
scene.fog=new T.Fog(0xffffff,15,75)
const sun=new T.DirectionalLight(0xffe6ce,2.15)
sun.castShadow=!compact
sun.shadow.mapSize.setScalar(mobile?512:1024)
Object.assign(sun.shadow.camera,{left:-7,right:7,bottom:-7,top:7,far:48})
sun.shadow.normalBias=.018
const hero=bigfoot(true,compact), nut=squirrel(compact), landscape=alps(scene,period,compact)
const fill=new T.HemisphereLight()
scene.add(hero,nut,sun,sun.target,fill)
const rim=new T.DirectionalLight(0xffbf80,2.1)
rim.position.set(5,3,-6)
scene.add(rim)
const fx=effects(scene,hero,nut,edgeColor)
const reactions=results(scene,hero,nut,camera)
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let won=false,endTime=0
const timeButton=$('#time')
const periods=[
  ['Day',0xc7ebff,0xfff9eb,0xeaf6ff,0xc3dfff,0xffedb5],
  ['Sunset',0xffdfcf,0xffe6ce,0xdde6ff,0xd1bbec,0xffbf80],
  ['Night',0x444885,0x93bdff,0x8097eb,0x7565be,0x79deff]
]
function setPeriod(index){
  period.value=index
  const [name,fog,key,sky,snow,back]=periods[index]
  timeButton.textContent=name
  timeButton.setAttribute('aria-label',name+' · Switch to '+periods[(index+1)%3][0])
  scene.fog.color.set(fog)
  sun.color.set(key)
  fill.color.set(sky)
  fill.groundColor.set(snow)
  fill.intensity=index===2?1.05:1.47
  rim.color.set(back)
  edgeColor.value.set(back)
}
const hour=new Date().getHours()
let start=hour<6||hour>=20?2:hour>=17?1:0
try{
  const saved=localStorage.bigfootTime
  if(['0','1','2'].includes(saved))start=Number(saved)
}catch{}
setPeriod(start)
timeButton.onclick=()=>{
  setPeriod((period.value+1)%3)
  try{localStorage.bigfootTime=period.value}catch{}
}
const canvas=renderer.domElement
let quality=1,widePhone=false
function resize(){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w || !h)return
  camera.aspect=w/h
  widePhone=h<=500 && w>h
  camera.updateProjectionMatrix()
  const pixels=compact||mobile?750000:3000000
  renderer.setDrawingBufferSize(w,h,quality*Math.min(devicePixelRatio,1.75,Math.sqrt(pixels/(w*h))))
}
new ResizeObserver(resize).observe(canvas)
resize()
const button=$('#play'),note=$('output'),meter=$('#meter')
const board=$('dialog'), ranks=$('#ranks'), form=$('form')
const goal=item=>item.target+' '+item.unit
const chunks=new Map()
function loadSports(name){
  if(chunks.has(name))return chunks.get(name)
  const pending=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src='sports/'+name+'.js'
    script.onload=()=>{
      const entries=script.sports
      script.remove()
      if(!entries || !sports.filter(item=>item.chunk===name).every(item=>entries.some(e=>e.id===item.id)))return reject()
      resolve(entries)
    }
    script.onerror=()=>{script.remove();reject()}
    document.head.append(script)
  }).catch(error=>{chunks.delete(name);throw error})
  chunks.set(name,pending)
  return pending
}
const cup=sports.slice(0,5)
let selection=0,loading=false,round=-1,wins=0,flickTime=-1
const picker=$('#picker'), games=$('#games'),group=new T.Group()
scene.add(group)
let sport=sports[0],event=null
const meters=x=>sport.unit==='m'?x.toFixed(1)+' m':Math.round(x)+' pts'
button.dataset.goal=goal(sport)
const bestKey=()=>sport===sports[0]?'bigfootBest':'best-'+sport.id
let guest=0,user=null,request=Promise.resolve(),ticket=null,ticks=0,moves=[],overflow=false
try{guest=Number(localStorage[bestKey()])||0}catch{}
function showBest(){
  $('#best').textContent=meters(user?.score??guest)
}
showBest()
function clearAccount(){
  user=ticket=null
  form.hidden=false
  $('#account').hidden=true
  for(const field of ['#account p','#record','#rounds','#wins'])$(field).textContent=''
  $('ol .me')?.classList.remove('me')
  showBest()
}
function api(path,data){
  const game=sport.id
  request=request.then(()=>send(game,path,data))
  return request
}
async function send(game,path,data){
  const post=data!==undefined
  try{
    const response=await fetch('/api/'+path+'?game='+game,post?{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
    }:{cache:'no-store'})
    if(response.status===401)clearAccount()
    const result=await response.json()
    if(!response.ok){
      throw Error(result.error)
    }
    if(!result.user)clearAccount()
    if(path==='login' || path==='register')form.reset()
    if(game!==sport.id)return
    $('#status').textContent=''
    if(result.user){
      user=result.user
      ticket=result.round
      showBest()
      form.hidden=true
      $('#account').hidden=false
      $('#account p').textContent=user.username
      $('#record').textContent=meters(user.score)
      $('#rounds').textContent=user.rounds
      $('#wins').textContent=user.wins
    }
    const list=$('ol')
    list.replaceChildren()
    for(const entry of result.leaderboard){
      const row=document.createElement('li'),score=document.createElement('span')
      if(user?.username===entry.username)row.className='me'
      score.textContent=meters(entry.score)
      row.append(entry.username,score)
      list.append(row)
    }
    if(!list.children.length)list.textContent='No scores yet.'
  }catch(error){
    $('#status').textContent=error instanceof TypeError || error instanceof SyntaxError?'Leaderboard unavailable. You can play as a guest.':error.message
    if(path==='score'){
      note.textContent='Round not saved. Check your account.'
      if(user && game===sport.id)return send(game,'state')
    }
  }
}
const online=location.protocol!=='file:'
if(online){
  $('#ranks small').textContent='LEADERBOARD'
  if(!sports.some(item=>item.id===location.hash.slice(1)))api('state')
}else ranks.disabled=true
ranks.onclick=()=>{
  board.showModal()
  api('state')
}
$('#close').onclick=()=>board.close()
board.onclose=()=>{form.reset();ranks.blur()}
form.onsubmit=async e=>{
  e.preventDefault()
  const data=Object.fromEntries(new FormData(form))
  await api(e.submitter?.value||'login',data)
}
$('#logout').onclick=()=>api('logout',{})
let mode='ready',age=0,time=0,swing=-1,p=null,dropY=4.8,release=4.8
function resetEvent(){
  ticks=0;moves=[];overflow=false
  reactions.reset()
  group.visible=true
  meter.className=''
  button.classList.remove('flick')
  flickTime=-1
  button.dataset.goal=goal(sport)
  mode='ready'; swing=-1; p=null
  timeButton.hidden=false
  ranks.disabled=!online
  meter.textContent=note.textContent=''
  button.hidden=false
  button.textContent='DROP SQUIRREL'
  group.traverse(o=>{
    o.geometry?.dispose()
    o.material?.dispose()
  })
  group.clear()
  hero.visible=nut.visible=true
  event=sport.create?.({group,hero,nut,camera,compact,finish,burst:(x,y)=>fx.burst(time,x,y,true)})
  if(event)eventHUD()
  previous=performance.now();lag=0
}
function eventHUD(){
  const hint=event.hint||''
  if(note.textContent!==hint)note.textContent=hint
  const action=event.button
  if(button.textContent!==action)button.textContent=action
  if(button.hidden!==!action)button.hidden=!action
  const label=mode==='ready'?'':meters(event.score)
  if(meter.textContent!==label)meter.textContent=label
}
sports.forEach((item,i)=>{
  const tile=document.createElement('button'),number=document.createElement('small')
  number.textContent=String(i+1).padStart(2,'0')+'  /  Goal '+goal(item)
  tile.append(number,item.name)
  tile.dataset.game=item.id
  tile.onclick=()=>selectSport(item)
  $('#picker nav').append(tile)
})
$('#tour').onclick=()=>selectSport(cup[0],0)
async function selectSport(item,index=-1){
  const token=++selection
  if(item.chunk && !item.create){
    loading=true
    games.textContent='Loading…'
    picker.setAttribute('aria-busy','true')
    try{
      const entries=await loadSports(item.chunk)
      if(token!==selection)return
      item.create=entries.find(e=>e.id===item.id).create
    }catch{
      if(token===selection){
        $('#loadError').textContent='Could not load '+item.name+'. Select it to retry.'
        if(!picker.open)picker.showModal()
      }
      return
    }finally{
      if(token===selection)stopLoading()
    }
  }
  $('#loadError').textContent=''
  picker.close()
  ticket=null
  sport=item
  round=index
  stopLoading()
  if(round===0)wins=0
  if(location.protocol!=='file:')history.replaceState(null,'','#'+sport.id)
  document.title='Bigfoot Sports · '+item.name
  $('#rankingTitle').textContent=item.name+' · Top 20'
  guest=0
  try{guest=Number(localStorage[bestKey()])||0}catch{}
  if(user)user.score=0
  showBest()
  const ready=online && api('state')
  resetEvent()
  if(round===0)note.textContent='Bigfoot Cup · Win all five events'
  return ready
}
function stopLoading(){
  loading=false
  games.textContent=round<0?sports.length+' Games':'Cup '+(round+1)+'/'+cup.length
  picker.removeAttribute('aria-busy')
}
picker.oncancel=()=>{selection++;stopLoading()}
games.onclick=()=>{
  for(const tile of $('#picker nav').children)tile.setAttribute('aria-pressed',tile.dataset.game===sport.id)
  picker.showModal()
}
$('#exit').onclick=()=>{selection++;stopLoading();picker.close()}
picker.onclose=()=>{games.blur();previous=performance.now()}
function record(move){
  if(!online)return
  if(moves.length>=maxMoves)overflow=true
  else moves.push(move)
}
function action(point=null,held=false){
  if(loading)return
  if(mode==='end'){
    if(round<0)return resetEvent()
    const next=(round+1)%cup.length
    return selectSport(cup[next],next)
  }
  if(online){
    if(held && event?.hold)record([ticks,1])
    else if(point && sport.id==='sky-rescue')record([ticks,point.x,point.y,camera.aspect])
    else record([ticks])
  }
  if(mode==='flight'){
    if(flick(p)){
      flickTime=time
      fx.burst(time,2.1+p.x,p.y,true)
    }
    return
  }
  delete button.dataset.goal
  if(event){
    mode='playing';timeButton.hidden=true;ranks.disabled=true
    if(held && event.hold)event.hold()
    else event.tap(point)
    if(mode!=='end')eventHUD()
    return
  }
  if(mode==='ready'){
    release=dropY=idleHeight(ticks); timeButton.hidden=true;ranks.disabled=true;mode='drop';age=0;previous=performance.now();lag=0
    button.textContent='SWING!'
    note.textContent=mobile?'Tap at shoulder height':'Swing at shoulder height'
  }else if(mode==='drop' && swing<0){
    swing=0
    button.classList.remove('flick')
    button.hidden=true
    note.textContent=''
  }
}
addEventListener('pointerdown',e=>{
  if(board.open || picker.open || !e.isPrimary || e.button!==0)return
  if(e.target===canvas)action({x:2*e.clientX/canvas.clientWidth-1,y:1-2*e.clientY/canvas.clientHeight},true)
  else if(e.target===button)action(null,true)
})
function releaseAction(){
  if(mode==='playing' && event?.release){
    record([ticks,2])
    event.release()
  }
}
addEventListener('pointerup',e=>{if(e.isPrimary && e.button===0)releaseAction()})
addEventListener('pointercancel',releaseAction)
addEventListener('blur',releaseAction)
addEventListener('keyup',e=>{if(e.code==='Space'||e.code==='Enter')releaseAction()})
button.onclick=e=>{if(e.detail===0)return action()}
onkeydown=e=>{
  if(board.open || picker.open || e.target===games || e.target===ranks || e.target===timeButton)return
  if(e.code==='Space'||e.code==='Enter'){
    e.preventDefault()
    if(!e.repeat)action(null,true)
  }
}
function finish(result){
  timeButton.hidden=false;ranks.disabled=!online;mode='end'
  const raw=result??p?.x??0
  const resultData=outcome(sport,raw,event?.won)
  const score=resultData.score
  won=resultData.won
  endTime=time
  group.visible=false
  const title=document.createElement('strong')
  title.textContent=won?'YOU WIN!':'SO CLOSE!'
  if(!won && score<sport.target*.7)title.textContent='TRY AGAIN!'
  meter.className=won?'win':'loss'
  meter.replaceChildren(title,meters(score))
  const improved=score>(user?.score??guest)
  const gap=meters(Math.max(0,sport.target-score))
  note.textContent=won?(improved?'New personal best!':sport.name+' complete!'):
    (improved?'New best · ':'')+gap+' short of goal'
  if(!user && improved){
    guest=score
    showBest()
    try{localStorage[bestKey()]=guest}catch{}
  }
  button.hidden=false
  button.classList.remove('flick')
  button.textContent='PLAY AGAIN'
  if(round>=0){
    if(won)wins++
    const last=round===cup.length-1
    button.textContent=last?'PLAY CUP AGAIN':'NEXT · '+cup[round+1].name
    note.textContent=(last?'Cup complete':sport.name)+' · '+wins+'/'+cup.length+' won'
  }
  if(user){
    if(overflow || ticks-moves[0]?.[0]>maxTicks){
      note.textContent=overflow?'Unranked · too many inputs':'Unranked · over five minutes'
    }else if(ticket){
      api('score',{round:ticket,moves})
      ticket=null
    }else{
      note.textContent='Round not saved. Waiting for account sync.'
      api('state')
    }
  }
}
function tick(){
  ticks++
  time+=step;age+=step
  if(event){
    if(mode!=='end')event.tick(step)
    return
  }
  const previousSwing=swing
  if(swing>=0)swing=Math.min(1,swing+step/(swing<.55 ? .29 : .4))
  if(mode==='drop'){
    dropY=release-4.905*age*age
    const contact=release-4.905*(age+.16)**2
    if(swing<0 && contact<2.24 && contact>.5){
      const perfect=Math.abs(contact-1.35)<.48
      button.classList.toggle('flick',perfect)
      const cue=perfect?'Swing now!':'Get ready…'
      if(note.textContent!==cue)note.textContent=cue
    }
    if(previousSwing<.55 && swing>=.55){
      p=launch(dropY)
      if(p){
        mode='flight';age=0
        note.textContent='Flick your tail at the peak'
        button.textContent='TAIL FLICK!'
        button.classList.add('flick')
        fx.burst(time,2.1,dropY,true)
      }
    }
    if(dropY<=.5){dropY=.5;finish()}
  }else if(mode==='flight'){
    const before=p.bounces
    advance(p)
    const hidden=!!p.flicked || p.bounces>0 || Math.abs(p.vy)>3
    if(button.hidden!==hidden)button.hidden=hidden
    if(p.flicked && time-flickTime<.8)note.textContent='Tailwind!'
    else if(p.vy< -3 || p.bounces || p.flicked)note.textContent=''
    if(p.bounces!==before)fx.burst(time,2.1+p.x,.1,false)
    if(!p.vx)finish()
  }
}
let previous=0,lag=0,samples=0,elapsed=0
document.addEventListener('visibilitychange',()=>{
  previous=performance.now()
  renderer.setAnimationLoop(document.hidden?null:frame)
})
function frame(now){
  if(loading || picker.open || board.open){previous=now;return}
  const idle=mode==='ready'||(mode==='end' && time-endTime>2.8)
  const dt=now-previous
  if(dt<0 || (idle && dt<(mobile?40:31)))return

  if((compact||mobile) && !idle && mode!=='end' && dt<100){
    elapsed+=dt
    if(++samples===30){
      const next=elapsed>850?Math.max(.65,quality-.15):elapsed<550?Math.min(1,quality+.05):quality
      if(next!==quality){quality=next;resize()}
      elapsed=samples=0
    }
  }
  lag+=Math.min(.1,dt/1000)*(mode==='flight' && age<.13 ? .42 : 1)
  previous=now
  while(lag>=step){tick();lag-=step}
  if(mode==='end'){
    reactions.pose(won,reducedMotion.matches?3:time-endTime,time)
    landscape(0,camera.aspect)
  }else if(event){
    event.pose(time)
    eventHUD()
    landscape(camera.position.x,camera.aspect)
  }else launchPose()
  const {x,y}=nut.position
  sun.target.position.set(x,y*.5,0)
  sun.position.set(x+6,19+y*.5,9)
  fx.update(time,camera)
  renderer.render(scene,camera)
}
function launchPose(){
  hero.visible=!p || p.x<12*camera.aspect+5
  if(hero.visible)hero.userData.pose(time,Math.max(0,swing),mode==='drop'?dropY:p?p.y:undefined)
  nut.userData.pose(time,mode==='flight',p,mode==='drop'?9.81*age:0)
  const x=2.1+(p?.x||0),y=p?p.y:mode==='ready'?idleHeight(ticks):dropY
  nut.position.set(x,y,0)
  nut.rotation.z=(p?.pitch||0)*T.MathUtils.smoothstep(y,.5,1.5)
  if(flickTime>=0 && !reducedMotion.matches && time-flickTime<.5)
    nut.rotation.z-=2*Math.PI*T.MathUtils.smoothstep(time-flickTime,0,.5)
  if(p && meter.textContent!==meters(p.x))meter.textContent=meters(p.x)
  const zoom=p?T.MathUtils.smoothstep(age,0,.75)*T.MathUtils.smoothstep(p.vx,0,12):0
  const portrait=camera.aspect<.86
  const z=Math.max(portrait?10.7:9.6,6.35/camera.aspect)+zoom*(portrait?4:3)
  const startX=widePhone?1.8:portrait ? .4 : .45
  const cx=p?x+(startX-2.1)*(1-zoom)+zoom*Math.min(1.9,camera.aspect*2.6):startX
  const base=portrait?2.45:2.25
  const cy=p?base+Math.log1p(Math.exp(3*(y-.55-base)))/3:base
  const drift=(1-zoom)*Math.min(1,camera.aspect)*(.16+.026*Math.sin(time*.6))
  camera.position.set(cx+z*drift,cy+z*(.072+.06*zoom),z*Math.sqrt(1-drift*drift))
  camera.lookAt(cx,cy,0)
  landscape(cx,camera.aspect)
}
const selected=sports.find(item=>item.id===location.hash.slice(1))
if(selected)document.querySelector('[data-game="'+selected.id+'"]').click()
renderer.setAnimationLoop(frame)
