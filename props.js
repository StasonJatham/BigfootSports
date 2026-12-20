import * as T from 'three'

export function piece(parent,geometry,color,x=0,y=0,z=0){
  const mesh=new T.Mesh(geometry,new T.MeshStandardMaterial({color,roughness:.5}))
  mesh.position.set(x,y,z)
  mesh.castShadow=true
  parent.add(mesh)
  return mesh
}
export function cylinder(parent,r,h,color,y=0){
  return piece(parent,new T.CylinderGeometry(r,r,h,32),color,0,y)
}
export function acorn(group){
  piece(group,new T.SphereGeometry(.22,16,12),0xff9128).scale.y=1.2
  cylinder(group,.24,.1,0x732f1c,.14)
  cylinder(group,.2,.05,0xad4f22,.21)
  cylinder(group,.042,.14,0x582919,.29).rotation.z=.34
  piece(group,new T.SphereGeometry(.045,8,6),0xe6faff,-.085,.024,.195)
}

