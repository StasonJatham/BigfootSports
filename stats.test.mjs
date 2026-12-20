import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {createStats} from './stats.mjs'
import {verify,gameIds} from './verifier.mjs'
import {maxMoves,maxTicks} from './sports.mjs'

const db=new DatabaseSync(':memory:')
db.exec(`
  CREATE TABLE users(username TEXT PRIMARY KEY COLLATE NOCASE);
  CREATE TABLE sessions(token TEXT PRIMARY KEY,username TEXT,expires INTEGER);
  INSERT INTO users VALUES('Player');
  INSERT INTO sessions VALUES('one','Player',unixepoch()+3600),('two','Player',unixepoch()+3600);
`)
let now=0
const stats=createStats(db,()=>now)
const id='squirrel-launch'
const state=()=>stats.state(id,'one')
const moves=[[0],[84]]
const input={round:state().round,moves}
const duration=verify(id,moves).duration
assert.equal(stats.submit(id,'one',input),409)
assert.equal(state().user.rounds,0)
now=duration
assert.equal(stats.submit(id,'two',input),409)
assert.equal(stats.submit(id,'one',input),0)
assert.equal(stats.submit(id,'one',input),409)
assert.equal(state().user.rounds,1)
const fresh=state().round
now+=3599999
assert.equal(state().round,fresh)
now++
assert.equal(stats.submit(id,'one',{round:fresh,moves}),409)
assert.notEqual(state().round,fresh)
assert.equal(state().user.rounds,1)
for(const game of gameIds){
  for(const trace of [[],[[NaN]],[[1.5]],[[42],[2]],[[0],[0,2,2,1]],[[0],[maxTicks]],Array(maxMoves+1).fill([0])]){
    assert.equal(verify(game,trace),null,game)
  }
}
assert.equal(verify(id,Array(maxMoves).fill([0])).score,0)
assert.equal(verify(id,[[maxTicks+1]]).score,0)
assert.equal(verify('kite',[[37680],[37884]]).score>=0,true)
assert.equal(verify('sky-rescue',[[0],[48,.08333333,.11081,360/740],[348],[636]]).won,true)
assert.equal(verify('cliff-jump',[[0,1],[96,2]]).won,false)
for(let i=0;i<58;i++){
  const token=i%2?'one':'two'
  assert.equal(stats.submit(id,token,{round:stats.state(id,token).round,moves:[]}),400)
}
assert.equal(stats.submit(id,'two',{round:stats.state(id,'two').round,moves}),429)
db.close()
