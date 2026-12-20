import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

const server=spawn(process.execPath,['server.mjs'],{
  cwd:import.meta.dirname,env:{...process.env,PORT:'0',DB_PATH:':memory:',ORIGIN:''}
})
try{
  const origin=String((await once(server.stdout,'data'))[0]).trim()
  for(const name of ['engine.js','game.js','index.html','sports/alpine.js','sports/dash.js','sports/precision.js','sports/race.js','sports/vertical.js']){
    const url=origin+'/'+name
    const raw=await fetch(url,{headers:{'accept-encoding':'identity'}})
    const source=await raw.text()
    assert.equal(raw.status,200)
    for(const encoding of ['br','gzip']){
      const packed=await fetch(url,{headers:{'accept-encoding':encoding}})
      assert.equal(packed.headers.get('content-encoding'),encoding)
      assert.equal(await packed.text(),source)
    }
    assert.equal((await fetch(url,{headers:{'if-none-match':raw.headers.get('etag')}})).status,304)
  }
  for(const path of ['/scores.sqlite','/server.mjs','/auth.mjs','/verifier.mjs']){
    assert.equal((await fetch(origin+path)).status,404)
  }
  for(const [headers,status] of [[{origin:'https://example.test'},403],[{origin,'content-type':'text/plain'},415]]){
    assert.equal((await fetch(origin+'/api/login',{method:'POST',headers,body:'{}'})).status,status)
  }
  const publicState=await fetch(origin+'/api/state')
  assert.equal(publicState.headers.get('cache-control'),'no-store')
  assert.equal(publicState.headers.get('x-frame-options'),'DENY')
  assert.equal(publicState.headers.get('x-content-type-options'),'nosniff')
  await publicState.text()
  assert.equal((await fetch(origin+'/api/state',{headers:{'sec-fetch-site':'cross-site'}})).status,403)
  let cookie=''
  async function api(path,data,status=200){
    const res=await fetch(origin+'/api/'+path,{
      method:data===undefined?'GET':'POST',
      headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)
    })
    if(status==='4xx')assert(res.status>=400 && res.status<500,path+' returned '+res.status)
    else assert.equal(res.status,status,path)
    const header=res.headers.get('set-cookie')
    if(header){
      assert.match(header,/;\s*HttpOnly/i)
      cookie=header.split(';')[0]
    }
    return res.json()
  }
  const credentials={username:'Player1',password:'test-password'}
  const submit='score?game=squirrel-launch'
  const state=()=>api('state?game=squirrel-launch')
  const moves=[[0],[84]]
  const empty=username=>({username,score:0,rounds:0,wins:0})
  assert.equal((await state()).user,null)
  await api(submit,{round:'invalid',moves},401)
  const registration=await api('register',credentials)
  assert(cookie && registration.round)
  assert.deepEqual(registration.user,empty('Player1'))
  await api('register',{...credentials,username:'player1'},'4xx')
  await api(submit,{username:'Player1',score:123.4},'4xx')
  await api('score?game=unknown',{moves},'4xx')
  for(const payload of [{score:100,moves},{username:'Player2',moves},{moves:[]},{moves:[[0],[-1]]},{moves:[[0],['84']]}]){
    await api(submit,{round:(await state()).round,...payload},'4xx')
  }
  await api('score?game=cliff-jump',{round:(await state()).round,moves},'4xx')
  const other=await api('state?game=cliff-jump')
  assert.deepEqual(other.user,empty('Player1'))
  assert.deepEqual(other.leaderboard,[])
  const attempt={round:(await state()).round,moves}
  await api(submit,attempt,409)
  await new Promise(resolve=>setTimeout(resolve,10000))
  const victory=await api(submit,attempt)
  const score=victory.user.score
  assert(score>=100 && score<=200)
  assert.deepEqual(victory.user,{username:'Player1',score,rounds:1,wins:1})
  assert.deepEqual(victory.leaderboard,[{username:'Player1',score}])
  assert(victory.round && victory.round!==attempt.round)
  await api(submit,attempt,'4xx')
  await new Promise(resolve=>setTimeout(resolve,1000))
  const loss=await api(submit,{round:(await state()).round,moves:[[0]]})
  assert.deepEqual(loss.user,{username:'Player1',score,rounds:2,wins:1})
  assert.deepEqual(loss.leaderboard,victory.leaderboard)
  const firstCookie=cookie
  cookie=''
  const second=await api('register',{...credentials,username:'Player2'})
  assert.deepEqual(second.user,empty('Player2'))
  await api(submit,{round:loss.round,moves},'4xx')
  assert.deepEqual((await state()).user,empty('Player2'))
  await api('logout',{})
  cookie=firstCookie
  assert.deepEqual((await state()).user,loss.user)
  await api('logout',{})
  cookie=firstCookie
  assert.equal((await state()).user,null)
  await api(submit,{round:loss.round,moves},401)
  await api('login',{...credentials,password:'wrong-pass'},401)
  assert.deepEqual((await api('login',credentials)).user,loss.user)
  assert.notEqual(cookie,firstCookie)
}finally{server.kill()}
