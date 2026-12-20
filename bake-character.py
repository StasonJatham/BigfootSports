import bpy,sys,json,os,math
from mathutils import Vector,Matrix
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
d=Path.cwd()
parts=json.loads((d/'model.json').read_text())
scene=bpy.context.scene
objects={}
convert=Matrix.Rotation(math.pi/2,4,'X')
def triples(a):return list(zip(*[iter(a)]*3))
for part in parts:
    name=part['name']
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(triples(part['p']),[],triples(part['f']))
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    objects[name]=obj
    obj.rotation_mode='QUATERNION'
    for i,mat in enumerate(part['poses']):
        obj.matrix_world=convert@Matrix([mat[n:n+4] for n in range(0,16,4)]).transposed()
        for prop in ['location','rotation_quaternion','scale']:obj.keyframe_insert(data_path=prop,frame=i+1)
scene.frame_end=61
print('Bounds/rig',len(objects),sum(len(o.data.vertices) for o in objects.values()),'verts')
for frame in [1,16,27,34,40,52,61]:
    scene.frame_set(frame)
    foot=objects['Feet']
    def xyz(v):return tuple(round(x,3) for x in v)
    print(frame,'feet min',round(min((foot.matrix_world@v.co).z for v in foot.data.vertices),4),'elbows',xyz(objects['ForeR'].location),xyz(objects['ForeL'].location),'bat sweet spot',xyz(objects['Bat'].matrix_world@Vector((1.1,0,0))),'scale',xyz(objects['UpperR'].scale))
from mathutils.bvhtree import BVHTree
import base64
scene.frame_set(1)
bake=bytearray()
for part in parts:
    obj=objects[part['name']]
    mesh=obj.data
    ns=[Vector(n).normalized() for n in triples(part['n'])]
    mesh.normals_split_custom_set_from_vertices(ns)
    mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))

    tree=BVHTree.FromPolygons(triples(part['p']),triples(part['f']),all_triangles=True)
    colors=mesh.color_attributes.new(name='Coat',type='FLOAT_COLOR',domain='POINT')
    rays=[]
    for j in range(24):
        r=math.sqrt((j+.5)/24)
        rays.append((r*math.cos(j*2.4),r*math.sin(j*2.4),math.sqrt(1-r*r)))
    for i,(v,n,rgb) in enumerate(zip(mesh.vertices,ns,triples(part['c']))):
        a=n.orthogonal().normalized()
        b=n.cross(a)
        start=v.co+n*.005
        darkness=0
        for x,y,z in rays:
            dist=tree.ray_cast(start,a*x+b*y+n*z,.23)[3]
            if dist!=None:darkness+=1-dist/.23
        shade=round(255*(1-min(.68,darkness/24*.82)))
        bake.append(shade)
        colors.data[i].color=(*[c*shade/255 for c in rgb],1)
    mat=bpy.data.materials.new(name=part['name'])
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    bs=nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.24 if part['name']=='Eyes' else .65
    vcol=nodes.new('ShaderNodeVertexColor')
    vcol.layer_name='Coat'
    mat.node_tree.links.new(vcol.outputs[0],bs.inputs['Base Color'])
    mesh.materials.append(mat)
    if any(part["cloth"]):
        knit=mat.copy()
        knit.name=name+" rib knit"
        mesh.materials.append(knit)
        mesh.polygons.foreach_set('material_index',[int(part['cloth'][face.vertices[0]]) for face in mesh.polygons])
        nt=knit.node_tree
        bs=nt.nodes.get("Principled BSDF")
        bs.inputs["Sheen Weight"].default_value=.28
        noise=nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value=235
        noise.inputs["Detail"].default_value=2
        bump=nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value=.38
        bump.inputs["Distance"].default_value=.009
        nt.links.new(noise.outputs["Fac"],bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"],bs.inputs["Normal"])

levels=[round((v-81)*15/174) for v in bake]
packed=bytes(a|(b<<4) for a,b in zip(levels[::2],levels[1::2]+[0]))
(d/'occlusion.js').write_text("export default '"+base64.b64encode(packed).decode()+"'\n")
print('Baked',len(bake),'samples')
def light(name,position,power,size,color):
    bpy.ops.object.light_add(type='AREA',location=position)
    o=bpy.context.object
    o.name=name
    o.data.energy=power
    o.data.shape='DISK'
    o.data.size=size
    o.data.color=color
    o.rotation_euler=(Vector((0,0,1.5))-o.location).to_track_quat('-Z','Y').to_euler()
light('Key',(3,-4,6),520,4,(1,.85,.66))
light('Fill',(-4,-2,3),260,4,(.56,.74,1))
light('Rim',(1,2,4.5),780,3,(1,.7,.39))
bpy.ops.object.camera_add(location=(2,-9,3.3))
cam=bpy.context.object
cam.rotation_euler=(Vector((-.14,0,1.6))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=83
scene.camera=cam
scene.world=bpy.data.worlds.new('Studio')
scene.world.color=(.32,.48,.74)
bpy.ops.mesh.primitive_plane_add(size=2000,location=(0,0,0))
scene.render.engine='CYCLES'
scene.cycles.samples=24
scene.cycles.use_denoising=True
scene.render.resolution_x=850
scene.render.resolution_y=920
scene.render.resolution_percentage=100
scene.render.filepath=str(d/'bigfoot-studio.png')
bpy.ops.wm.save_as_mainfile(filepath=str(d/'Bigfoot.blend'),compress=True)
bpy.ops.render.render(write_still=True)
