const {chromium}=require('playwright')
const {spawn}=require('node:child_process')
const {once}=require('node:events')
const assert=require('node:assert/strict')
const server=spawn(process.execPath,['server.mjs'],{cwd:__dirname,env:{...process.env,PORT:'0',DB_PATH:':memory:',ORIGIN:''}})
async function test(){
  const url=String((await once(server.stdout,'data'))[0]).trim()
  const browser=await chromium.launch({args:['--enable-unsafe-swiftshader']})
  try{
    const page=await browser.newPage({viewport:{width:360,height:740},hasTouch:true,isMobile:true})
    const errors=[],requests=[]
    page.on('request',r=>{if(r.url().includes('/sports/'))requests.push(r.url().split('/').pop())})
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

    await page.addInitScript(()=>{window.requestAnimationFrame=f=>window.frameTest=f})
    await page.goto(process.env.OFFLINE||url)
    await page.waitForFunction(()=>window.frameTest!==undefined,null,{polling:100,timeout:5000})
    if(!process.env.OFFLINE){
      await page.evaluate(()=>{
        document.querySelector('#ranks').click()
        const form=document.querySelector('form')
        form.elements.username.value='CupTester'
        form.elements.password.value='sample-test-password'
        form.requestSubmit(form.querySelector('[value=register]'))
      })
      await page.waitForFunction(()=>!document.querySelector('#account').hidden,null,{polling:50,timeout:5000})
      await page.evaluate(()=>document.querySelector('#close').click())
    }
    if(!process.env.OFFLINE){
      const {verify}=await import('./verifier.mjs')
      let started
      page.on('response',res=>{
        if(res.url().includes('/api/state?'))started=performance.now()
      })
      await page.route('**/api/score?*',async route=>{
        const req=route.request()
        const game=new URL(req.url()).searchParams.get('game')
        const {duration}=verify(game,req.postDataJSON().moves)
        const wait=duration-(performance.now()-started)
        if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait))
        await route.continue()
      })
    }
    const ids=await page.locator('nav button').evaluateAll(bs=>bs.map(b=>b.dataset.game))
    assert.equal(new Set(ids).size,17)
    assert.deepEqual(requests,[])
    await page.evaluate(()=>document.querySelector('#games').click())
    assert.deepEqual(requests,[])
    await page.evaluate(()=>document.querySelector('#picker').close())
    for(const [index,id] of ids.entries()){
      const saved=!process.env.OFFLINE && page.waitForResponse(r=>r.url().includes('/api/score?game='+id),{timeout:45000})
      const result=await page.evaluate(async ({id,cup})=>{
        const click=s=>document.querySelector(s).click()
        const tap=()=>click('#play')
        const next=()=>document.querySelector('#play').onclick({detail:0})
        if(!cup || id==='squirrel-launch'){
          click('#games')
          await document.querySelector(cup?'#tour':'[data-game="'+id+'"]').onclick()
        }else await next()
        if(!document.title.includes(document.querySelector('[data-game="'+id+'"]').lastChild.textContent))throw Error('Wrong game '+id)
        let t=performance.now()+200
        const go=n=>{while(n--)frameTest(t+=100)}
        const times={'ridge-rally':[5,10,43,5,10,43,5,10,43,5,10],'sky-rescue':[4,25,24],lantern:[1,27,24],'pine-golf':[8,4,30,5,30,5],kite:[17,19,19,19,19,19,19],
          'squirrel-launch':[7],'high-jump':[7,25,30],'cloud-climb':[17,12],'cliff-dive':[18],
          'hurdle-dash':[8],'sky-rings':[10,8],'ski-slalom':[6],snowball:[4,20,19],
          curling:[7,22,22],hoops:[2,23,22],'cliff-jump':[22,...Array(12).fill(11)],'bigfoot-dash':[]}
        const ended=()=>document.querySelector('#meter strong')
        go(id==='cloud-climb'?7:id==='kite'?5:1)
        tap()
        if(id==='squirrel-launch')t=performance.now()
        for(const n of times[id]){go(n);if(!ended())tap()}
        for(let i=0;i<230&&!ended();i++){
          const play=document.querySelector('#play')
          if(play.textContent==='BOOST!' || (!play.hidden && play.textContent==='TAIL FLICK!'))tap()
          go(1)
        }
        go(7)
        const label=document.querySelector('#meter').textContent
        if(!ended())throw Error('Did not finish '+id)
        if(cup && id==='ridge-rally' && !document.querySelector('output').textContent.includes('5/5 won'))throw Error('Cup tally')
        if(!cup || id==='ridge-rally'){
          await next()
          go(1)
          if(ended()||document.querySelector('#play').hidden)throw Error('Replay failed '+id)
        }
        return label
      },{id,cup:!!process.env.OFFLINE && index<5})
      if(saved){
        const response=await saved
        const {user,error}=await response.json()
        assert.equal(response.status(),200,id+' '+error)
        assert.equal(user.rounds,1,id)
        assert.equal(user.wins,Number(result.includes('YOU WIN')),id)
        assert.equal(user.score,Number(result.match(/([0-9.]+) (m|pts)$/)[1]),id)
        assert.deepEqual(Object.keys(response.request().postDataJSON()).sort(),['moves','round'])
      }
      const chunk={'sky-rescue':'precision.js','cliff-jump':'vertical.js',kite:'alpine.js','bigfoot-dash':'dash.js','hurdle-dash':'race.js'}
      if(chunk[id])assert.equal(requests.at(-1),chunk[id])
      if(id==='squirrel-launch')assert.deepEqual(requests,[])
      if(['squirrel-launch','sky-rescue','ridge-rally','lantern','cliff-jump','kite','pine-golf','bigfoot-dash'].includes(id))assert.match(result,/YOU WIN/)
      console.log(id,result)
      assert.match(result,/\d+([.]\d+)? (m|pts)$/)
      assert(!result.includes('NaN'))
    }
    assert.deepEqual(requests.sort(),['alpine.js','dash.js','precision.js','race.js','vertical.js'])
    assert.deepEqual(errors,[])
    if(process.env.OFFLINE){
      for(const [id,detail] of [['sky-rescue','full'],['ridge-rally','fast']]){
        const title=await page.evaluate(async id=>{
          document.querySelector('#games').click()
          await document.querySelector('[data-game="'+id+'"]').onclick()
          return document.title
        },id)
        await page.evaluate(()=>{
          document.querySelector('#games').click()
          document.querySelector('#detail').click()
        })
        await page.waitForURL(u=>u.searchParams.get('detail')===detail && u.hash==='#'+id,{timeout:5000})
        await page.waitForFunction(title=>document.title===title,title,{polling:50,timeout:5000})
      }
      assert.deepEqual(errors,[])
    }else{
      await page.route('**/sports/dash.js',route=>route.abort(),{times:1})
      await page.goto(url+'/index.html#bigfoot-dash')
      await page.waitForFunction(()=>document.querySelector('#loadError').textContent.includes('retry'),null,{polling:50,timeout:5000})
      await page.evaluate(()=>document.querySelector('[data-game="bigfoot-dash"]').onclick())
      assert.match(await page.title(),/Bigfoot Dash/)
      assert.equal(await page.locator('#loadError').textContent(),'')
    }
  }finally{await browser.close()}
}
test().finally(()=>server.kill())
