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
  let cookie=''
  async function post(path,data,status=200){
    const res=await fetch(origin+'/api/'+path,{method:'POST',
      headers:{origin,cookie,'content-type':'application/json'},body:JSON.stringify(data)})
    assert.equal(res.status,status,path)
    if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
    return res.json()
  }
  const credentials={username:'Player1',password:'test-password'}
  const score={username:'Player1',score:123.4}
  await post('score',score,401)
  await post('register',credentials)
  await post('register',{...credentials,username:'player1'},409)
  await post('score',score)
  await post('score',{...score,score:201},400)
  assert.deepEqual((await post('score',{...score,score:3})).leaderboard,[score])
  await post('score?game=unknown',score,400)
  const jump={...score,score:8.2}
  assert.deepEqual((await post('score?game=cliff-jump',jump)).leaderboard,[jump])
  assert.deepEqual((await post('score',score)).leaderboard,[score])
  const dash={...score,score:120}
  await post('score?game=bigfoot-dash',score,400)
  assert.deepEqual((await post('score?game=bigfoot-dash',dash)).leaderboard,[dash])
  for(const [id,max] of [['sky-rescue',300],['ridge-rally',120],['kite',86],['lantern',300],['pine-golf',300]]){
    const path='score?game='+id
    await post(path,{...score,score:max+1},400)
    const best={...score,score:max}
    assert.deepEqual((await post(path,best)).leaderboard,[best])
  }
  const old=cookie
  await post('logout',{})
  cookie=old
  await post('score',score,401)
  await post('register',{...credentials,username:'Player2'})
  await post('score',score,401)
  const second={username:'Player2',score:145}
  assert.deepEqual((await post('score',second)).leaderboard,[second,score])
  await post('logout',{})
  await post('login',{...credentials,password:'wrong-pass'},401)
  assert.deepEqual((await post('login',credentials)).user,score)
}finally{server.kill()}
