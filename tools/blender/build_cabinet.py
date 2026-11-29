"""v1.2.4 展示柜建模：框料 + 玻璃槽 + 倒角层板 + 背板的三层柜。

坐标：米，底面 z=0，正面朝 -Y，导出 Y-up（与旧版一致）。
几何仍是纯柜体，不烤木纹/布纹——木纹与四站布纹都在运行时用 CanvasTexture 生成，
贴到柜体/层板网格上（见 src/workbench-model.js）。

面数纪律：旧版 GLB 1188 三角面，本版必须不高于它。
所以倒角统一 segments=1，细条（玻璃槽）不参与倒角。
"""
import bpy, bmesh, math, os, json

OUT = os.environ.get('ART_OUT', r'D:\ECNU\BOKE\Porcelain_Workshop_Code\public\models')
NAME = 'cabinet'
W, D, H = 1.30, 0.52, 1.92     # 柜体宽 / 深 / 高
T = 0.032                      # 侧板厚
BASE = 0.14                    # 底座总高（踢脚 + 底板）
SHELF_Y = (0.16, 0.72, 1.28)   # 三层板中心高度（与运行时锚点一致）
COL_X = (-0.42, 0.0, 0.42)     # 三格中心 x（与运行时锚点一致）
FRAME = 0.040                  # 前框料宽度
FRAME_D = 0.020                # 前框料凸出深度
CROWN = 0.060                  # 冠线高度
BEVEL = 0.004


def box(name, w, d, h, x, y, z, mat, bevel=True):
    """轴对齐方块；y 为进深方向，正面 -Y。"""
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
    ob['bevel'] = bevel
    return ob


def material(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    mat.diffuse_color = (*color, 1)
    return mat


def export(path, ob):
    common = dict(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                  export_animations=False, export_cameras=False, export_lights=False,
                  export_materials='EXPORT', export_yup=True)
    try:
        bpy.ops.export_scene.gltf(**common, export_texcoords=False, export_normals=True)
    except TypeError:  # 5.x 改名/去掉个别参数时退回最小集
        bpy.ops.export_scene.gltf(**common)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    os.makedirs(OUT, exist_ok=True)

    wood = material('cabinet-wood', (0.196, 0.118, 0.071), 0.55)
    inner = material('cabinet-inner', (0.62, 0.55, 0.47), 0.70)
    groove = material('cabinet-groove', (0.045, 0.032, 0.024), 0.85)

    body = []
    top_in = H - CROWN                      # 冠线底面 = 侧板顶
    inner_top = top_in - 0.026              # 柜内净高上沿
    # 踢脚（内收，落地阴影缝）+ 底板
    body.append(box('plinth', W - 0.08, D - 0.08, 0.10, 0, 0, 0.05, wood))
    body.append(box('base', W, D, BASE - 0.10, 0, 0, 0.10 + (BASE - 0.10) / 2, wood))
    # 侧板 / 顶板 / 冠线 + 冠下束腰线（两级收分，读起来像家具）
    for sign, tag in ((-1, 'l'), (1, 'r')):
        body.append(box(f'side-{tag}', T, D, top_in - BASE, sign * (W / 2 - T / 2), 0, BASE + (top_in - BASE) / 2, wood))
    body.append(box('top', W, D, 0.026, 0, 0, inner_top + 0.013, wood))
    body.append(box('crown', W + 0.06, D + 0.04, CROWN, 0, 0, H - CROWN / 2, wood))
    body.append(box('cove', W + 0.02, D + 0.008, 0.018, 0, 0, top_in - 0.009, wood))
    # 背板
    body.append(box('back', W - 2 * T, 0.012, inner_top - BASE - 0.02, 0, D / 2 - 0.006,
                    BASE + (inner_top - BASE - 0.02) / 2, inner))
    # 三层板（带倒角）+ 两块立隔板
    for i, z in enumerate(SHELF_Y):
        body.append(box(f'shelf-{i}', W - 2 * T, D - 0.05, 0.024, 0, -0.015, z, inner))
    span_h = SHELF_Y[2] - SHELF_Y[0] - 0.024
    for sign, tag in ((-1, 'l'), (1, 'r')):
        body.append(box(f'divider-{tag}', 0.018, D - 0.07, span_h, sign * W / 6, -0.02, (SHELF_Y[0] + SHELF_Y[2]) / 2, inner))
    # 前框料：两根立梃 + 四根横档（顶档、三层板前档）
    stile_h = top_in - 0.018 - BASE - 0.012
    for sign, tag in ((-1, 'l'), (1, 'r')):
        body.append(box(f'stile-{tag}', FRAME, FRAME_D, stile_h, sign * (W / 2 - FRAME / 2), -D / 2 + FRAME_D / 2,
                        BASE + 0.012 + stile_h / 2, wood))
    rail_w = W - 2 * FRAME
    rails = [('rail-top', inner_top - 0.015)] + [(f'rail-{i}', z) for i, z in enumerate(SHELF_Y)]
    for name, z in rails:
        body.append(box(name, rail_w, FRAME_D, 0.030, 0, -D / 2 + FRAME_D / 2, z, wood))
    # 玻璃槽：贴着框料内侧的深色凹槽，细条不做倒角
    gx = W / 2 - FRAME - 0.004
    gy = -D / 2 + FRAME_D + 0.004
    for sign, tag in ((-1, 'l'), (1, 'r')):
        body.append(box(f'groove-{tag}', 0.008, 0.014, stile_h, sign * gx, gy, BASE + 0.012 + stile_h / 2, groove, bevel=False))
    for name, z in rails:
        body.append(box(name.replace('rail', 'groove'), rail_w, 0.014, 0.008, 0, gy, z, groove, bevel=False))

    for ob in bpy.context.selected_objects:
        ob.select_set(False)
    bevel_targets = []
    for ob in body:
        if ob['bevel']:
            bevel_targets.append(ob)
        ob.select_set(True)
    bpy.context.view_layer.objects.active = body[0]
    bpy.ops.object.join()
    cab = bpy.context.object
    cab.name = NAME
    cab.data.name = NAME

    mod = cab.modifiers.new('bevel', 'BEVEL')
    mod.width = BEVEL
    mod.segments = 1                     # 面数纪律：1 段足以读成倒角
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(40)

    path = os.path.join(OUT, NAME + '.glb')
    export(path, cab)
    dg = bpy.context.evaluated_depsgraph_get()
    evaluated = cab.evaluated_get(dg)
    evaluated.data.calc_loop_triangles()
    print('CABINET ' + json.dumps(dict(id=NAME, path=path, bytes=os.path.getsize(path),
                                       tris=len(evaluated.data.loop_triangles),
                                       parts=len(body), beveled=len(bevel_targets),
                                       size=[round(W, 3), round(D, 3), round(H, 3)])))


main()
