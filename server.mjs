import {createServer} from 'node:http'
import {createAuth} from './auth.mjs'
import {createStats} from './stats.mjs'
import {gameIds} from './verifier.mjs'
import {DatabaseSync} from 'node:sqlite'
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
`)
const origin=process.env.ORIGIN
if(origin && (new URL(origin).origin!==origin || !origin.startsWith('https://')))throw Error('Use an HTTPS origin without a trailing slash')
const auth=createAuth(db,origin)
const stats=createStats(db)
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
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
  try{
    const host=req.headers.host
    if(!origin && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))return fail(403,'Invalid host')
    const path=req.url.split('?')[0] || '/'
    const file=path==='/'?'/index.html':path
    if(req.method==='GET' && assets.has(file)){
      return await asset(file,req,res)
    }
    res.setHeader('Cache-Control','no-store')
    if(req.headers['sec-fetch-site']==='cross-site')return fail(403,'Invalid origin')
    const game=new URLSearchParams(req.url.split('?')[1]).get('game')??'squirrel-launch'
    if(!gameIds.has(game))return fail(400,'Unknown game')
    let token=auth.session(req)
    const state=()=>reply(200,stats.state(game,token))
    if(req.method==='GET' && path==='/api/state')return state()
    if(req.method!=='POST' || !['/api/register','/api/login','/api/logout','/api/score'].includes(path))
      return fail(404,'Not found')
    if(req.headers.origin!==(origin || 'http://'+host))
      return fail(403,'Invalid origin')
    if(req.headers['content-type']?.split(';')[0]!=='application/json')return fail(415,'Expected JSON')
    let body=Buffer.alloc(0)
    for await(const chunk of req){
      if(body.length+chunk.length>(path==='/api/score'?24576:2048))return fail(413,'Request too large')
      body=Buffer.concat([body,chunk])
    }
    let input
    try{input=JSON.parse(body.toString())}catch{return fail(400,'Invalid JSON')}
    if(!input || typeof input!=='object' || Array.isArray(input))return fail(400,'Expected an object')
    if(path==='/api/score'){
      const status=stats.submit(game,token,input)
      if(status)return fail(status,status===401?'Sign in again':'Invalid or expired round')
    }else if(path==='/api/logout'){
      auth.logout(req,res)
      token=''
    }else token=await auth.authenticate(path,input,req,res)
    return state()
  }catch(err){
    if(err.status)return fail(err.status,err.message)
    console.error(err.code || err.name)
    fail(500,'Server error')
  }
})
server.listen(Number(process.env.PORT ?? 3000),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port)
})
