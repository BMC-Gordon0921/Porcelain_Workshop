import bpy, json
bpy.ops.wm.open_mainfile(filepath=r'D:\ECNU\BOKE\Porcelain_Workshop_Code\public\models\artifacts\artifacts.blend')
out = {}
for ob in bpy.data.objects:
    if ob.type != 'MESH':
        continue
    counts = {}
    for p in ob.data.polygons:
        counts[p.material_index] = counts.get(p.material_index, 0) + 1
    out[ob.name] = dict(slots=[m.name for m in ob.data.materials],
                        per_slot=counts,
                        zs=[round(min(v.co.z for v in ob.data.vertices), 3), round(max(v.co.z for v in ob.data.vertices), 3)])
print('CHECK ' + json.dumps(out))
