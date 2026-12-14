"""Bake the canonical four-seat bay in Blender 5. Run after export.mjs."""
import math
from pathlib import Path
import sys
import bpy
from mathutils import Vector
import numpy as np

params = sys.argv[sys.argv.index('--')+1:]
root = Path(params[0])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = int(params[1]) if len(params)>1 else 48
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 4
scene.cycles.use_adaptive_sampling = False
scene.cycles.sample_clamp_indirect = 5
scene.cycles.use_denoising = True
try:
    pref=bpy.context.preferences.addons['cycles'].preferences
    pref.compute_device_type='OPTIX'
    pref.get_devices()
    for d in pref.devices:
        d.use = d.type=='OPTIX'
    if any(d.use for d in pref.devices):
        scene.cycles.device='GPU'
except (TypeError, RuntimeError):
    pass
print('Cycles', scene.cycles.device, scene.cycles.samples, flush=True)
scene.world=bpy.data.worlds.new('Street')
scene.world.color=(.001,.002,.004)
data=np.fromfile(root/'kit.bin',dtype='<f4').reshape((-1,3,8))
use=(data[:,:,3]>0).all(axis=1)
size=3072
im=bpy.data.images.new('Radiance',width=size,height=size,float_buffer=True)
im.colorspace_settings.name='Non-Color'
for receive in [False,True]:
    rows=data[use==receive].reshape((-1,8))
    mesh=bpy.data.meshes.new('Venue')
    mesh.vertices.add(len(rows))
    mesh.vertices.foreach_set('co',np.ascontiguousarray(rows[:,:3]).ravel())
    mesh.loops.add(len(rows))
    mesh.loops.foreach_set('vertex_index',np.arange(len(rows),dtype=np.int32))
    mesh.polygons.add(len(rows)//3)
    mesh.polygons.foreach_set('loop_start',np.arange(0,len(rows),3,dtype=np.int32))
    mesh.update()
    surface=mesh.color_attributes.new('dye','FLOAT_COLOR','POINT')
    surface.data.foreach_set('color',np.c_[rows[:,5:],np.ones(len(rows),dtype='f')].ravel())
    o=bpy.data.objects.new('Room',mesh)
    scene.collection.objects.link(o)
    mat=bpy.data.materials.new('Lambert')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    nodes.clear()
    bs=nodes.new('ShaderNodeBsdfDiffuse')
    vertex=nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='dye'
    out=nodes.new('ShaderNodeOutputMaterial')
    mat.node_tree.links.new(vertex.outputs[0],bs.inputs['Color'])
    mat.node_tree.links.new(bs.outputs[0],out.inputs['Surface'])
    mesh.materials.append(mat)
    if receive:
        uv=mesh.uv_layers.new(name='Atlas')
        uv.data.foreach_set('uv',np.ascontiguousarray(rows[:,3:5]).ravel())
        image=nodes.new('ShaderNodeTexImage')
        image.image=im
        nodes.active=image
        bpy.context.view_layer.objects.active=o
        o.select_set(True)

def area(p,target,w,h,energy,color):
    def basis(a):
        return Vector((a[0],-a[2],a[1]))
    lamp=bpy.data.lights.new('Emitter','AREA')
    lamp.shape='RECTANGLE'
    lamp.size=w
    lamp.size_y=h
    lamp.energy=energy
    lamp.color=color
    l=bpy.data.objects.new('Panel',lamp)
    l.location=basis(p)
    l.rotation_euler=(basis(target)-l.location).to_track_quat('-Z','Y').to_euler()
    scene.collection.objects.link(l)

for s,power,c in [(-1,9.0,(.48,.903,1.)),(1,8.9,(1.,.564,.272))]:
    for z in [-5.018,-2.776,-.705,1.79]:
        x=s*1.358
        area((x,2.786,z),(x-.002,0,z),.175,1.34,power*(.52 if z< -3 else 1),c)
    area((s*2.552,2.77,.38),(s*2.90,1.76,.38),.73,.061,.51,(1.,.72,.45))
    area((s*2.69,2.71,1.908),(s*2.91,1.909,1.908),.78,.054,.51,(1.,.69,.412))
    area((s*1.82,2.36,-4.46),(s*1.79,.111,-4.46),.25,.25,.14,(1.,.155,.054))
    for z in [0,-1.38]:
        theta=1.02 if not z else 1.13
        def pos(h,t):
            return (s*(2.06-math.sin(theta)*t),h,z+math.cos(theta)*t)
        area(pos(1.84,.49),pos(1.661,1.5),.85,.151,.79,(1.,.738,.535))
        area(pos(1.307,.394),pos(1.12,1.45),.664,.447,.54,(.396,.63,1))
        area(pos(.52,.452),pos(.43,.91),.064,.075,.025,(1.,.139,.039))
    area((s*1.24,2.31,-2.928),(s*1.19,.21,-2.89),.25,.25,.46,(1.,.16,.04))
    area((s*1.011,2.51,.37),(s*1.06,2.4,-.18),.454,.246,.69,(1.,.876,.684))
for y in [.917,1.391,1.871]:
    area((-1.42,y,-2.607),(-1.672,y-.224,-2.769),.816,.093,.61,(.628,.86,1))
area((0,2,4.26),(0,1.39,2),4.34,2.5,24,(.246,.55,1))
area((0,2.412,-6.211),(0,1.11,-5.05),3.36,.44,6,(1.,.062,.025))
area((.71,1.41,-5.244),(.58,.66,-5.239),.178,.178,1.89,(1.,.536,.206))
area((-1.39,1.22,-5.172),(-1.39,.9,-4.424),.398,.249,.391,(.284,1.,.955))
scene.render.bake.margin=3
scene.render.bake.margin_type='EXTEND'
scene.render.bake.target='IMAGE_TEXTURES'
scene.render.bake.use_clear=True
print('baking',int(use.sum()),len(data),flush=True)
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},uv_layer='Atlas')
a=np.empty((size,size,4),dtype='f')
im.pixels.foreach_get(a.ravel())
a=np.clip(np.nan_to_num(a[::-1,:,:3]),0,4)
print('radiance',np.percentile(a[::4,::4,:],[0,40,60,80,95,99,100]))
np.rint(np.log2(1.+a*12)*255./np.log2(49.)).astype('uint8').tofile(root/'light.rgb')
