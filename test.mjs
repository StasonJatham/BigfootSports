import assert from 'node:assert/strict'
import {advance,launch,flick} from './physics.mjs'

for(const h of [.49,2.25,NaN])assert.equal(launch(h),null)
const energy=p=>.5*(p.vx*p.vx+p.vy*p.vy)+9.81*p.y
function distance(h){
  const p=launch(h)
  for(let i=0;i<1800 && p.vx;i++){
    const {x,pitch}=p, before=energy(p)
    advance(p)
    assert(p.y>=.5 && p.x>=x && p.vx>=0)
    assert(energy(p)<=before+.00001)
    assert(Math.abs(p.pitch-pitch)<.08)
  }
  assert(p.bounces && p.grounded && p.y===.5 && !p.vx && !p.vy)
  assert(p.x>0 && p.x<200)
  return p.x
}
for(let cm=50;cm<=224;cm++)distance(cm/100)
assert(distance(1.35)>100 && distance(1.35)>distance(.7))

const boosted=launch(1.35)
assert(!flick(boosted))
while(boosted.vy>0)advance(boosted)
assert(flick(boosted))
assert(!flick(boosted))
while(boosted.vx)advance(boosted)
assert(boosted.x>distance(1.35) && boosted.x<200)
