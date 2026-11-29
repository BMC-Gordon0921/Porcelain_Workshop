"""Build the photo-backed jar and Yongle connected-vessels review assets."""

from math import cos, radians, sin, tau
from pathlib import Path
import sys

import bpy
from mathutils import Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_guiguzi_study import PROFILE


OUTPUT = Path(__file__).resolve().parents[2] / "qa/artifact-art"


def ceramic(name, color, roughness):
    material = bpy.data.materials.new(name)
    material.diffuse_color = (*color, 1)
    material.use_nodes = True
    surface = material.node_tree.nodes.get("Principled BSDF")
    surface.inputs["Base Color"].default_value = (*color, 1)
    surface.inputs["Roughness"].default_value = roughness
    return material


def lathe(name, profile, material, segments=96, center=(0, 0), inner=None,
          exterior_material=None, flutes=0):
    def scallop(radius, index):
        if not flutes:
            return radius
        amplitude = min(1, max(0, (radius - .29) / .21)) ** 1.4 * .008
        return radius + amplitude * cos(tau * index * flutes / segments)

    vertices = [
        (center[0] + scallop(radius, i) * cos(tau * i / segments),
         center[1] + scallop(radius, i) * sin(tau * i / segments), z)
        for radius, z in profile for i in range(segments)
    ]
    faces = []
    for row in range(len(profile) - 1):
        for i in range(segments):
            a = row * segments + i
            b = row * segments + (i + 1) % segments
            faces.append((a, b, b + segments, a + segments))
    for row, order in ((0, reversed(range(segments))), (len(profile) - 1, range(segments))):
        if profile[row][0] < 0.002:
            faces.append(tuple(row * segments + i for i in order))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material)
    if exterior_material:
        mesh.materials.append(exterior_material)
        uv = mesh.uv_layers.new(name="Circumferential")
        for face in mesh.polygons:
            if len(face.vertices) != 4:
                continue
            row, column = divmod(face.index, segments)
            if 4 <= row < inner:
                face.material_index = 1
            left, right = column / segments, (column + 1) / segments
            coordinates = [(left, profile[row][1]), (right, profile[row][1]),
                           (right, profile[row + 1][1]), (left, profile[row + 1][1])]
            for loop_id, value in zip(face.loop_indices, coordinates):
                uv.data[loop_id].uv = value
    for face in mesh.polygons:
        face.use_smooth = len(face.vertices) == 4
    return obj


def jar():
    glaze = ceramic("Pale glaze", (0.78, 0.81, 0.73), 0.27)
    paint = ceramic("Photographed underglaze cobalt", (0.8, 0.8, 0.8), 0.31)
    nodes = paint.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(OUTPUT / "guiguzi-cobalt.png"))
    paint.node_tree.links.new(texture.outputs["Color"],
                              nodes.get("Principled BSDF").inputs["Base Color"])
    # Full-width right-hand reference views show a wider vessel than the
    # cropped shots used for the first silhouette.
    profile = [(radius * 1.23, height) for radius, height in PROFILE]
    model = lathe("Guiguzi jar", profile, glaze, segments=160, inner=26,
                  exterior_material=paint)
    foot = ceramic("Photo of unglazed exterior base", (.62,.55,.39), .57)
    nodes = foot.node_tree.nodes
    photo = nodes.new("ShaderNodeTexImage")
    photo.image = bpy.data.images.load(str(OUTPUT / "guiguzi-foot-photo.png"))
    foot.node_tree.links.new(photo.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
    model.data.materials.append(foot)
    uv = model.data.uv_layers.active
    base_cap = (len(profile)-1)*160
    for face in model.data.polygons:
        if face.index >= 3*160 and face.index != base_cap:
            continue
        face.material_index = 2
        for loop in face.loop_indices:
            loc = model.data.vertices[model.data.loops[loop].vertex_index].co
            uv.data[loop].uv = (.5+loc.x/.68,.5+loc.y/.68)
    return model


def tube(name, start, tangent, finish, material):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = 16
    curve.bevel_depth = 0.0205
    curve.bevel_resolution = 5
    curve.use_fill_caps = True
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(2)
    for point, position, radius in zip(spline.bezier_points,
                                       (start, tangent, finish), (0.97, 0.88, 1.0)):
        point.co = position
        point.radius = radius
        point.handle_left_type = point.handle_right_type = "AUTO"
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    curve.materials.append(material)


def punch(target, radius, location, angle=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=radius, depth=0.028,
                                      location=location, rotation=(0, angle, 0))
    tool = bpy.context.object
    subtraction = target.modifiers.new("Pierced opening", "BOOLEAN")
    subtraction.object = tool
    subtraction.operation = "DIFFERENCE"
    bpy.context.view_layer.objects.active = target
    bpy.ops.object.modifier_apply(modifier=subtraction.name)
    bpy.data.objects.remove(tool, do_unlink=True)


def connected_vessels():
    white = ceramic("Sweet-white glaze", (0.87, 0.85, 0.79), 0.23)
    base = [(0.0002, .006), (.019, .006), (.021, .004), (.021, .000),
            (.025, .000), (.026, .004), (.026, .010), (.034, .014),
            (.045, .022), (.051, .030), (.053, .036), (.053, .041),
            (.052, .045), (.047, .060), (.039, .073), (.028, .083),
            (.021, .087), (.020, .093), (.021, .097), (.020, .100),
            (.016, .100), (.009, .092), (.0002, .092)]
    for i in range(3):
        yaw = -tau / 4 + i * tau / 3
        direction = Vector((cos(yaw), sin(yaw), 0))
        center = direction * .058
        lathe(f"Lower bowl and ring foot {i + 1}", base, white, center=center.xy)
        tube(f"Curved branch {i + 1}",
             direction * .015 + Vector((0, 0, .175)),
             direction * .046 + Vector((0, 0, .149)),
             center + Vector((0, 0, .095)), white)
    profile = [(.013, .153), (.019, .154), (.022, .172), (.022, .176),
               (.027, .178), (.028, .181), (.026, .184), (.027, .188),
               (.031, .194), (.031, .202), (.028, .215), (.022, .223),
               (.022, .239), (.023, .246), (.027, .248), (.028, .252),
               (.029, .261), (.036, .262), (.037, .265), (.034, .269),
               (.039, .277), (.042, .288), (.0435, .310), (.042, .312),
               (.040, .311), (.039, .287), (.035, .277), (.029, .270),
               (.024, .265), (.021, .250), (.019, .240), (.019, .222),
               (.025, .210), (.027, .199), (.025, .194), (.019, .182),
               (.015, .176), (.013, .153)]
    body = lathe("Upper bowl, stem, and openwork collar", profile, white)
    for i in range(12):
        yaw = i * tau / 12
        radial = Vector((cos(yaw), sin(yaw), 0))
        location = radial * .030 + Vector((0, 0, .205))
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, location=location)
        tool = bpy.context.object
        tool.rotation_euler.z = yaw
        tool.scale = (.011, .0026, .0046)
        subtraction = body.modifiers.new("Collar aperture", "BOOLEAN")
        subtraction.object = tool
        bpy.context.view_layer.objects.active = body
        bpy.ops.object.modifier_apply(modifier=subtraction.name)
        bpy.data.objects.remove(tool, do_unlink=True)
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=.036, depth=.004,
                                      location=(0, 0, .280))
    insert = bpy.context.object
    insert.name = "Pierced strainer, provisional floral layout"
    insert.data.materials.append(white)
    punch(insert, .0034, (0, 0, .280))
    for distance, radius, count in ((.0125, .0034, 8), (.024, .0042, 8)):
        for i in range(count):
            yaw = i * tau / count
            punch(insert, radius, (distance * cos(yaw), distance * sin(yaw), .280))


def cloud_ear_vase():
    blue = ceramic("Sky-blue glaze", (0.40, 0.52, 0.64), 0.22)
    profile = [(.001, .009), (.119, .009), (.127, .004), (.134, .004),
               (.140, .014), (.141, .024), (.150, .032), (.159, .045),
               (.163, .061), (.159, .081), (.147, .100), (.139, .120),
               (.134, .152), (.135, .198), (.146, .249), (.160, .305),
               (.180, .367), (.204, .435), (.224, .496), (.242, .564),
               (.253, .632), (.257, .696), (.251, .746), (.237, .781),
               (.208, .817), (.173, .837), (.127, .850), (.085, .854),
               (.081, .864), (.083, .899), (.091, .904), (.091, .912),
               (.084, .915), (.087, .944), (.092, .962), (.097, .969),
               (.098, .986), (.094, .996), (.088, 1), (.081, .995),
               (.079, .986), (.077, .962), (.070, .923), (.070, .870),
               (.078, .840), (.145, .807), (.216, .753), (.238, .681),
               (.231, .568), (.201, .441), (.159, .309), (.128, .201),
               (.120, .116), (.105, .055), (.001, .038)]
    lathe("Cloud-ear meiping", profile, blue, segments=144)
    path = [(-.019, .559), (-.028, .544), (-.049, .546), (-.063, .558),
            (-.066, .577), (-.055, .594), (-.032, .604), (0, .609),
            (.032, .604), (.055, .594), (.066, .577), (.063, .558),
            (.049, .546), (.028, .544), (.019, .559)]
    for side in (1, -1):
        curve = bpy.data.curves.new("Applied cloud relief", "CURVE")
        curve.dimensions = "3D"
        curve.bevel_depth = .006
        curve.bevel_resolution = 4
        curve.use_fill_caps = True
        spline = curve.splines.new("BEZIER")
        spline.bezier_points.add(len(path) - 1)
        for index, (point, (y, z)) in enumerate(zip(spline.bezier_points, path)):
            radius = .242 + (z - .564) * (.253 - .242) / (.632 - .564)
            point.co = (side * ((radius ** 2 - y ** 2) ** .5 + .002), y, z)
            point.radius = .56 if index in (0, len(path) - 1) else 1
            point.handle_left_type = point.handle_right_type = "AUTO"
        obj = bpy.data.objects.new("Cloud-shaped relief", curve)
        bpy.context.collection.objects.link(obj)
        curve.materials.append(blue)


def pomegranate_dish():
    white = ceramic("Porcelain exterior, unverified decoration", (.79, .77, .68), .29)
    decorated = ceramic("Photographed dish face", (.8, .8, .8), .29)
    nodes = decorated.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(OUTPUT / "pomegranate-dish-face.png"))
    decorated.node_tree.links.new(texture.outputs["Color"],
                                   nodes.get("Principled BSDF").inputs["Base Color"])
    profile = [(.001, .018), (.232, .018), (.246, .014), (.247, .002),
               (.264, .002), (.272, .008), (.275, .024), (.309, .041),
               (.351, .070), (.392, .103), (.424, .134), (.444, .148),
               (.471, .151), (.494, .154), (.501, .161), (.501, .167),
               (.495, .172), (.470, .172), (.446, .166), (.426, .154),
               (.406, .137), (.375, .109), (.345, .084), (.312, .064),
               (.279, .052), (.247, .047), (.208, .044), (.001, .044)]
    obj = lathe("Pomegranate flower dish, exhibition candidate",
                profile, white, segments=288, flutes=24)
    obj.data.materials.append(decorated)
    uv = obj.data.uv_layers.new(name="Dish face")
    for face in obj.data.polygons:
        if len(face.vertices) == 4 and face.index // 288 < 15:
            continue
        if face.index == (len(profile) - 1) * 288:
            continue
        face.material_index = 1
        for loop_id in face.loop_indices:
            vertex = obj.data.vertices[obj.data.loops[loop_id].vertex_index].co
            uv.data[loop_id].uv = (.5 + vertex.x / 1.02, .5 + vertex.y / 1.02)


def museum_vessel(name, profile, top_index, glaze):
    white = ceramic("Ceramic glaze", glaze, .29)
    decorated = ceramic("Visible museum face", glaze, .30)
    nodes = decorated.node_tree.nodes
    texture = nodes.new("ShaderNodeTexImage")
    texture.image = bpy.data.images.load(str(OUTPUT / f"{name}-visible-face.png"))
    decorated.node_tree.links.new(texture.outputs["Color"],
                                   nodes.get("Principled BSDF").inputs["Base Color"])
    lathe(name, profile, white, segments=160, inner=top_index,
          exterior_material=decorated)


def peony_meiping():
    profile = [(.001, .011), (.151, .011), (.166, .008), (.171, 0),
               (.178, 0), (.176, .042), (.170, .085), (.170, .133),
               (.176, .181), (.191, .239), (.214, .310), (.239, .390),
               (.264, .471), (.282, .552), (.294, .625), (.297, .679),
               (.291, .733), (.275, .782), (.249, .825), (.210, .854),
               (.167, .877), (.122, .895), (.085, .910), (.070, .924),
               (.065, .947), (.067, .974), (.078, .980), (.079, .991),
               (.074, 1), (.065, .997), (.060, .992), (.053, .938),
               (.063, .913), (.105, .891), (.156, .868), (.226, .829),
               (.270, .766), (.283, .686), (.273, .573), (.235, .425),
               (.201, .309), (.165, .181), (.152, .049), (.001, .038)]
    museum_vessel("yuan-peony-meiping", profile, 29, (.84, .78, .65))


def dragon_vat():
    profile = [(.001, .014), (.406, .014), (.432, .010), (.448, 0),
               (.457, 0), (.466, .022), (.479, .061), (.491, .128),
               (.510, .221), (.532, .335), (.550, .463), (.565, .588),
               (.573, .701), (.571, .772), (.559, .825), (.534, .872),
               (.493, .907), (.446, .926), (.401, .938), (.397, .966),
               (.400, .981), (.399, .995), (.390, 1), (.373, .997),
               (.369, .983), (.369, .945), (.384, .920), (.425, .895),
               (.496, .853), (.530, .794), (.542, .718), (.535, .614),
               (.510, .434), (.479, .246), (.426, .075), (.399, .044),
               (.001, .044)]
    museum_vessel("ming-dragon-vat", profile, 23, (.85, .75, .53))


def export_and_render(name, height, render, *, framing=None, angles=None):
    path = OUTPUT / f"{name}.glb"
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB")
    if not render:
        return
    from build_artifacts_hd import render_env, render_to

    target_z, frame = framing or (
        .085 if name == "hongwu-pomegranate-dish" else height * .5,
        1.36 if name in ("guiguzi-photo-study", "ming-dragon-vat") else height * 1.24,
    )
    target = Vector((0, 0, target_z))
    scene = render_env(560, 560, frame, target, samples=20)
    views = [(0, 10), (90, 10), (180, 10), (270, 10), (20, 66)]
    if name in ("yongle-connected-vessels", "guiguzi-photo-study"):
        views.append((0, -64))
    if name == "hongwu-pomegranate-dish":
        views = [(270, 54), (270, 19), (270, 89)]
    if name in ("yuan-peony-meiping", "ming-dragon-vat"):
        views = [(0, 8), (35, 12), (180, 10)]
    if angles:
        views = angles
    if "--full-review" in sys.argv:
        primary = views[0][0]
        views = [(primary+turn, 12) for turn in (0,90,180,270)]
        views += [(primary+22, 74), (primary+22, -74)]
    for index, (yaw, pitch) in enumerate(views, 1):
        yaw, pitch = radians(yaw), radians(pitch)
        direction = Vector((cos(yaw) * cos(pitch), sin(yaw) * cos(pitch), sin(pitch)))
        scene.camera.location = target + direction * 3
        scene.camera.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
        forward = Vector((cos(yaw), sin(yaw), 0))
        across = Vector((-sin(yaw), cos(yaw), 0))
        for light_name, offset, power in (("Key", forward * 1.5 - across * .9, 56),
                                          ("Fill", forward * 1.7 + across * 1.2, 23)):
            light = scene.objects[light_name]
            vertical = 1.4 if pitch >= 0 else -1.3
            light.location = target + offset + Vector((0, 0, vertical))
            light.rotation_euler = (target - light.location).to_track_quat("-Z", "Y").to_euler()
            light.data.energy = power
        render_to(scene, str(OUTPUT / f"{name}-{index}.png"))


def main():
    OUTPUT.mkdir(parents=True, exist_ok=True)
    flags = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    wanted = [flag for flag in flags if not flag.startswith("--")]
    for name, height, build in (("guiguzi-photo-study", 1, jar),
                                ("yongle-connected-vessels", .312, connected_vessels),
                                ("kangxi-cloud-ear-vase", 1, cloud_ear_vase),
                                ("hongwu-pomegranate-dish", 1, pomegranate_dish)):
        if wanted and name not in wanted:
            continue
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build()
        export_and_render(name, height, "--render" in flags)


if __name__ == "__main__":
    main()
