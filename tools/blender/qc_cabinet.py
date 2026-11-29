"""一次性验收渲染：cabinet.glb 三视角。"""
import bpy, math, os, json
from mathutils import Vector

ROOT = r'D:\ECNU\BOKE\Porcelain_Workshop_Code'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'public', 'models', 'cabinet.glb'))
obs = [o for o in bpy.context.scene.objects if o.type == 'MESH']

scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 24
scene.cycles.device = 'CPU'
scene.render.resolution_x = 1500
scene.render.resolution_y = 560
scene.render.film_transparent = False
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('w')
scene.world.use_nodes = True
bg = scene.world.node_tree.nodes['Background']
bg.inputs[0].default_value = (0.9, 0.9, 0.88, 1)
bg.inputs[1].default_value = 0.35

cam_data = bpy.data.cameras.new('cam')
cam = bpy.data.objects.new('cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam
cam_data.type = 'ORTHO'
cam_data.ortho_scale = 7.0

key = bpy.data.lights.new('key', 'AREA'); key.energy = 60; key.size = 1.6
ko = bpy.data.objects.new('key', key); scene.collection.objects.link(ko)
ko.location = (2.2, -2.6, 2.6); ko.rotation_euler = (math.radians(52), 0, math.radians(40))
fill = bpy.data.lights.new('fill', 'AREA'); fill.energy = 20; fill.size = 2.6
fo = bpy.data.objects.new('fill', fill); scene.collection.objects.link(fo)
fo.location = (-2.6, -2.0, 1.8); fo.rotation_euler = (math.radians(66), 0, math.radians(-46))

views = [('front', (0.0, -4.2, 1.6)), ('three-quarter', (2.6, -3.2, 2.0))]
files = []
for name, pos in views:
    cam.location = pos
    d = Vector((0, 0, 0.95)) - Vector(pos)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    out = os.path.join(ROOT, 'qa', f'cabinet-{name}.png')
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    files.append(out)
print('CABINET_QC ' + json.dumps(dict(meshes=len(obs), files=files)))
