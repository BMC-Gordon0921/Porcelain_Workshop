"""v1.2.1 展示柜建模：三档柜体 + 层板 + 可选背板纹样槽。

几何只做柜体本身（含 9 格位置的三层板与分隔），纹样装扮在运行时用现有贴图平面贴在背板上，
所以这里不烤任何花纹。坐标：米，底面 z=0，正面朝 -Y，导出 Y-up。
"""
import bpy, bmesh, math, os, json

OUT = os.environ.get('ART_OUT', r'D:\ECNU\BOKE\Porcelain_Workshop_Code\public\models')
NAME = 'cabinet'
W, D, H = 1.30, 0.52, 1.92     # 柜体宽 / 深 / 高
T = 0.032                      # 板厚
ROWS = 3                       # 三层
COLS = 3                       # 每层三格


def box(name, w, d, h, x, y, z, mat):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, d, h), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(ob)
    ob.location = (x, y, z)
    ob.data.materials.append(mat)
    return ob


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)

    wood = bpy.data.materials.new('cabinet-wood')
    wood.use_nodes = True
    bsdf = next(n for n in wood.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (0.196, 0.118, 0.071, 1)
    bsdf.inputs['Roughness'].default_value = 0.55
    wood.diffuse_color = (0.196, 0.118, 0.071, 1)

    inner = bpy.data.materials.new('cabinet-inner')
    inner.use_nodes = True
    b2 = next(n for n in inner.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b2.inputs['Base Color'].default_value = (0.62, 0.55, 0.47, 1)
    b2.inputs['Roughness'].default_value = 0.7
    inner.diffuse_color = (0.62, 0.55, 0.47, 1)

    body = []
    body.append(box('side-l', T, D, H, -(W - T) / 2, 0, H / 2, wood))
    body.append(box('side-r', T, D, H, (W - T) / 2, 0, H / 2, wood))
    body.append(box('top', W, D, T, 0, 0, H - T / 2, wood))
    body.append(box('base', W, D, T, 0, 0, T / 2, wood))
    body.append(box('plinth', W - 0.06, D - 0.06, 0.09, 0, 0, 0.045, wood))
    body.append(box('back', W - 2 * T, 0.018, H - 2 * T, 0, D / 2 - 0.009, H / 2, inner))
    # 冠线，让柜子读起来像家具而不是货架
    body.append(box('cornice', W + 0.06, D + 0.04, 0.05, 0, 0, H + 0.02, wood))

    cell_h = (H - 2 * T) / ROWS
    for r in range(1, ROWS):
        body.append(box(f'shelf-{r}', W - 2 * T, D - 0.02, 0.022, 0, 0, T + cell_h * r, inner))
    for c in range(1, COLS):
        body.append(box(f'divider-{c}', 0.018, D - 0.06, H - 2 * T - 0.05, -W / 2 + T + (W - 2 * T) / COLS * c,
                        0.02, (H + 0.05) / 2, inner))

    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    for ob in body:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = body[0]
    bpy.ops.object.join()
    cab = bpy.context.object
    cab.name = NAME
    cab.data.name = NAME

    mod = cab.modifiers.new('bevel', 'BEVEL')
    mod.width = 0.004
    mod.segments = 2
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(40)

    path = os.path.join(OUT, NAME + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_animations=False, export_cameras=False,
                              export_lights=False, export_texcoords=False, export_normals=True,
                              export_materials='EXPORT', export_yup=True)
    cab.data.calc_loop_triangles()
    print('CABINET ' + json.dumps(dict(id=NAME, path=path, bytes=os.path.getsize(path),
                                       tris=len(cab.data.loop_triangles),
                                       size=[round(W, 3), round(D, 3), round(H, 3)])))


main()
