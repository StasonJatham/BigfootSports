export const maxMoves=256
export const maxTicks=120*300
export const sports=[
  ['squirrel-launch','Squirrel Launch',100],
  ['sky-rescue','Sky Rescue',150,'precision','pts'],
  ['cliff-jump','High Jump',37.9,'vertical'],
  ['kite','Kite Trek',86,'alpine'],
  ['ridge-rally','Ridge Rally',55,'alpine'],
  ['lantern','Lantern Rush',150,'precision','pts'],
  ['pine-golf','Pine Golf',150,'alpine','pts'],
  ['bigfoot-dash','Bigfoot Dash',120,'dash'],
  ['high-jump','Trampoline',8,'vertical'],
  ['cloud-climb','Cloud Climb',27.6,'vertical'],
  ['cliff-dive','Cliff Dive',150,'vertical','pts'],
  ['hurdle-dash','Hurdle Dash',180,'race'],
  ['sky-rings','Sky Rings',180,'race'],
  ['ski-slalom','Ski Slalom',180,'race'],
  ['snowball','Snowball Strike',150,'precision','pts'],
  ['curling','Ice Curling',150,'precision','pts'],
  ['hoops','Acorn Hoops',150,'precision','pts']
].map(([id,name,target,chunk,unit='m'])=>({id,name,target,chunk,unit}))

export function outcome(sport,raw,won=raw>=sport.target){
  const digits=sport.unit==='pts'?0:1
  const score=Number((won?raw:Math.min(raw,sport.target-10**-digits)).toFixed(digits))
  return {score,won}
}
