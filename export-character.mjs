import {bigfoot} from './bigfoot.js'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const root=bigfoot(false)
const names=['Feet','Jersey','Head','Brows','Eyes','Ties','Bat','GripL','GripR','UpperL','UpperR','ForeL','ForeR']
const parts=[]
root.traverse(o=>{if(o.isMesh)parts.push(o)})
const data=parts.map(({geometry:g},i)=>({name:names[i],cloth:[...g.attributes.textile.array],p:[...g.attributes.position.array],n:[...g.attributes.normal.array],c:[...g.attributes.color.array],f:[...g.index.array],poses:[]}))
for(let i=0;i<=60;i++){
 root.userData.pose(i*.01,i/60,Math.max(1.35,4.8-i*.11))
 root.updateMatrixWorld()
 parts.forEach((o,j)=>data[j].poses.push(o.matrixWorld.toArray()))
}
assert.equal(parts.length,names.length)
for(const part of data){
  assert(part.poses.every(frame=>frame.every(Number.isFinite)))
  if(/Upper|Fore/.test(part.name)){
    for(const frame of part.poses)assert(Math.abs(Math.hypot(...frame.slice(4,7))-.745)<.001)
  }
}
const contact=data.find(o=>o.name==='Bat').poses[33]
assert(Math.abs(contact[12]+1.1*contact[0]-2.1)<.02)
assert(Math.abs(contact[14]+1.1*contact[2])<.02)
writeFileSync(process.argv[2]||'model.json',JSON.stringify(data))
