"""v1.2.1 真品（12 件）程序化建模与 GLB 导出。

每件文物都是「闭合剖面旋转 360°」得到的实体壳，材质按 z 高度分段上色（青花带 / 祭红 / 粉彩）。
坐标：米，底面在 z=0，导出 Y-up。产出 public/models/artifacts/<id>.glb + qa/artifacts-sheet.png。
幂等：每次都从空场景重建，重复跑不会累积对象。
"""
import bpy, bmesh, math, os, json

OUT = os.environ.get('ART_OUT', r'D:\ECNU\BOKE\Porcelain_Workshop_Code\public\models\artifacts')
SHEET = os.environ.get('ART_SHEET', r'D:\ECNU\BOKE\Porcelain_Workshop_Code\qa\artifacts-sheet.png')
SEG = 56


def hex_rgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def make_mat(name, hexc, rough=0.24):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    r, g, bl = hex_rgb(hexc)
    b.inputs['Base Color'].default_value = (r, g, bl, 1.0)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = 0.0
    m.diffuse_color = (r, g, bl, 1.0)
    return m


def wall(outer, inner):
    """闭合剖面：轴心→外壁（自底向上）→内壁（自顶向下）→轴心，首尾闭合。"""
    return [(0.0, outer[0][1])] + list(outer) + list(inner) + [(0.0, inner[-1][1])]


def mesh_obj(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    return ob


def with_band_edges(profile, edges):
    """在剖面跨过色带边界处补点：否则环太少，色带会整段错位或整段消失。"""
    out = []
    n = len(profile)
    for i in range(n):
        a, b = profile[i], profile[(i + 1) % n]
        out.append(a)
        za, zb = a[1], b[1]
        if za == zb:
            continue
        lo, hi = min(za, zb), max(za, zb)
        for e in sorted(edges):
            if lo < e < hi:
                t = (e - za) / (zb - za)
                out.append((a[0] + (b[0] - a[0]) * t, e))
    return out


def lathe(name, profile, mats, bands=None):
    if bands:
        profile = with_band_edges(profile, [z for _, lo, hi in bands for z in (lo, hi)])
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0.0, z)) for r, z in profile]
    bm.verts.ensure_lookup_table()
    es = [bm.edges.new((vs[i], vs[(i + 1) % len(vs)])) for i in range(len(vs))]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), dvec=(0, 0, 0),
                   angle=math.tau, steps=SEG, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=2e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm)
    for m in mats:
        ob.data.materials.append(m)
    if bands:
        for p in ob.data.polygons:
            z = p.center.z
            for idx, lo, hi in bands:
                if lo <= z < hi:
                    p.material_index = idx
                    break
    ob.data.shade_smooth()
    bevel = ob.modifiers.new('bevel', 'BEVEL')
    bevel.width = 0.0014
    bevel.segments = 2
    bevel.limit_method = 'ANGLE'
    bevel.angle_limit = math.radians(38)
    return ob


def cone(name, r1, r2, depth, loc, rot):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=r1, radius2=r2, depth=depth)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def torus(name, major, minor, loc, rot, n=36, m=10):
    bm = bmesh.new()
    rows = []
    for i in range(n):
        a = math.tau * i / n
        row = []
        for j in range(m):
            b = math.tau * j / m
            row.append(bm.verts.new(((major + minor * math.cos(b)) * math.cos(a),
                                     (major + minor * math.cos(b)) * math.sin(a),
                                     minor * math.sin(b))))
        rows.append(row)
    for i in range(n):
        for j in range(m):
            bm.faces.new((rows[i][(j + 1) % m], rows[i][j],
                          rows[(i + 1) % n][j], rows[(i + 1) % n][(j + 1) % m]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = mesh_obj(name, bm)
    ob.location = loc
    ob.rotation_euler = rot
    return ob


def join(parts, name, mats):
    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    for p in parts:
        if not p.data.materials:
            for m in mats:
                p.data.materials.append(m)
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.object
    ob.name = name
    ob.data.name = name
    return ob


def build(spec):
    body = make_mat(spec['id'] + '-body', spec['body'], spec.get('rough', 0.22))
    mats = [body]
    for i, (hexc, _, _) in enumerate(spec.get('bands', [])):
        mats.append(make_mat(f"{spec['id']}-band{i}", hexc, spec.get('bandRough', 0.18)))
    bands = [(i + 1, lo, hi) for i, (_, lo, hi) in enumerate(spec.get('bands', []))]
    parts = [lathe(spec['id'], spec['profile'](), mats, bands)]
    if spec.get('dome'):
        # 瓷片那种带弧度的薄片：按半径二次下沉，比纯圆盘更像出土残片
        k = spec['dome']
        for v in parts[0].data.vertices:
            v.co.z -= k * (v.co.x ** 2 + v.co.y ** 2)
    for extra in spec.get('extras', []):
        parts.append(extra())
    return join(parts, spec['id'], mats)


def bowl(h=0.075, rim=0.085, base=0.032, t=0.005):
    return lambda: wall(
        [(base, 0.004), (base - 0.002, 0.009), (base + 0.006, 0.012), (base + 0.026, 0.030),
         (rim - 0.004, h - 0.014), (rim, h)],
        [(rim - t, h), (rim - t - 0.006, h - 0.015), (base + 0.020, 0.031), (base - 0.002, 0.017),
         (base - 0.008, 0.012)])


def specs():
    return [
        # 0:1 影青刻花碗
        dict(id='yingqing-bowl', body='#cfdedb', rough=0.16, profile=bowl(0.075, 0.086, 0.034),
             bands=[('#a9c4be', 0.030, 0.075)]),
        # 0:2 元 青花缠枝莲纹梅瓶
        dict(id='yuan-meiping', body='#efeae0',
             profile=lambda: wall(
                 [(0.050, 0.000), (0.052, 0.012), (0.062, 0.035), (0.080, 0.090), (0.085, 0.132),
                  (0.078, 0.182), (0.062, 0.232), (0.040, 0.272), (0.030, 0.292), (0.031, 0.306)],
                 [(0.026, 0.306), (0.025, 0.292), (0.035, 0.270), (0.057, 0.230), (0.073, 0.182),
                  (0.080, 0.132), (0.075, 0.090), (0.057, 0.038), (0.046, 0.012)]),
             bands=[('#2c4f8f', 0.055, 0.095), ('#2c4f8f', 0.150, 0.205), ('#2c4f8f', 0.285, 0.309)]),
        # 0:3 火照与测温瓷片（穿孔小圆片，略带弧度）
        dict(id='huozhao-shard', body='#8a5a44', rough=0.5, dome=2.4,
             profile=lambda: [(0.013, 0.000), (0.062, 0.002), (0.062, 0.010), (0.013, 0.009)]),
        # 1:1 元 青花人物纹罐
        dict(id='yuan-jar-figures', body='#efeae0',
             profile=lambda: wall(
                 [(0.052, 0.000), (0.054, 0.014), (0.070, 0.040), (0.090, 0.090), (0.093, 0.120),
                  (0.084, 0.168), (0.062, 0.205), (0.050, 0.226), (0.048, 0.240)],
                 [(0.043, 0.240), (0.044, 0.226), (0.057, 0.203), (0.079, 0.167), (0.088, 0.120),
                  (0.085, 0.090), (0.066, 0.042), (0.049, 0.016)]),
             bands=[('#2c4f8f', 0.045, 0.075), ('#2c4f8f', 0.100, 0.185), ('#2c4f8f', 0.230, 0.243)]),
        # 1:2 清 乾隆 青花玲珑碗
        dict(id='linglong-bowl', body='#f3efe6', rough=0.18, profile=bowl(0.080, 0.090, 0.036, 0.006),
             bands=[('#cfe0dc', 0.038, 0.070)]),
        # 1:3 明 青花玉壶春瓶
        dict(id='yuhuchun', body='#efeae0',
             profile=lambda: wall(
                 [(0.044, 0.000), (0.046, 0.012), (0.058, 0.035), (0.072, 0.078), (0.075, 0.104),
                  (0.068, 0.145), (0.046, 0.196), (0.030, 0.232), (0.026, 0.262), (0.036, 0.286),
                  (0.038, 0.292)],
                 [(0.033, 0.292), (0.031, 0.286), (0.021, 0.262), (0.025, 0.232), (0.041, 0.196),
                  (0.063, 0.145), (0.070, 0.104), (0.067, 0.078), (0.053, 0.037), (0.041, 0.014)]),
             bands=[('#8fb2c4', 0.070, 0.140), ('#8fb2c4', 0.250, 0.294)]),
        # 2:1 明 成化 御窑青花缠枝莲纹碗
        dict(id='official-bowl', body='#f2eee4', rough=0.2, profile=bowl(0.066, 0.079, 0.030),
             bands=[('#2c4f8f', 0.055, 0.066), ('#2c4f8f', 0.024, 0.032)]),
        # 2:2 明 宣德 祭红釉僧帽壶
        dict(id='monk-cap-ewer', body='#6b1414', rough=0.12,
             profile=lambda: wall(
                 [(0.048, 0.000), (0.050, 0.012), (0.066, 0.038), (0.080, 0.080), (0.082, 0.112),
                  (0.072, 0.150), (0.052, 0.178), (0.046, 0.192)],
                 [(0.039, 0.192), (0.045, 0.178), (0.067, 0.150), (0.077, 0.112), (0.075, 0.080),
                  (0.061, 0.040), (0.045, 0.014)]),
             bands=[('#5d1414', 0.000, 0.020)],
             extras=[lambda: cone('spout', 0.020, 0.008, 0.105, (0.070, 0.0, 0.140), (0.0, math.radians(38), 0.0)),
                     lambda: torus('handle', 0.048, 0.008, (-0.070, 0.0, 0.135), (0.0, math.radians(90), 0.0)),
                     lambda: cone('cap', 0.050, 0.030, 0.024, (0.0, 0.0, 0.204), (0.0, 0.0, 0.0))]),
        # 2:3 明 修复的青花大缸
        dict(id='ming-vat', body='#efeae0', rough=0.28,
             profile=lambda: wall(
                 [(0.078, 0.000), (0.080, 0.016), (0.098, 0.048), (0.116, 0.110), (0.122, 0.180),
                  (0.124, 0.230)],
                 [(0.113, 0.230), (0.111, 0.180), (0.105, 0.110), (0.089, 0.050), (0.071, 0.018)]),
             bands=[('#2c4f8f', 0.030, 0.065), ('#2c4f8f', 0.085, 0.140), ('#2c4f8f', 0.214, 0.232)]),
        # 3:1 1970s 贴花纸日用瓷盘
        dict(id='decal-plate', body='#f4f0e6', rough=0.24,
             profile=lambda: wall(
                 [(0.052, 0.000), (0.056, 0.008), (0.080, 0.012), (0.108, 0.022), (0.118, 0.030)],
                 [(0.113, 0.030), (0.104, 0.024), (0.078, 0.017), (0.050, 0.013)]),
             bands=[('#2c4f8f', 0.026, 0.031), ('#2c4f8f', 0.013, 0.019)]),
        # 3:2 民国 粉彩花鸟瓶
        dict(id='famille-vase', body='#f6f0e4', rough=0.2,
             profile=lambda: wall(
                 [(0.048, 0.000), (0.050, 0.012), (0.062, 0.036), (0.074, 0.082), (0.076, 0.112),
                  (0.064, 0.160), (0.042, 0.208), (0.034, 0.240), (0.038, 0.262), (0.040, 0.272)],
                 [(0.035, 0.272), (0.033, 0.262), (0.029, 0.240), (0.037, 0.208), (0.059, 0.160),
                  (0.071, 0.112), (0.069, 0.082), (0.057, 0.038), (0.044, 0.014)]),
             bands=[('#c98a9a', 0.070, 0.135), ('#8aa87a', 0.135, 0.175), ('#c98a9a', 0.240, 0.274)],
             extras=[lambda: cone('foot', 0.050, 0.046, 0.014, (0.0, 0.0, 0.006), (0.0, 0.0, 0.0))]),
        # 3:3 当代 手绘青花盖罐
        dict(id='lidded-jar', body='#efeae0',
             profile=lambda: wall(
                 [(0.050, 0.000), (0.052, 0.012), (0.070, 0.038), (0.086, 0.088), (0.088, 0.118),
                  (0.078, 0.158), (0.064, 0.182), (0.062, 0.190)],
                 [(0.056, 0.190), (0.057, 0.182), (0.071, 0.158), (0.081, 0.118), (0.079, 0.088),
                  (0.064, 0.040), (0.045, 0.014)]),
             bands=[('#2c4f8f', 0.030, 0.055), ('#2c4f8f', 0.095, 0.150)],
             extras=[lambda: cone('lid', 0.064, 0.040, 0.030, (0.0, 0.0, 0.203), (0.0, 0.0, 0.0)),
                     lambda: cone('knob', 0.012, 0.016, 0.020, (0.0, 0.0, 0.226), (0.0, 0.0, 0.0))]),
    ]


def export(ob, path):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_animations=False, export_cameras=False,
                              export_lights=False, export_texcoords=False, export_normals=True,
                              export_materials='EXPORT', export_yup=True)


def contact_sheet(out_path):
    scene = bpy.context.scene
    objs = [o for o in bpy.data.objects if o.type == 'MESH']
    order = [o.name for o in objs]
    cursor = -(len(objs) - 1) * 0.19 / 2
    for o in objs:
        o.location.x = cursor
        cursor += 0.19
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.render.resolution_x = 1800
    scene.render.resolution_y = 520
    scene.render.film_transparent = True
    # 验收图用 Standard：AgX 会把钴蓝和祭红压成粉彩色，看不出釉色对不对。
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    cam_data = bpy.data.cameras.new('cam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 2.45
    cam = bpy.data.objects.new('cam', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0.0, -3.0, 0.16)
    cam.rotation_euler = (math.radians(90), 0.0, 0.0)
    scene.camera = cam
    world = bpy.data.worlds.new('w')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes['Background']
    bg.inputs[0].default_value = (0.92, 0.90, 0.86, 1)
    bg.inputs[1].default_value = 0.30
    key = bpy.data.objects.new('key', bpy.data.lights.new('key', 'AREA'))
    key.data.energy, key.data.size = 55, 1.6
    key.location = (-1.2, -2.0, 2.2)
    key.rotation_euler = (math.radians(50), 0, math.radians(-28))
    bpy.context.collection.objects.link(key)
    fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'AREA'))
    fill.data.energy, fill.data.size = 20, 2.6
    fill.location = (1.6, -1.6, 1.0)
    fill.rotation_euler = (math.radians(75), 0, math.radians(40))
    bpy.context.collection.objects.link(fill)
    scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)
    return order


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(os.path.dirname(SHEET), exist_ok=True)
    report = []
    for spec in specs():
        ob = build(spec)
        ob.data.calc_loop_triangles()
        zs = [v.co.z for v in ob.data.vertices]
        path = os.path.join(OUT, spec['id'] + '.glb')
        export(ob, path)
        report.append(dict(id=spec['id'], bytes=os.path.getsize(path), tris=len(ob.data.loop_triangles),
                           height=round(max(zs) - min(zs), 3)))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, 'artifacts.blend'))
    order = contact_sheet(SHEET) if SHEET else []
    print('ARTIFACTS ' + json.dumps(dict(items=report, total=sum(r['bytes'] for r in report),
                                         sheet=SHEET, order=order)))


main()
