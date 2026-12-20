import {isIP,SocketAddress} from 'node:net'
import {randomBytes,scrypt,timingSafeEqual,createHash} from 'node:crypto'
import {promisify} from 'node:util'

const derive=promisify(scrypt)
const digest=value=>createHash('sha256').update(value).digest('hex')
const ttl=30*86400
const version=1
const encode=hash=>Buffer.concat([Buffer.from([version]),hash])
const hashPassword=(password,salt,legacy=false)=>derive(password,salt,32,{
  N:legacy?32768:131072,r:8,p:1,maxmem:160*1024*1024
})
function fail(status,message){
  throw Object.assign(new Error(message),{status})
}
function clientIP(req){
  const peer=req.socket.remoteAddress
  if(!peer || peer!==process.env.TRUSTED_PROXY_IP)return peer
  const address=req.headers['x-forwarded-for']?.split(',').at(-1).trim()
  if(!address || address.includes('%'))return peer
  switch(isIP(address)){
    case 4:return address
    case 6:return new SocketAddress({address,family:'ipv6'}).address
    default:return peer
  }
}
function session(req){
  const value=req.headers.cookie?.match(/(?:^|; *)bfs=([a-f0-9]{64})(?:;|$)/)?.[1]
  return value?digest(value):''
}
export function createAuth(db,origin){
  const attempts=new Map()
  setInterval(()=>attempts.clear(),60000).unref()
  function limit(key,max){
    const count=(attempts.get(key) || 0)+1
    if(count>max)fail(429,'Try again in a minute')
    attempts.set(key,count)
  }
  let active=0
  const secure=origin?.startsWith('https://')?'; Secure':''
  const cookie=(res,value,age)=>res.setHeader('Set-Cookie',
    'bfs='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+secure)
  const revoke=db.prepare('DELETE FROM sessions WHERE token=? OR expires<=unixepoch()')
  const issue=db.prepare('INSERT INTO sessions(token,username,expires) VALUES(?,?,unixepoch()+?)')
  const find=db.prepare('SELECT username,salt,hash FROM users WHERE username=?')
  const register=db.prepare('INSERT OR IGNORE INTO users(username,salt,hash) VALUES(?,?,?)')
  const upgrade=db.prepare('UPDATE users SET hash=? WHERE username=? AND hash=?')
  function logout(req,res){
    revoke.run(session(req))
    cookie(res,'',0)
  }
  async function authenticate(path,input,req,res){
    if(path!=='/api/login' && path!=='/api/register')fail(404,'Not found')
    const {username,password}=input??{}
    if(typeof username!=='string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      fail(400,'Use 3–20 letters, digits or underscores')
    if(typeof password!=='string' || password.length<8 || password.length>128)
      fail(400,'Use 8–128 characters for your password')
    limit(clientIP(req),20)
    if(active>=2)fail(503,'Sign-in busy. Try again shortly.')
    if(path==='/api/login')limit('user:'+username.toLowerCase(),10)
    const account=find.get(username)
    if(path==='/api/register' && account)fail(409,'Username already taken')
    const salt=account?.salt??randomBytes(16)
    const legacy=account?.hash.length===32
    let hash
    active++
    try{
      hash=await hashPassword(password,salt,legacy)
      if(path==='/api/login'){
        const stored=legacy?account.hash:account?.hash.subarray(1)
        if(!stored || stored.length!==32 || (!legacy && account.hash[0]!==version) || !timingSafeEqual(hash,stored))
          fail(401,'Invalid username or password')
        if(legacy)hash=await hashPassword(password,salt)
      }
    }finally{active--}
    const value=randomBytes(32).toString('hex')
    const token=digest(value)
    db.exec('BEGIN IMMEDIATE')
    try{
      if(path==='/api/register'){
        if(!register.run(username,salt,encode(hash)).changes)fail(409,'Username already taken')
      }else if(legacy)upgrade.run(encode(hash),username,account.hash)
      revoke.run(session(req))
      issue.run(token,account?.username??username,ttl)
      db.exec('COMMIT')
    }catch(error){
      if(db.isTransaction)db.exec('ROLLBACK')
      throw error
    }
    cookie(res,value,ttl)
    return token
  }
  return {authenticate,logout,session}
}
