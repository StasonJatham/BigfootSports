import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {randomBytes, scrypt, timingSafeEqual, createHash} from 'node:crypto'
import {promisify} from 'node:util'
import {brotliCompress,gzip,constants} from 'node:zlib'
import {readFile,stat} from 'node:fs/promises'
import {join} from 'node:path'

process.umask(0o077)
const db=new DatabaseSync(process.env.DB_PATH || join(import.meta.dirname,'scores.sqlite'))
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    username TEXT PRIMARY KEY COLLATE NOCASE, salt BLOB NOT NULL, hash BLOB NOT NULL
  );
  CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY, username TEXT REFERENCES users, expires INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS scores (
    game TEXT, username TEXT COLLATE NOCASE REFERENCES users, score INTEGER NOT NULL,
    PRIMARY KEY(game,username)
  );
  CREATE INDEX IF NOT EXISTS ranking ON scores(game,score DESC,username);
`)
const limits=new Map([
  ['squirrel-launch',200],['sky-rescue',300],['ridge-rally',120],['bigfoot-dash',120],['lantern',300],['kite',86],['pine-golf',300],['cliff-jump',40],['high-jump',16],['cloud-climb',27.6],['cliff-dive',300],
  ['hurdle-dash',180],['sky-rings',180],['ski-slalom',180],
  ['snowball',300],['curling',300],['hoops',300]
])
const leaders=db.prepare('SELECT username,score/10.0 AS score FROM scores WHERE game=? ORDER BY score DESC,username LIMIT 20')
const current=db.prepare(`SELECT sessions.username,coalesce(score,0)/10.0 AS score FROM sessions
  LEFT JOIN scores ON scores.username=sessions.username AND game=? WHERE token=? AND expires>unixepoch()`)
const save=db.prepare(`INSERT INTO scores VALUES(?,?,?)
  ON CONFLICT(game,username) DO UPDATE SET score=excluded.score WHERE excluded.score>score`)
const digest=token=>createHash('sha256').update(token).digest('hex')
const derive=promisify(scrypt)
const ttl=30*86400
const origin=process.env.ORIGIN
const attempts=new Map()
setInterval(()=>attempts.clear(),60000).unref()
const assets=new Map([['/index.html','text/html; charset=utf-8'],['/game.js','text/javascript'],['/engine.js','text/javascript'],
  ['/title.woff2','font/woff2'],['/font-license.txt','text/plain'],['/three-license.txt','text/plain']])

for(const file of ['alpine','dash','precision','race','vertical'])assets.set('/sports/'+file+'.js','text/javascript')
const cache=new Map()
async function asset(file,req,res){
  const path=join(import.meta.dirname,file)
  const {mtimeNs,size}=await stat(path,{bigint:true})
  const etag='W/"'+mtimeNs+'-'+size+'"'
  res.setHeader('ETag',etag)
  res.setHeader('Vary','Accept-Encoding')
  res.setHeader('Cache-Control','no-cache')
  if(req.headers['if-none-match']===etag)return res.writeHead(304).end()
  let entry=cache.get(file)
  if(entry?.etag!==etag){
    entry={etag,raw:readFile(path)}
    cache.set(file,entry)
  }
  const accepted=(req.headers['accept-encoding']||'').split(',').map(s=>s.trim())
  const encoding=file.endsWith('.woff2')?null:['br','gzip'].find(e=>accepted.includes(e))
  if(encoding){
    entry[encoding]??=entry.raw.then(data=>encoding==='br'
      ?promisify(brotliCompress)(data,{params:{[constants.BROTLI_PARAM_QUALITY]:5}})
      :promisify(gzip)(data))
  }
  const bytes=await entry[encoding||'raw']
  if(encoding)res.setHeader('Content-Encoding',encoding)
  res.writeHead(200,{'Content-Type':assets.get(file),'Content-Length':bytes.length}).end(bytes)
}

const server=createServer(async(req,res)=>{
  const reply=(status,data)=>res.writeHead(status,{'Content-Type':'application/json'}).end(JSON.stringify(data))
  const fail=(status,error)=>reply(status,{error})
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('X-Frame-Options','DENY')
  try{
    const path=req.url.split('?')[0] || '/'
    const file=path==='/'?'/index.html':path
    if(req.method==='GET' && assets.has(file)){
      return await asset(file,req,res)
    }
    res.setHeader('Cache-Control','no-store')
    const game=new URLSearchParams(req.url.split('?')[1]).get('game')??'squirrel-launch'
    if(!limits.has(game))return fail(400,'Unknown game')
    let token=digest(req.headers.cookie?.match(/(?:^|; *)bfs=([a-f0-9]{64})(?:;|$)/)?.[1] || '')
    const state=()=>reply(200,{user:current.get(game,token) || null,leaderboard:leaders.all(game)})
    if(req.method==='GET' && path==='/api/state')return state()
    if(req.method!=='POST' || !['/api/register','/api/login','/api/logout','/api/score'].includes(path))
      return fail(404,'Not found')
    const host=req.headers.host
    if((!origin && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) || req.headers.origin!==(origin || 'http://'+host))
      return fail(403,'Invalid origin')
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415,'Expected JSON')
    let body=Buffer.alloc(0)
    for await(const chunk of req){
      if(body.length+chunk.length>2048)return fail(413,'Request too large')
      body=Buffer.concat([body,chunk])
    }
    let input
    try{input=JSON.parse(body.toString())}catch{return fail(400,'Invalid JSON')}
    if(!input || typeof input!=='object' || Array.isArray(input))return fail(400,'Expected an object')
    const {username,password,score}=input
    if(path==='/api/score'){
      const player=current.get(game,token)
      if(!player || player.username!==username)return fail(401,'Please log in again')
      if(!Number.isFinite(score) || score<0 || score>limits.get(game))return fail(400,'Invalid distance')
      save.run(game,username,Math.round(score*10))
      return state()
    }
    const cookie=(value,age)=>res.setHeader('Set-Cookie',
      'bfs='+value+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+age+(origin?.startsWith('https://')?'; Secure':''))
    const revoke=()=>db.prepare('DELETE FROM sessions WHERE token=? OR expires<=unixepoch()').run(token)
    if(path==='/api/logout'){
      revoke()
      cookie('',0)
      return state()
    }
    if(typeof username!=='string' || !/^[a-zA-Z0-9_]{3,20}$/.test(username))
      return fail(400,'Use 3–20 letters, digits or underscores')
    if(typeof password!=='string' || password.length<8 || password.length>128)
      return fail(400,'Use 8–128 characters for your password')
    const ip=req.socket.remoteAddress
    const count=(attempts.get(ip) || 0)+1
    attempts.set(ip,count)
    if(count>20)return fail(429,'Try again in a minute')
    const account=db.prepare('SELECT * FROM users WHERE username=?').get(username)
    const salt=account?.salt || randomBytes(16)
    const hash=await derive(password,salt,32,{N:32768,maxmem:64*1024*1024})
    if(path==='/api/register'){
      if(!db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?)').run(username,salt,hash).changes)
        return fail(409,'Username already taken')
    }else if(!account || !timingSafeEqual(hash,account.hash))return fail(401,'Invalid username or password')
    revoke()
    const value=randomBytes(32).toString('hex')
    token=digest(value)
    db.prepare('INSERT INTO sessions VALUES(?,?,unixepoch()+?)').run(token,account?.username || username,ttl)
    cookie(value,ttl)
    state()
  }catch(err){
    console.error(err.code || err.name)
    fail(500,'Server error')
  }
})
server.listen(Number(process.env.PORT ?? 3000),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port)
})
