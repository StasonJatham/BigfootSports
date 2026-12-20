import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {scryptSync,randomBytes} from 'node:crypto'
import {createAuth} from './auth.mjs'
import {createStats} from './stats.mjs'

const db=new DatabaseSync(':memory:')
db.exec(`
 CREATE TABLE users(username TEXT PRIMARY KEY COLLATE NOCASE,salt BLOB,hash BLOB);
 CREATE TABLE sessions(token TEXT PRIMARY KEY,username TEXT,expires INTEGER);
 CREATE TABLE scores(game TEXT,username TEXT,score INTEGER);
 INSERT INTO scores VALUES('squirrel-launch','Legacy',2000);
`)
const salt=randomBytes(16),password='sample-password'
db.prepare('INSERT INTO users VALUES(?,?,?)').run('Legacy',salt,scryptSync(password,salt,32,{N:32768,maxmem:67108864}))
const auth=createAuth(db,'https://example.test')
const stats=createStats(db)
const req={headers:{},socket:{remoteAddress:'127.0.0.1'}}
let cookie
const res={setHeader(key,value){assert.equal(key,'Set-Cookie');cookie=value}}
const login=password=>auth.authenticate('/api/login',{username:'legacy',password},req,res)
const length=()=>db.prepare('SELECT length(hash) n FROM users').get().n
await assert.rejects(login('incorrect'),{status:401})
assert.equal(length(),32)
const register=username=>auth.authenticate('/api/register',{username,password},req,res)
const blockIssue=()=>db.exec("CREATE TRIGGER blocked BEFORE INSERT ON sessions BEGIN SELECT RAISE(ABORT,'issue failed'); END")
blockIssue()
await assert.rejects(login(password),/issue failed/)
assert.equal(length(),32)
assert.equal(cookie,undefined)
db.exec('DROP TRIGGER blocked')
const token=await login(password)
assert.equal(length(),33)
for(const flag of ['Secure','HttpOnly','SameSite=Lax'])assert(cookie.split('; ').includes(flag))
req.headers.cookie=cookie.split(';')[0]
assert.equal(auth.session(req),token)
const game='squirrel-launch'
assert.equal(stats.state(game,token).user.score,0)
assert.deepEqual(stats.state(game,token).leaderboard,[])
assert.equal(db.prepare('SELECT score FROM scores').get().score,2000)
blockIssue()
const previousCookie=cookie
await assert.rejects(register('NewUser'),/issue failed/)
assert.equal(db.prepare("SELECT username FROM users WHERE username='NewUser'").get(),undefined)
assert.equal(stats.state(game,token).user.username,'Legacy')
assert.equal(cookie,previousCookie)
db.exec('DROP TRIGGER blocked')
const rotated=await login(password)
assert.notEqual(rotated,token)
assert.equal(stats.state(game,token).user,null)
db.exec('UPDATE sessions SET expires=0')
assert.equal(stats.state(game,rotated).user,null)
const pending=[register('NewUser'),register('newuser')]
await assert.rejects(register('BusyUser'),{status:503})
const results=await Promise.allSettled(pending)
assert.equal(results.filter(r=>r.status==='fulfilled').length,1)
assert.equal(results.find(r=>r.status==='rejected').reason.status,409)
const attempt=i=>auth.authenticate('/api/login',{username:i%2?'NewUser':'NEWUSER',password:'incorrect'},
  {headers:{},socket:{remoteAddress:'192.0.2.'+i}},res)
for(let i=1;i<=10;i+=2)await Promise.all([assert.rejects(attempt(i),{status:401}),assert.rejects(attempt(i+1),{status:401})])
await assert.rejects(attempt(11),{status:429})
db.close()
