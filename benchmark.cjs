const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const server=spawn(process.execPath,['server.mjs'],{cwd:process.argv[2]||process.cwd(),env:{...process.env,PORT:'0',DB_PATH:':memory:'}})
;(async()=>{
 const url=String((await require('node:events').once(server.stdout,'data'))[0]).trim()
 const b=await chromium.launch({args:['--enable-unsafe-swiftshader']})
 try{
 const page=await b.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})
 page.on('pageerror',console.error)
 page.on('console',m=>{if(m.type()==='error')console.log(m.text())})
 await page.addInitScript(()=>{
 window.requestAnimationFrame=f=>window.runFrame=f
 window.stats=[0,0]
 for(const key of ['drawElements','drawArrays','drawArraysInstanced','drawElementsInstanced']){
 const gl=WebGL2RenderingContext.prototype,old=gl[key]
 gl[key]=function(...args){stats[0]++;if(args[0]===4)stats[1]+=args[key.includes('Elements')?1:2]*(key.includes('Instanced')?args.at(-1):1);old.apply(this,args)}
 }
 })
 await page.goto(url)
 await page.evaluate(()=>{localStorage.bigfootTime='0'})
 console.log('first',await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('js')).map(e=>[e.name,e.encodedBodySize])))
 await page.reload()
 console.log('reload js bytes',await page.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.endsWith('js')).reduce((n,e)=>n+e.encodedBodySize,0)))
 await page.waitForTimeout(300)
 for(const id of ['squirrel-launch','bigfoot-dash','cliff-jump','kite']){
 const report=await page.evaluate(async id=>{
 await document.querySelector('[data-game="'+id+'"]').onclick()
 const c=document.querySelector('canvas'),gl=c.getContext('webgl2'),pix=new Uint8Array(4)
 let now=performance.now()+1000
 const flush=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pix)
 for(let i=0;i<5;i++){runFrame(now+=50);flush()}
 const play=document.querySelector('#play')
 const tap=()=>play.click()
 const distance=()=>parseFloat(document.querySelector('#meter').textContent)
 if(id==='kite'){
   for(let j=0;j<24 && play.textContent!=='TOSS NOW!';j++)runFrame(now+=100)
   if(play.textContent!=='TOSS NOW!')throw Error('No bird pickup cue')
 }
 tap()
 if(id==='squirrel-launch'){
   now=performance.now()+15
   for(let j=0;j<7;j++)runFrame(now+=100)
   tap()
   for(let j=0;j<9;j++)runFrame(now+=100)
 }
 let flightStart
 if(id==='kite'){
   for(let j=0;j<10;j++)runFrame(now+=100)
   flightStart=distance()
   if(!(flightStart>0 && play.textContent.startsWith('LIFT')))throw Error('Kite Trek missed bird pickup')
 }
 flush()
 const ms=[],cpu=[]
 stats=[0,0]
 for(let i=0;i<24;i++){
 const start=performance.now()
 runFrame(now+=1000/60)
 cpu.push(performance.now()-start)
 flush()
 ms.push(performance.now()-start)
 }
 if(id==='kite' && !(distance()>flightStart && play.textContent.startsWith('LIFT')))throw Error('Kite Trek flight stopped')
 const median=x=>{
   x.sort((a,b)=>a-b)
   return ((x[11]+x[12])/2).toFixed(2)
 }
 return {flightStart,label:document.querySelector('#meter').textContent,size:[c.width,c.height],draw:stats[0]/24,tri:stats[1]/72,cpu:median(cpu),ms:median(ms),p90:ms[21].toFixed(2)}
 },id)
 console.log(id,JSON.stringify(report))
 }
 }finally{await b.close()}
})().finally(()=>server.kill())
