import {randomBytes} from 'node:crypto'
import {verify} from './verifier.mjs'

export function createStats(db,now=()=>performance.now()){
  db.exec(`
    CREATE TABLE IF NOT EXISTS game_stats (
      game TEXT NOT NULL, username TEXT COLLATE NOCASE REFERENCES users NOT NULL,
      best INTEGER NOT NULL, rounds INTEGER NOT NULL, wins INTEGER NOT NULL,
      PRIMARY KEY(game,username)
    );
    CREATE INDEX IF NOT EXISTS verified_ranking ON game_stats(game,best DESC,username);
  `)
  const leaders=db.prepare('SELECT username,best/10.0 AS score FROM game_stats WHERE game=? AND best>0 ORDER BY best DESC,username LIMIT 20')
  const current=db.prepare(`SELECT sessions.username,coalesce(best,0)/10.0 AS score,
    coalesce(rounds,0) AS rounds,coalesce(wins,0) AS wins FROM sessions
    LEFT JOIN game_stats ON game_stats.username=sessions.username AND game=? WHERE token=? AND expires>unixepoch()`)
  const save=db.prepare(`INSERT INTO game_stats VALUES(?,?,?,1,?)
    ON CONFLICT(game,username) DO UPDATE SET best=max(best,excluded.best),rounds=rounds+1,wins=wins+excluded.wins`)
  const tickets=new Map()
  const submissions=new Map()
  setInterval(()=>{
    submissions.clear()
    for(const [key,value] of tickets)if(value.until<=now())tickets.delete(key)
  },60000).unref()
  function state(game,token){
    const user=current.get(game,token)??null
    let round=null
    if(user){
      const key=token+game
      let ticket=tickets.get(key)
      const issued=now()
      if(!ticket || ticket.until<=issued){
        ticket={round:randomBytes(24).toString('hex'),issued,until:issued+3600000}
        tickets.set(key,ticket)
      }
      round=ticket.round
    }
    return {user,round,leaderboard:leaders.all(game)}
  }
  function submit(game,token,input){
    const user=current.get(game,token)
    if(!user)return 401
    const key=token+game
    const ticket=tickets.get(key)
    if(!ticket || ticket.until<=now() || input.round!==ticket.round)return 409
    if(Object.keys(input).length!==2 || !Array.isArray(input.moves))return 400
    const count=submissions.get(user.username)??0
    if(count>=60)return 429
    submissions.set(user.username,count+1)
    const result=verify(game,input.moves)
    if(!result)return 400
    if(result.duration>now()-ticket.issued+250)return 409
    save.run(game,user.username,Math.round(result.score*10),Number(result.won))
    tickets.delete(key)
    return 0
  }
  return {state,submit}
}
