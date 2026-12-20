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
const token=await login(password)
assert.equal(length(),33)
for(const flag of ['Secure','HttpOnly','SameSite=Lax'])assert(cookie.split('; ').includes(flag))
req.headers.cookie=cookie.split(';')[0]
assert.equal(auth.session(req),token)
const game='squirrel-launch'
assert.equal(stats.state(game,token).user.score,0)
assert.deepEqual(stats.state(game,token).leaderboard,[])
assert.equal(db.prepare('SELECT score FROM scores').get().score,2000)
const rotated=await login(password)
assert.notEqual(rotated,token)
assert.equal(stats.state(game,token).user,null)
db.exec('UPDATE sessions SET expires=0')
assert.equal(stats.state(game,rotated).user,null)
db.close()
