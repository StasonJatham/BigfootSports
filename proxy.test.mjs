import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'

for(const trusted of [false,true]){
  const env={...process.env,PORT:'0',DB_PATH:':memory:',ORIGIN:''}
  delete env.TRUSTED_PROXY_IP
  if(trusted)env.TRUSTED_PROXY_IP='127.0.0.1'
  const server=spawn(process.execPath,['server.mjs'],{cwd:import.meta.dirname,env})
  try{
    const origin=String((await once(server.stdout,'data'))[0]).trim()
    const register=async(forwarded,status)=>{
      const headers={origin,'content-type':'application/json'}
      if(forwarded)headers['x-forwarded-for']=forwarded
      const result=await fetch(origin+'/api/register',{method:'POST',headers,
        body:JSON.stringify({username:'TestPlayer',password:'test-password'})})
      await result.text()
      assert.equal(result.status,status,forwarded)
    }
    for(let i=1;i<=20;i++){
      const address=i%2?'2001:0db8::1':'2001:db8::1'
      await register('192.0.2.'+i+', '+address,i===1?200:409)
    }
    await register('192.0.2.21, 2001:db8::1',429)
    await register('192.0.2.22',trusted?409:429)
    if(trusted){
      for(let i=0;i<20;i++)await register('192.0.2.'+i+', invalid',409)
      await register(undefined,429)
      await register('192.0.2.23',409)
    }
  }finally{server.kill()}
}
