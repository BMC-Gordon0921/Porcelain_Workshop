"""把 artifacts.blend 里的 12 件真品渲染成图鉴用的透明底 PNG（卡片 320、详情 900）。"""
import bpy, math, os, json
from mathutils import Vector

ROOT = r'D:\ECNU\BOKE\Porcelain_Workshop_Code'
BLEND = os.path.join(ROOT, 'public', 'models', 'artifacts', 'artifacts.blend')
OUT = os.path.join(ROOT, 'public', 'models', 'artifacts')
SIZES = (('thumb', 320, 24), ('full', 720, 40))

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.use_denoising = True
scene.render.film_transparent = True
scene.view_settings.view_transform = 'Standard'
scene.render.image_settings.file_format = 'WEBP'
scene.render.image_settings.color_mode = 'RGBA'
scene.render.image_settings.quality = 88
scene.render.resolution_y = 0  # 由每张设置

# 灯光：一盏主光 + 一盏侧补，够读出釉色与器形就停
for name, loc, energy in (('key', (1.4, -1.8, 1.9), 55), ('fill', (-1.6, -1.3, 1.2), 18)):
    light = bpy.data.lights.new(name, 'AREA')
    light.energy = energy
    light.size = 1.5
    ob = bpy.data.objects.new(name, light)
    scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector((0, 0, 0.6)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

if not scene.world:
    scene.world = bpy.data.worlds.new('w')
scene.world.use_nodes = True
scene.world.node_tree.nodes['Background'].inputs[0].default_value = (0.92, 0.92, 0.9, 1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value = 0.28

cam_data = bpy.data.cameras.new('thumb-cam')
cam_data.type = 'ORTHO'
cam = bpy.data.objects.new('thumb-cam', cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

VIEW = Vector((0.62, -0.78, 0.28)).normalized()

written = []
meshes = [o for o in scene.objects if o.type == 'MESH']
for ob in meshes:
    for other in meshes:            # 只留当前这件进画面，别让隔壁的文物串进构图
        other.hide_render = other is not ob
    bpy.context.view_layer.update()
    box = [ob.matrix_world @ Vector(c) for c in ob.bound_box]
    lo = Vector((min(v.x for v in box), min(v.y for v in box), min(v.z for v in box)))
    hi = Vector((max(v.x for v in box), max(v.y for v in box), max(v.z for v in box)))
    center = (lo + hi) / 2
    height = max(hi.z - lo.z, 1e-4)
    width = max(hi.x - lo.x, hi.y - lo.y, 1e-4)
    span = max(height, width) * 1.22
    cam.location = center + VIEW * (span * 3.2)
    cam.rotation_euler = (center - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.ortho_scale = span
    for suffix, size, samples in SIZES:
        scene.cycles.samples = samples
        scene.render.resolution_x = size
        scene.render.resolution_y = size
        path = os.path.join(OUT, f'{ob.name}-{suffix}.webp')
        scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        written.append((os.path.basename(path), os.path.getsize(path)))

print('THUMBS ' + json.dumps(dict(count=len(meshes), sizes=list(SIZES), files=len(written),
                                 total=sum(size for _, size in written)), ensure_ascii=False))
